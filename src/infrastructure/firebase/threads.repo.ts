import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  deleteDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  runTransaction,
  increment,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  type DocumentData,
} from "firebase/firestore";
import { db } from "./client";
import { computeHotScore } from "@/domain/hotScore";
import { sanitizeMarkdownInput } from "@/domain/sanitize";
import {
  err,
  ok,
  type FeedSort,
  type Result,
  type SpaceSlug,
  type Thread,
  type UserProfile,
} from "@/domain/types";

export interface ThreadPage {
  items: Thread[];
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export interface CreateThreadInput {
  spaceSlug: SpaceSlug;
  title: string;
  bodyMarkdown: string;
  flair: string;
  contentWarning?: string;
  tags?: string[];
  isAnonymous?: boolean;
}

function mapDocToThread(snap: QueryDocumentSnapshot<DocumentData>): Thread {
  const d = snap.data();
  return {
    id: snap.id,
    spaceSlug: (d.spaceSlug as SpaceSlug) ?? "tambayan",
    authorId: typeof d.authorId === "string" ? d.authorId : null,
    authorHandle: String(d.authorHandle ?? "anonymous"),
    authorTier: d.authorTier === 1 ? 1 : 0,
    authorVerified: Boolean(d.authorVerified),
    isAnonymous: Boolean(d.isAnonymous),
    title: String(d.title ?? ""),
    bodyMarkdown: String(d.bodyMarkdown ?? ""),
    contentWarning: typeof d.contentWarning === "string" ? d.contentWarning : null,
    flair: String(d.flair ?? "Usap"),
    tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
    isPinned: Boolean(d.isPinned),
    isLocked: Boolean(d.isLocked),
    status: (d.status as Thread["status"]) ?? "published",
    upvotesCount: Number(d.upvotesCount ?? 0),
    commentsCount: Number(d.commentsCount ?? 0),
    bookmarksCount: Number(d.bookmarksCount ?? 0),
    hotScore: Number(d.hotScore ?? 0),
    createdAt: Number(d.createdAt ?? Date.now()),
    updatedAt: Number(d.updatedAt ?? d.createdAt ?? Date.now()),
  };
}

function mapError(error: unknown, fallbackMessage?: string): Result<never> {
  const code = (error as { code?: string })?.code ?? "";
  if (process.env.NODE_ENV !== "production") {
    console.warn("[threads.repo] Firestore error:", code || "unknown", error);
  }
  if (code === "permission-denied") {
    return err(
      "PERMISSION_DENIED",
      fallbackMessage ?? "Unable to load threads right now. Please try again in a moment."
    );
  }
  if (code === "unavailable" || code === "deadline-exceeded") {
    return err(
      "NETWORK_ERROR",
      "Unable to connect right now. Please check your internet connection and try again."
    );
  }
  if (code === "not-found") {
    return err("NOT_FOUND", "Thread not found or has been removed.");
  }
  if (code === "resource-exhausted") {
    return err(
      "RATE_LIMITED",
      "Too many requests right now. Please wait a moment and try again."
    );
  }
  return err(
    "UNKNOWN",
    fallbackMessage ?? "Unable to load threads right now. Please try again in a moment."
  );
}

/**
 * Fetches cursor-paginated threads using single-field orderBy so fresh Firestore
 * databases work immediately out of the box without manual composite-index friction.
 */
export async function listThreads(opts: {
  spaceSlug?: SpaceSlug | "all";
  sort: FeedSort;
  searchQuery?: string;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  pageSize?: number;
  blockedUserIds?: Set<string>;
  canReadEstablished?: boolean;
}): Promise<Result<ThreadPage>> {
  try {
    const size = Math.min(Math.max(opts.pageSize ?? 20, 1), 40);
    const sortField = opts.sort === "hot" ? "hotScore" : "createdAt";
    const hasSpaceFilter = Boolean(opts.spaceSlug && opts.spaceSlug !== "all");
    const fetchLimit = size + 1;

    const baseConstraints = hasSpaceFilter
      ? [
          where("spaceSlug", "==", opts.spaceSlug),
          where("status", "==", "published"),
          orderBy(sortField, "desc"),
        ]
      : [where("status", "==", "published"), orderBy(sortField, "desc")];

    const constraints = opts.cursor
      ? [...baseConstraints, startAfter(opts.cursor), limit(fetchLimit)]
      : [...baseConstraints, limit(fetchLimit)];

    let snap: QuerySnapshot<DocumentData>;
    let usedFallback = false;
    try {
      const q = query(collection(db, "threads"), ...constraints);
      snap = await getDocs(q);
    } catch (indexErr) {
      // Graceful fallback if composite index hasn't been deployed yet on a fresh Firebase project
      const code = (indexErr as { code?: string })?.code ?? "";
      if (code === "failed-precondition") {
        usedFallback = true;
        const fallbackQ = query(
          collection(db, "threads"),
          where("status", "==", "published"),
          limit(50)
        );
        snap = await getDocs(fallbackQ);
      } else {
        throw indexErr;
      }
    }

    const rawDocs = snap.docs;
    const hasMore = !usedFallback && rawDocs.length > size;
    const pageDocs = hasMore ? rawDocs.slice(0, size) : rawDocs;
    const nextCursor = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;

    const mapped = pageDocs.map(mapDocToThread);
    const searchLower = opts.searchQuery?.trim().toLowerCase() ?? "";

    const filtered = mapped.filter((t) => {
      if (t.status !== "published") return false;
      if (t.spaceSlug === "r4r" && !opts.canReadEstablished) return false;
      if (hasSpaceFilter && t.spaceSlug !== opts.spaceSlug) return false;
      if (t.authorId && opts.blockedUserIds?.has(t.authorId)) return false;
      if (searchLower) {
        const haystack = `${t.title} ${t.bodyMarkdown} ${t.flair} ${t.tags.join(" ")}`.toLowerCase();
        if (!haystack.includes(searchLower)) return false;
      }
      return true;
    });

    filtered.sort(
      (a, b) =>
        Number(b.isPinned) - Number(a.isPinned) ||
        (opts.sort === "hot" ? b.hotScore - a.hotScore : b.createdAt - a.createdAt)
    );

    return ok({
      items: filtered,
      nextCursor: hasMore ? nextCursor : null,
      hasMore,
    });
  } catch (e) {
    return mapError(e, "Unable to load threads right now. Please try again in a moment.");
  }
}

export async function getThreadById(threadId: string): Promise<Result<Thread>> {
  try {
    const snap = await getDoc(doc(db, "threads", threadId));
    if (!snap.exists()) {
      return err("NOT_FOUND", "Thread not found or has been removed.");
    }
    const d = snap.data();
    return ok({
      id: snap.id,
      spaceSlug: (d.spaceSlug as SpaceSlug) ?? "tambayan",
      authorId: typeof d.authorId === "string" ? d.authorId : null,
      authorHandle: String(d.authorHandle ?? "anonymous"),
      authorTier: d.authorTier === 1 ? 1 : 0,
      authorVerified: Boolean(d.authorVerified),
      isAnonymous: Boolean(d.isAnonymous),
      title: String(d.title ?? ""),
      bodyMarkdown: String(d.bodyMarkdown ?? ""),
      contentWarning: typeof d.contentWarning === "string" ? d.contentWarning : null,
      flair: String(d.flair ?? "Usap"),
      tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
      isPinned: Boolean(d.isPinned),
      isLocked: Boolean(d.isLocked),
      status: (d.status as Thread["status"]) ?? "published",
      upvotesCount: Number(d.upvotesCount ?? 0),
      commentsCount: Number(d.commentsCount ?? 0),
      bookmarksCount: Number(d.bookmarksCount ?? 0),
      hotScore: Number(d.hotScore ?? 0),
      createdAt: Number(d.createdAt ?? Date.now()),
      updatedAt: Number(d.updatedAt ?? d.createdAt ?? Date.now()),
    });
  } catch (e) {
    return mapError(e, "Unable to load this thread right now. Please try again in a moment.");
  }
}

export async function createThread(
  input: CreateThreadInput,
  author: UserProfile
): Promise<Result<Thread>> {
  try {
    const now = Date.now();
    const cleanedBody = sanitizeMarkdownInput(input.bodyMarkdown);
    const cleanedTitle = input.title.trim();

    if (cleanedTitle.length < 5 || cleanedTitle.length > 180) {
      return err("VALIDATION_ERROR", "Title must be between 5 and 180 characters.");
    }
    if (cleanedBody.length < 10 || cleanedBody.length > 20000) {
      return err("VALIDATION_ERROR", "Post body must be between 10 and 20,000 characters.");
    }

    if (input.isAnonymous && input.spaceSlug !== "confessions") {
      return err(
        "VALIDATION_ERROR",
        "Throwaway Alias posting is only available in the Confessions space."
      );
    }

    const isAnon = Boolean(input.isAnonymous && input.spaceSlug === "confessions");
    const randBytes = new Uint8Array(4);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      crypto.getRandomValues(randBytes);
    }
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const anonSuffix = Array.from(randBytes)
      .map((b) => alphabet[b % alphabet.length])
      .join("");
    const hotScore = computeHotScore(1, now);

    const payload = {
      spaceSlug: input.spaceSlug,
      authorId: isAnon ? null : author.uid,
      authorHandle: isAnon ? `Throwaway_${anonSuffix}` : author.username,
      authorTier: isAnon ? 0 : author.trustTier,
      authorVerified: isAnon ? false : author.isVerifiedCreator,
      isAnonymous: isAnon,
      title: cleanedTitle,
      bodyMarkdown: cleanedBody,
      contentWarning: input.contentWarning?.trim() || null,
      flair: input.flair,
      tags: (input.tags ?? []).slice(0, 5),
      isPinned: false,
      isLocked: false,
      status: "published" as const,
      upvotesCount: 1,
      commentsCount: 0,
      bookmarksCount: 0,
      hotScore,
      createdAt: now,
      updatedAt: now,
    };

    const ref = await addDoc(collection(db, "threads"), payload);

    // For non-anonymous posts, record initial upvote & meaningful post counter safely.
    // For anonymous confessions, skip public user counter & vote side-channel (RA 10173 privacy).
    if (!isAnon) {
      await Promise.all([
        setDoc(doc(db, "threads", ref.id, "votes", author.uid), {
          kind: "upvote",
          createdAt: now,
        }).catch(() => undefined),
        updateDoc(doc(db, "users", author.uid), {
          meaningfulPostsCount: increment(1),
        }).catch(() => undefined),
      ]);
    }

    return ok({ id: ref.id, ...payload });
  } catch (e) {
    return mapError(
      e,
      "Unable to publish your thread right now. Please check your permissions and try again."
    );
  }
}

