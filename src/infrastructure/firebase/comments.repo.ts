import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  runTransaction,
  increment,
  updateDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from "firebase/firestore";
import { db } from "./client";
import { sanitizeMarkdownInput } from "@/domain/sanitize";
import {
  err,
  ok,
  type Comment,
  type Result,
  type TrustTier,
  type UserProfile,
} from "@/domain/types";

export interface CommentPage {
  items: Comment[];
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export interface ListThreadCommentsOptions {
  blockedUserIds?: Set<string>;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  pageSize?: number;
}

function mapDocToComment(d: QueryDocumentSnapshot<DocumentData>): Comment {
  const data = d.data();
  return {
    id: d.id,
    threadId: String(data.threadId),
    authorId: typeof data.authorId === "string" ? data.authorId : null,
    authorHandle: String(data.authorHandle ?? "anonymous"),
    authorTier: (data.authorTier === 1 ? 1 : 0) as TrustTier,
    authorVerified: Boolean(data.authorVerified),
    isAnonymous: Boolean(data.isAnonymous),
    parentId: typeof data.parentId === "string" ? data.parentId : null,
    rootId: typeof data.rootId === "string" ? data.rootId : null,
    depth: (data.depth === 1 ? 1 : data.depth === 2 ? 2 : 0) as 0 | 1 | 2,
    bodyMarkdown: String(data.bodyMarkdown ?? ""),
    upvotesCount: Number(data.upvotesCount ?? 0),
    repliesCount: Number(data.repliesCount ?? 0),
    isOpReply: Boolean(data.isOpReply),
    status: (data.status as Comment["status"]) ?? "published",
    createdAt: Number(data.createdAt ?? Date.now()),
  };
}

function mapCommentError(error: unknown, fallbackMessage: string): Result<never> {
  const code = (error as { code?: string })?.code ?? "";
  if (process.env.NODE_ENV !== "production") {
    console.warn("[comments.repo] Firestore error:", code || "unknown", error);
  }
  if (code === "permission-denied") {
    return err("PERMISSION_DENIED", fallbackMessage);
  }
  if (code === "unavailable" || code === "deadline-exceeded") {
    return err(
      "NETWORK_ERROR",
      "Unable to connect right now. Please check your internet connection and try again."
    );
  }
  if (code === "not-found") {
    return err("NOT_FOUND", "This comment could not be found or has been removed.");
  }
  return err("UNKNOWN", fallbackMessage);
}

export async function listThreadComments(
  threadId: string,
  opts?: ListThreadCommentsOptions
): Promise<Result<CommentPage>> {
  try {
    const size = Math.min(Math.max(opts?.pageSize ?? 50, 1), 100);
    const fetchLimit = size + 1;

    const baseConstraints = [
      where("threadId", "==", threadId),
      where("status", "==", "published"),
      orderBy("createdAt", "asc"),
    ];

    const constraints = opts?.cursor
      ? [...baseConstraints, startAfter(opts.cursor), limit(fetchLimit)]
      : [...baseConstraints, limit(fetchLimit)];

    let snap: QuerySnapshot<DocumentData>;
    let usedFallback = false;

    try {
      const q = query(collection(db, "comments"), ...constraints);
      snap = await getDocs(q);
    } catch (indexErr) {
      // Safe fallback if composite index (threadId, status, createdAt) isn't deployed yet
      const code = (indexErr as { code?: string })?.code ?? "";
      if (code === "failed-precondition") {
        if (process.env.NODE_ENV !== "production") {
          console.warn(
            "[comments.repo] Composite index missing for comments; falling back to single-page query."
          );
        }
        if (opts?.cursor) {
          return ok({ items: [], nextCursor: null, hasMore: false });
        }
        usedFallback = true;
        const fallbackQ = query(
          collection(db, "comments"),
          where("threadId", "==", threadId),
          where("status", "==", "published"),
          limit(100)
        );
        snap = await getDocs(fallbackQ);
      } else {
        throw indexErr;
      }
    }

    const rawDocs = snap.docs;
    const hasMore = !usedFallback && rawDocs.length > size;
    const pageDocs = hasMore ? rawDocs.slice(0, size) : rawDocs;
    const nextCursor =
      hasMore && pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;

    const blockedUserIds = opts?.blockedUserIds;
    const items: Comment[] = pageDocs
      .map(mapDocToComment)
      .filter((c) => {
        if (c.status !== "published") return false;
        if (c.authorId && blockedUserIds?.has(c.authorId)) return false;
        return true;
      })
      .sort((a, b) => a.createdAt - b.createdAt);

    return ok({
      items,
      nextCursor,
      hasMore,
    });
  } catch (e) {
    return mapCommentError(
      e,
      "Unable to load comments right now. Please try again in a moment."
    );
  }
}

export async function createComment(opts: {
  threadId: string;
  threadAuthorId: string | null;
  bodyMarkdown: string;
  author: UserProfile;
  parent?: Comment | null;
}): Promise<Result<Comment>> {
  try {
    const cleaned = sanitizeMarkdownInput(opts.bodyMarkdown);
    if (cleaned.length < 2 || cleaned.length > 5000) {
      return err("VALIDATION_ERROR", "Comment must be between 2 and 5,000 characters.");
    }

    const now = Date.now();
    // Cap nesting strictly at depth <= 2 (mobile readability rule)
    const parent = opts.parent ?? null;
    const depth = (parent ? Math.min(2, parent.depth + 1) : 0) as 0 | 1 | 2;
    const rootId = parent ? (parent.rootId ?? parent.id) : null;
    const isOpReply = Boolean(
      opts.threadAuthorId && opts.threadAuthorId === opts.author.uid
    );

    const payload = {
      threadId: opts.threadId,
      authorId: opts.author.uid,
      authorHandle: opts.author.username,
      authorTier: opts.author.trustTier,
      authorVerified: opts.author.isVerifiedCreator,
      isAnonymous: false,
      parentId: parent ? parent.id : null,
      rootId,
      depth,
      bodyMarkdown: cleaned,
      upvotesCount: 1,
      repliesCount: 0,
      isOpReply,
      status: "published" as const,
      createdAt: now,
    };

    const ref = await addDoc(collection(db, "comments"), payload);

    // Record initial author vote + atomically increment thread/root/user counters concurrently
    const updates: Promise<unknown>[] = [
      setDoc(doc(db, "comments", ref.id, "votes", opts.author.uid), {
        kind: "upvote",
        createdAt: now,
      }).catch(() => undefined),
      updateDoc(doc(db, "threads", opts.threadId), {
        commentsCount: increment(1),
        updatedAt: now,
      }).catch(() => undefined),
      updateDoc(doc(db, "users", opts.author.uid), {
        meaningfulPostsCount: increment(1),
      }).catch(() => undefined),
    ];

    if (rootId) {
      updates.push(
        updateDoc(doc(db, "comments", rootId), {
          repliesCount: increment(1),
        }).catch(() => undefined)
      );
    }

    await Promise.all(updates);

    return ok({ id: ref.id, ...payload });
  } catch (e) {
    return mapCommentError(
      e,
      "Unable to post your reply right now. Please try again in a moment."
    );
  }
}

export async function getUserCommentVotes(
  commentIds: string[],
  uid: string
): Promise<Set<string>> {
  if (!uid || commentIds.length === 0) return new Set();
  const uniqueIds = Array.from(new Set(commentIds));
  const checks = await Promise.all(
    uniqueIds.map(async (cid) => {
      try {
        const snap = await getDoc(doc(db, "comments", cid, "votes", uid));
        return snap.exists() ? cid : null;
      } catch {
        return null;
      }
    })
  );
  return new Set(checks.filter((id): id is string => id !== null));
}

export async function toggleCommentUpvote(
  commentId: string,
  uid: string
): Promise<Result<{ voted: boolean; upvotesCount: number }>> {
  if (!uid) {
    return err("UNAUTHORIZED", "Please sign in to upvote comments.");
  }
  if (!commentId) {
    return err("VALIDATION_ERROR", "Invalid comment reference.");
  }

  try {
    const commentRef = doc(db, "comments", commentId);
    const voteRef = doc(db, "comments", commentId, "votes", uid);

    const outcome = await runTransaction(db, async (tx) => {
      const [commentSnap, voteSnap] = await Promise.all([
        tx.get(commentRef),
        tx.get(voteRef),
      ]);

      if (!commentSnap.exists()) {
        throw new Error("COMMENT_NOT_FOUND");
      }

      const currentVotes = Number(commentSnap.data().upvotesCount ?? 0);

      if (voteSnap.exists()) {
        const nextVotes = Math.max(0, currentVotes - 1);
        tx.delete(voteRef);
        tx.update(commentRef, { upvotesCount: nextVotes });
        return { voted: false, upvotesCount: nextVotes };
      } else {
        const nextVotes = currentVotes + 1;
        tx.set(voteRef, { kind: "upvote", createdAt: Date.now() });
        tx.update(commentRef, { upvotesCount: nextVotes });
        return { voted: true, upvotesCount: nextVotes };
      }
    });

    return ok(outcome);
  } catch (e) {
    if ((e as Error)?.message === "COMMENT_NOT_FOUND") {
      return err("NOT_FOUND", "This comment could not be found or has been removed.");
    }
    return mapCommentError(
      e,
      "Unable to update your vote right now. Please try again."
    );
  }
}
