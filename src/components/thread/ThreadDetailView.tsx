"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import {
  ArrowBigUp,
  ArrowLeft,
  BadgeCheck,
  Ban,
  Bookmark,
  CornerDownRight,
  Eye,
  Flag,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { SPACE_MAP } from "@/domain/constants";
import { formatRelativeTime } from "@/domain/sanitize";
import type { Comment, CommentSort, Thread } from "@/domain/types";
import {
  getThreadById,
  getUserThreadVotes,
  toggleThreadUpvote,
} from "@/infrastructure/firebase/threads.repo";
import {
  createComment,
  getUserCommentVotes,
  listThreadComments,
  toggleCommentUpvote,
} from "@/infrastructure/firebase/comments.repo";
import { toggleWardBookmark } from "@/infrastructure/firebase/bookmarks.repo";
import { useAuth } from "@/state/auth-context";
import { useStealth } from "@/state/stealth-context";
import { SafeMarkdown } from "@/components/ui/SafeMarkdown";
import { ThreadDetailSkeleton } from "@/components/ui/Skeletons";
import { EmptyState, ErrorState } from "@/components/ui/EmptyErrorStates";
import { CommentComposer } from "./CommentComposer";
import { ReportModal } from "@/components/safety/ReportModal";

interface ToastState {
  text: string;
  tone: "info" | "success" | "error";
}