export async function getUserThreadVotes(
  threadIds: string[],
  uid: string
): Promise<Set<string>> {
  if (!uid || threadIds.length === 0) return new Set();
  const checks = await Promise.all(
    threadIds.map(async (tid) => {
      try {
        const snap = await getDoc(doc(db, "threads", tid, "votes", uid));
        return snap.exists() ? tid : null;
      } catch {
        return null;
      }
    })
  );
  return new Set(checks.filter((id): id is string => id !== null));
}

export async function toggleThreadUpvote(
  threadId: string,
  uid: string
): Promise<Result<{ voted: boolean; upvotesCount: number }>> {
  try {
    const threadRef = doc(db, "threads", threadId);
    const voteRef = doc(db, "threads", threadId, "votes", uid);

    const outcome = await runTransaction(db, async (tx) => {
      const [threadSnap, voteSnap] = await Promise.all([
        tx.get(threadRef),
        tx.get(voteRef),
      ]);

      if (!threadSnap.exists()) {
        throw new Error("THREAD_NOT_FOUND");
      }

      const data = threadSnap.data();
      const currentVotes = Number(data.upvotesCount ?? 0);
      const createdAt = Number(data.createdAt ?? Date.now());

      if (voteSnap.exists()) {
        const nextVotes = Math.max(0, currentVotes - 1);
        tx.delete(voteRef);
        tx.update(threadRef, {
          upvotesCount: nextVotes,
          hotScore: computeHotScore(nextVotes, createdAt),
        });
        return { voted: false, upvotesCount: nextVotes };
      } else {
        const nextVotes = currentVotes + 1;
        tx.set(voteRef, { kind: "upvote", createdAt: Date.now() });
        tx.update(threadRef, {
          upvotesCount: nextVotes,
          hotScore: computeHotScore(nextVotes, createdAt),
        });
        return { voted: true, upvotesCount: nextVotes };
      }
    });

    return ok(outcome);
  } catch (e) {
    if ((e as Error)?.message === "THREAD_NOT_FOUND") {
      return err("NOT_FOUND", "Thread not found or has been removed.");
    }
    return mapError(e, "Unable to update your vote right now. Please try again.");
  }
}

