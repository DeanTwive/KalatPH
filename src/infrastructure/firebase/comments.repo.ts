import {
  collection,
  doc,
  getDocs,
  addDoc,
  query,
  where,
  limit,
  runTransaction,
  increment,
  updateDoc,
} from "firebase/firestore";
import { db } from "./client";
import { sanitizeMarkdownInput } from "@/domain/sanitize";
import { err, ok, type Comment, type Result, type TrustTier, type UserProfile } from "@/domain/types";

export async function listThreadComments(
  threadId: string,
  blockedUserIds?: Set<string>
): Promise<Result<Comment[]>> {
  try {
    // Aligns strictly with firestore.rules (status == 'published') using automatic single-field index merge
    const q = query(
      collection(db, "comments"),
      where("threadId", "==", threadId),
      where("status", "==", "published"),
      limit(100)
    );
    const snap = await getDocs(q);

    const items: Comment[] = snap.docs
      .map((d) => {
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
      })
      .filter((c) => {
        if (c.status !== "published") return false;
        if (c.authorId && blockedUserIds?.has(c.authorId)) return false;
        return true;
      })
      .sort((a, b) => a.createdAt - b.createdAt);

    return ok(items);
  } catch (e) {
    return err("UNKNOWN", (e as Error)?.message ?? "Failed to load comments.");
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

    // Atomically increment thread comment counter + root replies counter
    const updates: Promise<unknown>[] = [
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
    return err("UNKNOWN", (e as Error)?.message ?? "Failed to post comment.");
  }
}

export async function upvoteComment(commentId: string): Promise<Result<number>> {
  try {
    const ref = doc(db, "comments", commentId);
    const nextCount = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error("Comment not found");
      const next = Number(snap.data().upvotesCount ?? 0) + 1;
      tx.update(ref, { upvotesCount: next });
      return next;
    });
    return ok(nextCount);
  } catch (e) {
    return err("UNKNOWN", (e as Error)?.message ?? "Could not upvote comment.");
  }
}