function buildQuoteSnippet(markdown: string, maxLen = 140): string {
  const collapsed = markdown
    .replace(/\|\|/g, "")
    .replace(/[*_`>#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (collapsed.length <= maxLen) return collapsed;
  return `${collapsed.slice(0, maxLen - 1).trimEnd()}…`;
}

export function ThreadDetailView({ threadId }: { threadId: string }) {
  const {
    profile,
    wardIds,
    blockedUserIds,
    blockUserById,
    openAuthModal,
    refreshWards,
  } = useAuth();
  const { isStealth } = useStealth();

  const [thread, setThread] = useState<Thread | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentsCursor, setCommentsCursor] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMoreComments, setHasMoreComments] = useState(false);
  const [loadingMoreComments, setLoadingMoreComments] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);

  const [sort, setSort] = useState<CommentSort>("best");
  const [hasUpvoted, setHasUpvoted] = useState(false);
  const [votedCommentIds, setVotedCommentIds] = useState<Set<string>>(new Set());
  const [isWarded, setIsWarded] = useState(false);
  const [peekingBody, setPeekingBody] = useState(false);
  const [blockingAuthor, setBlockingAuthor] = useState(false);

  const [replyingTo, setReplyingTo] = useState<Comment | null>(null);
  const [prefillMention, setPrefillMention] = useState<string | null>(null);
  const [reportingTarget, setReportingTarget] = useState<{
    type: "thread" | "comment";
    id: string;
    preview: string;
    authorId?: string | null;
    authorHandle?: string;
  } | null>(null);

  const [toastMsg, setToastMsg] = useState<ToastState | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const votePendingRef = useRef(false);
  const wardPendingRef = useRef(false);
  const pendingCommentVotesRef = useRef<Set<string>>(new Set());
  const composerTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const profileUid = profile?.uid ?? null;
  const canReadEstablished =
    (profile?.trustTier ?? 0) >= 1 ||
    profile?.role === "moderator" ||
    profile?.role === "admin";

  const showToast = useCallback(
    (text: string, tone: ToastState["tone"] = "error") => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      setToastMsg({ text, tone });
      toastTimerRef.current = setTimeout(() => {
        setToastMsg(null);
        toastTimerRef.current = null;
      }, 3600);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setIsWarded(wardIds.has(threadId));
  }, [wardIds, threadId]);

  const loadData = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setErrorMsg(null);
    setCommentsError(null);

    const [tRes, cRes] = await Promise.all([
      getThreadById(threadId),
      listThreadComments(threadId, { blockedUserIds }),
    ]);
    if (reqId !== requestIdRef.current) return;

    if (!tRes.ok) {
      setErrorMsg(tRes.error.message);
      setLoading(false);
      return;
    }
    setThread(tRes.data);

    let loadedComments: Comment[] = [];
    if (cRes.ok) {
      loadedComments = cRes.data.items;
      setComments(cRes.data.items);
      setCommentsCursor(cRes.data.nextCursor);
      setHasMoreComments(cRes.data.hasMore);
      setCommentsError(null);
    } else {
      setComments([]);
      setCommentsCursor(null);
      setHasMoreComments(false);
      setCommentsError(cRes.error.message);
    }

    if (profileUid) {
      const [threadVotes, commentVotes] = await Promise.all([
        getUserThreadVotes([threadId], profileUid),
        getUserCommentVotes(
          loadedComments.map((c) => c.id),
          profileUid
        ),
      ]);
      if (reqId !== requestIdRef.current) return;
      setHasUpvoted(threadVotes.has(threadId));
      setVotedCommentIds(commentVotes);
    } else {
      setHasUpvoted(false);
      setVotedCommentIds(new Set());
    }
    setLoading(false);
  }, [threadId, blockedUserIds, profileUid]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const retryLoadComments = useCallback(async () => {
    const reqId = requestIdRef.current;
    setCommentsError(null);
    const cRes = await listThreadComments(threadId, { blockedUserIds });
    if (reqId !== requestIdRef.current) return;

    if (!cRes.ok) {
      setCommentsError(cRes.error.message);
      return;
    }

    setComments(cRes.data.items);
    setCommentsCursor(cRes.data.nextCursor);
    setHasMoreComments(cRes.data.hasMore);

    if (profileUid && cRes.data.items.length > 0) {
      const commentVotes = await getUserCommentVotes(
        cRes.data.items.map((c) => c.id),
        profileUid
      );
      if (reqId !== requestIdRef.current) return;
      setVotedCommentIds(commentVotes);
    }
  }, [threadId, blockedUserIds, profileUid]);

  const handleLoadMoreComments = useCallback(async () => {
    if (loadingMoreComments || !hasMoreComments || !commentsCursor) return;
    const reqId = requestIdRef.current;
    setLoadingMoreComments(true);

    const res = await listThreadComments(threadId, {
      blockedUserIds,
      cursor: commentsCursor,
    });
    if (reqId !== requestIdRef.current) return;
    setLoadingMoreComments(false);

    if (!res.ok) {
      showToast(res.error.message, "error");
      return;
    }

    setComments((prev) => {
      const seen = new Set(prev.map((c) => c.id));
      const fresh = res.data.items.filter((c) => !seen.has(c.id));
      return [...prev, ...fresh];
    });
    setCommentsCursor(res.data.nextCursor);
    setHasMoreComments(res.data.hasMore);

    if (profileUid && res.data.items.length > 0) {
      const moreVotes = await getUserCommentVotes(
        res.data.items.map((c) => c.id),
        profileUid
      );
      if (reqId !== requestIdRef.current) return;
      if (moreVotes.size > 0) {
        setVotedCommentIds((prev) => {
          const next = new Set(prev);
          moreVotes.forEach((id) => next.add(id));
          return next;
        });
      }
    }
  }, [
    loadingMoreComments,
    hasMoreComments,
    commentsCursor,
    threadId,
    blockedUserIds,
    profileUid,
    showToast,
  ]);

  // Organize 2-level nested comments cleanly + build O(1) lookup map for OP reply quote context
  const { visibleComments, rootComments, childrenByRoot, commentById } = useMemo(() => {
    const visible = comments.filter(
      (c) => !c.authorId || !blockedUserIds.has(c.authorId)
    );
    const byId = new Map<string, Comment>();
    for (const c of visible) {
      byId.set(c.id, c);
    }

    const filtered = sort === "op" ? visible.filter((c) => c.isOpReply) : visible;
    const roots = filtered.filter((c) => c.rootId === null || sort === "op");
    const byRoot = new Map<string, Comment[]>();

    if (sort !== "op") {
      for (const c of filtered) {
        if (c.rootId) {
          const list = byRoot.get(c.rootId) ?? [];
          list.push(c);
          byRoot.set(c.rootId, list);
        }
      }
    }

    const sortedRoots = [...roots].sort((a, b) =>
      sort === "best" ? b.upvotesCount - a.upvotesCount : b.createdAt - a.createdAt
    );

    return {
      visibleComments: visible,
      rootComments: sortedRoots,
      childrenByRoot: byRoot,
      commentById: byId,
    };
  }, [comments, sort, blockedUserIds]);

  const handleReplyToComment = useCallback((target: Comment, withMention = false) => {
    setReplyingTo(target);
    setPrefillMention(withMention ? `@${target.authorHandle}` : null);
    requestAnimationFrame(() => {
      const el = composerTextareaRef.current;
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.focus({ preventScroll: true });
      const len = el.value.length;
      try {
        el.setSelectionRange(len, len);
      } catch {
        // ignore selection errors on unsupported environments
      }
    });
  }, []);

  async function handleUpvoteThread(opts?: { announceSuccess?: string }) {
    if (!thread || votePendingRef.current) return;
    if (!profile) {
      openAuthModal("Sign in with an alias to upvote threads.");
      return;
    }
    votePendingRef.current = true;
    const prevVoted = hasUpvoted;
    const delta = prevVoted ? -1 : 1;

    setHasUpvoted(!prevVoted);
    setThread((prev) =>
      prev ? { ...prev, upvotesCount: Math.max(0, prev.upvotesCount + delta) } : prev
    );

    const res = await toggleThreadUpvote(thread.id, profile.uid);
    votePendingRef.current = false;

    if (res.ok) {
      setHasUpvoted(res.data.voted);
      setThread((prev) =>
        prev ? { ...prev, upvotesCount: res.data.upvotesCount } : prev
      );
      if (opts?.announceSuccess && res.data.voted) {
        showToast(opts.announceSuccess, "success");
      }
    } else {
      setHasUpvoted(prevVoted);
      setThread((prev) =>
        prev ? { ...prev, upvotesCount: Math.max(0, prev.upvotesCount - delta) } : prev
      );
      showToast(res.error.message || "Could not update upvote right now.", "error");
    }
  }

  async function handleToggleWard(opts?: { announceSuccess?: string }) {
    if (!thread || wardPendingRef.current) return;
    if (!profile) {
      openAuthModal("Sign in with an alias to save threads to Wards.");
      return;
    }
    wardPendingRef.current = true;
    const prevWarded = isWarded;
    setIsWarded(!prevWarded);

    const res = await toggleWardBookmark(profile.uid, thread);
    wardPendingRef.current = false;

    if (res.ok) {
      setIsWarded(res.data.saved);
      refreshWards().catch(() => undefined);
      if (opts?.announceSuccess && res.data.saved) {
        showToast(opts.announceSuccess, "success");
      }
    } else {
      setIsWarded(prevWarded);
      showToast(res.error.message || "Could not update Wards right now.", "error");
    }
  }

  // Idempotent handlers for Low-Effort Spam Guard (never accidentally undo an active vote/ward!)
  function handleEnsureUpvote() {
    if (!profile) {
      openAuthModal("Sign in with an alias to upvote threads.");
      return;
    }
    if (hasUpvoted) {
      showToast("Already upvoted OP!", "info");
      return;
    }
    handleUpvoteThread({ announceSuccess: "Upvoted OP!" });
  }

  function handleEnsureWard() {
    if (!profile) {
      openAuthModal("Sign in with an alias to save threads to Wards.");
      return;
    }
    if (isWarded) {
      showToast("Already saved in Wards!", "info");
      return;
    }
    handleToggleWard({ announceSuccess: "Saved to Wards!" });
  }

  async function handlePostComment(body: string): Promise<string | null> {
    if (!thread) return "Thread not loaded.";
    if (!profile) {
      openAuthModal("Sign in with an alias to post a reply.");
      return "Please sign in with an alias to reply.";
    }
    const res = await createComment({
      threadId: thread.id,
      threadAuthorId: thread.authorId,
      bodyMarkdown: body,
      author: profile,
      parent: replyingTo,
    });
    if (!res.ok) return res.error.message;
    setComments((prev) => [...prev, res.data]);
    setVotedCommentIds((prev) => {
      const next = new Set(prev);
      next.add(res.data.id);
      return next;
    });
    setThread((prev) =>
      prev ? { ...prev, commentsCount: prev.commentsCount + 1 } : prev
    );
    setPrefillMention(null);
    return null;
  }

  async function handleUpvoteComment(commentId: string) {
    if (!profile) {
      openAuthModal("Sign in with an alias to upvote replies.");
      return;
    }
    if (pendingCommentVotesRef.current.has(commentId)) return;
    pendingCommentVotesRef.current.add(commentId);

    const prevVoted = votedCommentIds.has(commentId);
    const delta = prevVoted ? -1 : 1;

    setVotedCommentIds((prev) => {
      const next = new Set(prev);
      if (prevVoted) next.delete(commentId);
      else next.add(commentId);
      return next;
    });
    setComments((prev) =>
      prev.map((c) =>
        c.id === commentId
          ? { ...c, upvotesCount: Math.max(0, c.upvotesCount + delta) }
          : c
      )
    );

    const res = await toggleCommentUpvote(commentId, profile.uid);
    pendingCommentVotesRef.current.delete(commentId);

    if (res.ok) {
      setVotedCommentIds((prev) => {
        const next = new Set(prev);
        if (res.data.voted) next.add(commentId);
        else next.delete(commentId);
        return next;
      });
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId ? { ...c, upvotesCount: res.data.upvotesCount } : c
        )
      );
    } else {
      setVotedCommentIds((prev) => {
        const next = new Set(prev);
        if (prevVoted) next.add(commentId);
        else next.delete(commentId);
        return next;
      });
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId
            ? { ...c, upvotesCount: Math.max(0, c.upvotesCount - delta) }
            : c
        )
      );
      showToast(res.error.message || "Could not update your vote right now.", "error");
    }
  }

  async function handleBlockThreadAuthor() {
    if (!thread || !thread.authorId || thread.isAnonymous || blockingAuthor) return;
    if (!profile) {
      openAuthModal("Sign in with an alias to block users.");
      return;
    }
    if (profile.uid === thread.authorId) return;
    if (blockedUserIds.has(thread.authorId)) {
      showToast(`@${thread.authorHandle} is already blocked.`, "info");
      return;
    }

    setBlockingAuthor(true);
    const ok = await blockUserById(thread.authorId);
    setBlockingAuthor(false);
    if (ok) {
      showToast(`Blocked @${thread.authorHandle}. Their posts are now hidden.`, "success");
    } else {
      showToast("Could not block this author right now. Please try again.", "error");
    }
  }

  if (loading) return <ThreadDetailSkeleton />;
  if (errorMsg || !thread) {
    return (
      <ErrorState
        title="Thread unavailable"
        message={errorMsg ?? "Thread not found."}
        onRetry={loadData}
      />
    );
  }

  // Enforce Established-only gate on direct /t/[id] navigation for R4R threads
  if (thread.spaceSlug === "r4r" && !canReadEstablished) {
    return (
      <div className="rounded-2xl border border-[var(--semantic-verified)]/40 bg-[var(--surface-card)] p-6 text-center">
        <Sparkles className="mx-auto mb-3 h-7 w-7 text-[var(--semantic-verified)]" />
        <h1 className="mb-2 text-[20px] font-bold text-[var(--text-primary)]">
          Established Rank Required
        </h1>
        <p className="mx-auto mb-5 max-w-md text-[14px] text-[var(--text-secondary)]">
          This thread is inside R4R &amp; Meetups, which is restricted to Established members
          to prevent spam and scams.
        </p>
        <Link
          href="/"
          className="inline-flex min-h-12 items-center rounded-xl bg-[var(--surface-elevated)] px-5 text-[14px] font-semibold text-[var(--text-primary)]"
        >
          Back to Feed
        </Link>
      </div>
    );
  }

  const space = SPACE_MAP[thread.spaceSlug];
  const isSensitive = Boolean(space?.isNsfwDefault || thread.contentWarning);
  const canBlockThreadAuthor = Boolean(
    !thread.isAnonymous &&
      thread.authorId &&
      profile &&
      profile.uid !== thread.authorId
  );
  const isThreadAuthorBlocked = Boolean(
    thread.authorId && blockedUserIds.has(thread.authorId)
  );
  const peekAttr = peekingBody ? "true" : "false";

  return (
    <div className="space-y-4">
      <Link
        href={`/?space=${thread.spaceSlug}`}
        className="inline-flex min-h-12 items-center gap-2 text-[14px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to {space?.name ?? "Feed"}
      </Link>

      {/* Inline Toast Banner */}
      {toastMsg && (
        <div
          role={toastMsg.tone === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2 text-[13px] font-medium ${
            toastMsg.tone === "error"
              ? "border-[var(--semantic-danger)]/40 bg-[var(--semantic-danger-tonal)] text-[var(--semantic-danger-text)]"
              : toastMsg.tone === "success"
                ? "border-[var(--semantic-success)]/40 bg-[var(--semantic-success-tonal)] text-[var(--semantic-success)]"
                : "border-[var(--semantic-verified)]/40 bg-[var(--semantic-verified-tonal)] text-[var(--semantic-verified)]"
          }`}
        >
          <span>{toastMsg.text}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label="Dismiss notification"
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl hover:bg-[var(--surface-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Thread Card */}
      <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-secondary)]">
          <span className="rounded-md bg-[var(--surface-elevated)] px-2.5 py-1 font-semibold text-[var(--text-primary)]">
            {space?.name}
          </span>
          <span className="rounded-md border border-[var(--border-subtle)] px-2 py-1">
            {thread.flair}
          </span>
          {thread.contentWarning && (
            <span
              className={`inline-flex items-center gap-1 rounded-md bg-[var(--semantic-warning-tonal)] px-2 py-1 font-semibold text-[var(--semantic-warning)] ${
                isSensitive ? "stealth-blur" : ""
              }`}
              data-peek={peekAttr}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              CW: {thread.contentWarning}
            </span>
          )}
          <span className="ml-auto min-w-0 truncate">
            <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
              @{thread.authorHandle}
              {thread.authorVerified && (
                <BadgeCheck className="h-4 w-4 text-[var(--semantic-verified)]" />
              )}
            </span>{" "}
            &bull; {formatRelativeTime(thread.createdAt)}
          </span>
        </div>

        {isStealth && isSensitive && (
          <button
            type="button"
            onClick={() => setPeekingBody((p) => !p)}
            className="mb-3 inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--semantic-verified)]/40 bg-[var(--semantic-verified-tonal)] px-4 text-[13px] font-semibold text-[var(--semantic-verified)]"
          >
            <Eye className="h-4 w-4" />
            {peekingBody ? "Re-blur content" : "Stealth Blur Active — Tap to Peek"}
          </button>
        )}

        <h1
          className={`mb-4 break-words text-[20px] leading-[28px] font-bold text-[var(--text-primary)] ${
            isSensitive ? "stealth-blur" : ""
          }`}
          data-peek={peekAttr}
        >
          {thread.title}
        </h1>

        <div
          className={isSensitive ? "stealth-blur" : ""}
          data-peek={peekAttr}
        >
          <SafeMarkdown content={thread.bodyMarkdown} />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
          <button
            type="button"
            aria-pressed={hasUpvoted}
            onClick={() => handleUpvoteThread()}
            className={`inline-flex min-h-12 items-center gap-2 rounded-xl px-4 text-[14px] font-semibold transition-colors ${
              hasUpvoted
                ? "bg-[var(--accent-tonal)] text-[var(--accent-text)]"
                : "bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <ArrowBigUp className={`h-5 w-5 ${hasUpvoted ? "fill-current" : ""}`} />
            {thread.upvotesCount}
          </button>

          <button
            type="button"
            aria-pressed={isWarded}
            onClick={() => handleToggleWard()}
            className={`inline-flex min-h-12 items-center gap-2 rounded-xl px-4 text-[14px] font-semibold transition-colors ${
              isWarded
                ? "bg-[var(--semantic-success-tonal)] text-[var(--semantic-success)]"
                : "bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isWarded ? "fill-current" : ""}`} />
            {isWarded ? "Warded ✓" : "Save (Wards)"}
          </button>

          <div className="ml-auto flex flex-wrap items-center gap-1">
            {canBlockThreadAuthor && (
              <button
                type="button"
                disabled={blockingAuthor || isThreadAuthorBlocked}
                onClick={handleBlockThreadAuthor}
                className="inline-flex min-h-12 items-center gap-1.5 rounded-xl px-3 text-[13px] font-medium text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--semantic-danger-text)] disabled:opacity-60"
              >
                <Ban className="h-4 w-4" />
                {isThreadAuthorBlocked
                  ? "Blocked"
                  : blockingAuthor
                    ? "Blocking..."
                    : `Block @${thread.authorHandle}`}
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setReportingTarget({
                  type: "thread",
                  id: thread.id,
                  preview: thread.title,
                  authorId: thread.isAnonymous ? null : thread.authorId,
                  authorHandle: thread.isAnonymous ? undefined : thread.authorHandle,
                })
              }
              className="inline-flex min-h-12 items-center gap-2 rounded-xl px-3 text-[13px] font-medium text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--semantic-danger-text)]"
            >
              <Flag className="h-4 w-4" />
              Report
            </button>
          </div>
        </div>
      </article>

      {/* Reply Composer with Low-Effort Spam Guard */}
      {!thread.isLocked ? (
        <CommentComposer
          replyingTo={replyingTo}
          prefillMention={prefillMention}
          textareaRef={composerTextareaRef}
          onCancelReply={() => {
            setReplyingTo(null);
            setPrefillMention(null);
          }}
          onSubmitComment={handlePostComment}
          onQuickWard={handleEnsureWard}
          onQuickUpvote={handleEnsureUpvote}
        />
      ) : (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-center text-[14px] text-[var(--text-secondary)]">
          This thread is locked by moderators.
        </div>
      )}

      {/* Comment Sort Tabs (Best | Newest | OP Replies Only) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold text-[var(--text-primary)]">
          <MessageSquare className="h-4 w-4 text-[var(--accent-text)]" />
          Replies ({visibleComments.length})
        </h2>
        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1 text-[13px] font-semibold">
          {(["best", "newest", "op"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setSort(tab)}
              className={`min-h-12 rounded-lg px-3 transition-colors ${
                sort === tab
                  ? "bg-[var(--surface-elevated)] text-[var(--accent-text)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {tab === "best" ? "Best" : tab === "newest" ? "Newest" : "OP Replies"}
            </button>
          ))}
        </div>
      </div>

      {/* 2-Level Nested Comment List or Explicit Error State */}
      {commentsError ? (
        <ErrorState
          title="Could not load replies"
          message={commentsError}
          onRetry={retryLoadComments}
        />
      ) : rootComments.length === 0 ? (
        <EmptyState
          title={sort === "op" ? "No OP replies yet" : "Be the first to share a real reply"}
          description="Skip 'wards' or 'ty ts'—use the Save (Wards) button above to bookmark, and leave a thoughtful comment below."
        />
      ) : (
        <div className="space-y-3">
          {rootComments.map((comment) => {
            const children = childrenByRoot.get(comment.id) ?? [];
            const isCommentVoted = votedCommentIds.has(comment.id);
            const quotedParent =
              sort === "op" && comment.parentId
                ? commentById.get(comment.parentId)
                : undefined;

            return (
              <div
                key={comment.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                  <span className="truncate font-semibold text-[var(--text-primary)]">
                    @{comment.authorHandle}
                  </span>
                  {comment.isOpReply && (
                    <span className="rounded bg-[var(--accent-tonal)] px-2 py-0.5 text-[12px] font-bold text-[var(--accent-text)] uppercase">
                      OP
                    </span>
                  )}
                  <span>&bull; {formatRelativeTime(comment.createdAt)}</span>
                </div>

                {quotedParent && (
                  <div
                    className={`mb-2.5 rounded-lg border-l-2 border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 py-2 text-[12px] text-[var(--text-secondary)] ${
                      isSensitive ? "stealth-blur" : ""
                    }`}
                    data-peek={peekAttr}
                  >
                    <span className="font-semibold text-[var(--text-primary)]">
                      In reply to @{quotedParent.authorHandle}:
                    </span>{" "}
                    <span className="line-clamp-2">
                      {buildQuoteSnippet(quotedParent.bodyMarkdown)}
                    </span>
                  </div>
                )}

                <div
                  className={isSensitive ? "stealth-blur" : ""}
                  data-peek={peekAttr}
                >
                  <SafeMarkdown content={comment.bodyMarkdown} compact />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={isCommentVoted}
                    onClick={() => handleUpvoteComment(comment.id)}
                    className={`inline-flex min-h-12 min-w-12 items-center justify-center gap-1 rounded-xl px-3 text-[13px] font-semibold transition-colors ${
                      isCommentVoted
                        ? "bg-[var(--accent-tonal)] text-[var(--accent-text)]"
                        : "bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <ArrowBigUp className={`h-4 w-4 ${isCommentVoted ? "fill-current" : ""}`} />
                    {comment.upvotesCount}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReplyToComment(comment, false)}
                    className="inline-flex min-h-12 items-center gap-1 rounded-xl px-3 text-[13px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
                  >
                    <CornerDownRight className="h-4 w-4" />
                    Reply
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setReportingTarget({
                        type: "comment",
                        id: comment.id,
                        preview: comment.bodyMarkdown,
                        authorId: comment.isAnonymous ? null : comment.authorId,
                        authorHandle: comment.isAnonymous ? undefined : comment.authorHandle,
                      })
                    }
                    className="ml-auto inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--semantic-danger-text)]"
                    aria-label="Report comment"
                  >
                    <Flag className="h-4 w-4" />
                  </button>
                </div>

                {/* Level-2 Indented Child Replies */}
                {children.length > 0 && (
                  <div className="mt-3 space-y-2 border-l-2 border-[var(--border-subtle)] pl-4">
                    {children.map((child) => {
                      const isChildVoted = votedCommentIds.has(child.id);
                      return (
                        <div
                          key={child.id}
                          className="rounded-lg bg-[var(--surface-elevated)] p-3"
                        >
                          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                            <span className="truncate font-semibold text-[var(--text-primary)]">
                              @{child.authorHandle}
                            </span>
                            {child.isOpReply && (
                              <span className="rounded bg-[var(--accent-tonal)] px-2 py-0.5 text-[12px] font-bold text-[var(--accent-text)] uppercase">
                                OP
                              </span>
                            )}
                            <span>&bull; {formatRelativeTime(child.createdAt)}</span>
                          </div>

                          <div
                            className={isSensitive ? "stealth-blur" : ""}
                            data-peek={peekAttr}
                          >
                            <SafeMarkdown content={child.bodyMarkdown} compact />
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              aria-pressed={isChildVoted}
                              onClick={() => handleUpvoteComment(child.id)}
                              className={`inline-flex min-h-12 min-w-12 items-center justify-center gap-1 rounded-xl px-3 text-[13px] font-semibold transition-colors ${
                                isChildVoted
                                  ? "bg-[var(--accent-tonal)] text-[var(--accent-text)]"
                                  : "bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                              }`}
                            >
                              <ArrowBigUp
                                className={`h-4 w-4 ${isChildVoted ? "fill-current" : ""}`}
                              />
                              {child.upvotesCount}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReplyToComment(child, true)}
                              className="inline-flex min-h-12 items-center gap-1 rounded-xl px-3 text-[13px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-card)] hover:text-[var(--text-primary)]"
                            >
                              <CornerDownRight className="h-4 w-4" />
                              Reply
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setReportingTarget({
                                  type: "comment",
                                  id: child.id,
                                  preview: child.bodyMarkdown,
                                  authorId: child.isAnonymous ? null : child.authorId,
                                  authorHandle: child.isAnonymous
                                    ? undefined
                                    : child.authorHandle,
                                })
                              }
                              aria-label="Report nested reply"
                              className="ml-auto inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-card)] hover:text-[var(--semantic-danger-text)]"
                            >
                              <Flag className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {hasMoreComments && (
            <div className="pt-2 text-center">
              <button
                type="button"
                disabled={loadingMoreComments}
                onClick={handleLoadMoreComments}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface-card)] px-6 text-[14px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)] disabled:opacity-50"
              >
                {loadingMoreComments ? "Loading more replies..." : "Load More Replies"}
              </button>
            </div>
          )}
        </div>
      )}

      {reportingTarget && (
        <ReportModal
          targetType={reportingTarget.type}
          targetId={reportingTarget.id}
          targetPreview={reportingTarget.preview}
          targetAuthorId={reportingTarget.authorId}
          targetAuthorHandle={reportingTarget.authorHandle}
          onClose={() => setReportingTarget(null)}
        />
      )}
    </div>
  );
}