export async function updateThreadModStatus(
  threadId: string,
  updates: Partial<Pick<Thread, "status" | "isPinned" | "isLocked">>
): Promise<Result<void>> {
  try {
    await updateDoc(doc(db, "threads", threadId), {
      ...updates,
      updatedAt: Date.now(),
    });
    return ok(undefined);
  } catch (e) {
    return mapError(e, "Unable to update thread status right now. Please try again.");
  }
}

/**
 * Seeds starter KalatPH threads into an empty Firestore project so the user can
 * immediately experience all 5 Spaces, Stealth Mode, CW tags, and Wards on localhost.
 */
export async function seedStarterThreads(author: UserProfile): Promise<Result<number>> {
  try {
    const now = Date.now();
    const canPostOriginals =
      author.trustTier >= 1 || author.role === "moderator" || author.role === "admin";

    const starters: Array<Omit<Thread, "id">> = [
      {
        spaceSlug: "tambayan",
        authorId: author.uid,
        authorHandle: author.username,
        authorTier: author.trustTier,
        authorVerified: author.isVerifiedCreator,
        isAnonymous: false,
        title: "Welcome sa KalatPH v0.1 — Bakit wala nang 'ty ts' at 'wards' spam dito",
        bodyMarkdown:
          "Welcome sa bagong tambayan! Built ito para sa mga Pinoy 18+ na pagod na sa mabagal na legacy forums, pop-up ads, at 50 pages ng `ty ts` / `wards`.\n\n> **Pro Tip:** I-tap ang **Stealth Shield** sa taas (o pindutin ang `Shift + B`) kung nasa MRT, office, o coffee shop ka—magbu-blur agad lahat at magiging *Notes — Workspace* ang tab title!\n\nGamitin ang **1-Tap Wards** button para mag-bookmark ng threads at ma-notify pag nag-update si OP.",
        contentWarning: null,
        flair: "Meta",
        tags: ["welcome", "stealth-mode", "wards"],
        isPinned: false,
        isLocked: false,
        status: "published",
        upvotesCount: 1,
        commentsCount: 0,
        bookmarksCount: 0,
        hotScore: computeHotScore(1, now),
        createdAt: now - 1000 * 30,
        updatedAt: now - 1000 * 30,
      },
      {
        spaceSlug: "confessions",
        authorId: null,
        authorHandle: "Throwaway_BGC9",
        authorTier: 0,
        authorVerified: false,
        isAnonymous: true,
        title: "Late-night confession: Mas tahimik pala mag-vent dito kaysa sa group chats",
        bodyMarkdown:
          "For months lagi akong naghahanap ng space kung saan pwede mag-kwento ng honest adulting & relationship struggles nang walang judgment at walang takot ma-dox.\n\nTry clicking this inline spoiler: ||Sobrang laking tulong ng Throwaway Alias + Stealth Mode habang nasa Grab pauwi.||",
        contentWarning: "Mature Themes",
        flair: "Throwaway",
        tags: ["confession", "late-night", "throwaway"],
        isPinned: false,
        isLocked: false,
        status: "published",
        upvotesCount: 1,
        commentsCount: 0,
        bookmarksCount: 0,
        hotScore: computeHotScore(1, now - 1000 * 60),
        createdAt: now - 1000 * 60,
        updatedAt: now - 1000 * 60,
      },
      {
        spaceSlug: "ask-advice",
        authorId: author.uid,
        authorHandle: author.username,
        authorTier: author.trustTier,
        authorVerified: author.isVerifiedCreator,
        isAnonymous: false,
        title: "#NoJudgmentQ&A: Best practical tips for healthy boundaries in modern PH dating?",
        bodyMarkdown:
          "Simulan natin ang Lunes **#NoJudgmentQ&A** ritual!\n\nAnong green flags at communication habits ang pinaka-nagwork sa inyo pagdating sa consent, expectations, at privacy? Drop thoughtful replies below—every meaningful upvote counts toward your **Established** rank.",
        contentWarning: null,
        flair: "Relationships",
        tags: ["dating", "advice", "boundaries"],
        isPinned: false,
        isLocked: false,
        status: "published",
        upvotesCount: 1,
        commentsCount: 0,
        bookmarksCount: 0,
        hotScore: computeHotScore(1, now - 1000 * 90),
        createdAt: now - 1000 * 90,
        updatedAt: now - 1000 * 90,
      },
    ];

    if (canPostOriginals) {
      starters.push({
        spaceSlug: "originals",
        authorId: author.uid,
        authorHandle: author.username,
        authorTier: author.trustTier,
        authorVerified: author.isVerifiedCreator,
        isAnonymous: false,
        title: "[Series] Ulan sa Taft — Chapter 1 (Original Taglish Fiction)",
        bodyMarkdown:
          "Sample ng clean editorial dark-mode reader para sa original Filipino writers at verified creators.\n\nZero pop-up banners, zero external file-host redirects, at pwedeng i-**Ward** ng readers para ma-track ang Chapter 2.",
        contentWarning: "18+ Fiction",
        flair: "Series",
        tags: ["taglish", "fiction", "chapter-1"],
        isPinned: false,
        isLocked: false,
        status: "published",
        upvotesCount: 1,
        commentsCount: 0,
        bookmarksCount: 0,
        hotScore: computeHotScore(1, now - 1000 * 120),
        createdAt: now - 1000 * 120,
        updatedAt: now - 1000 * 120,
      });
    }

    await Promise.all(starters.map((s) => addDoc(collection(db, "threads"), s)));
    return ok(starters.length);
  } catch (e) {
    return mapError(e, "Unable to create starter threads right now. Please try again.");
  }
}

export async function deleteThreadVote(threadId: string, uid: string): Promise<void> {
  await deleteDoc(doc(db, "threads", threadId, "votes", uid)).catch(() => undefined);
}
