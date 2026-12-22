"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowBigUp,
  ArrowLeft,
  BadgeCheck,
  Bookmark,
  CornerDownRight,
  Eye,
  Flag,
  MessageSquare,
  ShieldAlert,
  Sparkles,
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
  listThreadComments,
  upvoteComment,
} from "@/infrastructure/firebase/comments.repo";
import { toggleWardBookmark } from "@/infrastructure/firebase/bookmarks.repo";
import { useAuth } from "@/state/auth-context";
import { useStealth } from "@/state/stealth-context";
import { SafeMarkdown } from "@/components/ui/SafeMarkdown";
import { ThreadDetailSkeleton } from "@/components/ui/Skeletons";
import { EmptyState, ErrorState } from "@/components/ui/EmptyErrorStates";
import { CommentComposer } from "./CommentComposer";
import { ReportModal } from "@/components/safety/ReportModal";

export function ThreadDetailView({ threadId }: { threadId: string }) {
  const { profile, wardIds, blockedUserIds, openAuthModal, refreshWards } = useAuth();
  const { isStealth } = useStealth();
  const [thread, setThread] = useState<Thread | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [sort, setSort] = useState<CommentSort>("best");
  const [hasUpvoted, setHasUpvoted] = useState(false);
  const [isWarded, setIsWarded] = useState(false);
  const [peekingBody, setPeekingBody] = useState(false);
  const [replyingTo, setReplyingTo] = useState<Comment | null>(null);
  const [reportingTarget, setReportingTarget] = useState<{
    type: "thread" | "comment";
    id: string;
    preview: string;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const votePendingRef = useRef(false);
  const wardPendingRef = useRef(false);

  const profileUid = profile?.uid ?? null;
  const canReadEstablished =
    (profile?.trustTier ?? 0) >= 1 ||
    profile?.role === "moderator" ||
    profile?.role === "admin";

  useEffect(() => {
    setIsWarded(wardIds.has(threadId));
  }, [wardIds, threadId]);

  const loadData = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setErrorMsg(null);
    const [tRes, cRes] = await Promise.all([
      getThreadById(threadId),
      listThreadComments(threadId, blockedUserIds),
    ]);
    if (reqId !== requestIdRef.current) return;

    if (!tRes.ok) {
      setErrorMsg(tRes.error.message);
      setLoading(false);
      return;
    }
    setThread(tRes.data);
    if (cRes.ok) setComments(cRes.data);
    if (profileUid) {
      const votes = await getUserThreadVotes([threadId], profileUid);
      if (reqId !== requestIdRef.current) return;
      setHasUpvoted(votes.has(threadId));
    } else {
      setHasUpvoted(false);
    }
    setLoading(false);
  }, [threadId, blockedUserIds, profileUid]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Organize 2-level nested comments cleanly
  const { rootComments, childrenByRoot } = useMemo(() => {
    const filtered = sort === "op" ? comments.filter((c) => c.isOpReply) : comments;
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

    return { rootComments: sortedRoots, childrenByRoot: byRoot };
  }, [comments, sort]);

  async function handleUpvoteThread() {
    if (!thread || votePendingRef.current) return;
    if (!profile) {
      openAuthModal();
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
    } else {
      setHasUpvoted(prevVoted);
      setThread((prev) =>
        prev ? { ...prev, upvotesCount: Math.max(0, prev.upvotesCount - delta) } : prev
      );
    }
  }

  async function handleToggleWard() {
    if (!thread || wardPendingRef.current) return;
    if (!profile) {
      openAuthModal();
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
    } else {
      setIsWarded(prevWarded);
    }
  }

  // Idempotent handlers for Low-Effort Spam Guard (never accidentally undo an active vote/ward!)
  function handleEnsureUpvote() {
    if (!hasUpvoted) handleUpvoteThread();
  }

  function handleEnsureWard() {
    if (!isWarded) handleToggleWard();
  }

  async function handlePostComment(body: string): Promise<string | null> {
    if (!thread) return "Thread not loaded.";
    if (!profile) {
      openAuthModal();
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
    setThread((prev) =>
      prev ? { ...prev, commentsCount: prev.commentsCount + 1 } : prev
    );
    return null;
  }

  async function handleUpvoteComment(commentId: string) {
    if (!profile) {
      openAuthModal();
      return;
    }
    setComments((prev) =>
      prev.map((c) => (c.id === commentId ? { ...c, upvotesCount: c.upvotesCount + 1 } : c))
    );
    const res = await upvoteComment(commentId);
    if (!res.ok) {
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId ? { ...c, upvotesCount: Math.max(0, c.upvotesCount - 1) } : c
        )
      );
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

  return (
    <div className="space-y-4">
      <Link
        href={`/?space=${thread.spaceSlug}`}
        className="inline-flex min-h-12 items-center gap-2 text-[14px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to {space?.name ?? "Feed"}
      </Link>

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
            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--semantic-warning-tonal)] px-2 py-1 font-semibold text-[var(--semantic-warning)]">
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

        <h1 className="mb-4 break-words text-[20px] leading-[28px] font-bold text-[var(--text-primary)]">
          {thread.title}
        </h1>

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

        <div
          className={isSensitive ? "stealth-blur" : ""}
          data-peek={peekingBody ? "true" : "false"}
        >
          <SafeMarkdown content={thread.bodyMarkdown} />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
          <button
            type="button"
            aria-pressed={hasUpvoted}
            onClick={handleUpvoteThread}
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
            onClick={handleToggleWard}
            className={`inline-flex min-h-12 items-center gap-2 rounded-xl px-4 text-[14px] font-semibold transition-colors ${
              isWarded
                ? "bg-[var(--semantic-success-tonal)] text-[var(--semantic-success)]"
                : "bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isWarded ? "fill-current" : ""}`} />
            {isWarded ? "Warded ✓" : "Save to Wards"}
          </button>

          <button
            type="button"
            onClick={() =>
              setReportingTarget({
                type: "thread",
                id: thread.id,
                preview: thread.title,
              })
            }
            className="ml-auto inline-flex min-h-12 items-center gap-2 rounded-xl px-3 text-[13px] font-medium text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--semantic-danger-text)]"
          >
            <Flag className="h-4 w-4" />
            Report
          </button>
        </div>
      </article>

      {/* Reply Composer with Low-Effort Spam Guard */}
      {!thread.isLocked ? (
        <CommentComposer
          replyingTo={replyingTo}
          onCancelReply={() => setReplyingTo(null)}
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
          Replies ({comments.length})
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

      {/* 2-Level Nested Comment List */}
      {rootComments.length === 0 ? (
        <EmptyState
          title={sort === "op" ? "No OP replies yet" : "Be the first to share a real reply"}
          description="Skip 'wards' or 'ty ts'—use the Wards button above to bookmark, and leave a thoughtful comment below."
        />
      ) : (
        <div className="space-y-3">
          {rootComments.map((comment) => {
            const children = childrenByRoot.get(comment.id) ?? [];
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

                <SafeMarkdown content={comment.bodyMarkdown} compact />

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpvoteComment(comment.id)}
                    className="inline-flex min-h-12 items-center gap-1 rounded-xl bg-[var(--surface-elevated)] px-3 text-[13px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <ArrowBigUp className="h-4 w-4" />
                    {comment.upvotesCount}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(comment)}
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
                      })
                    }
                    className="ml-auto inline-flex h-12 w-12 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--semantic-danger-text)]"
                    aria-label="Report comment"
                  >
                    <Flag className="h-4 w-4" />
                  </button>
                </div>

                {/* Level-2 Indented Child Replies */}
                {children.length > 0 && (
                  <div className="mt-3 space-y-2 border-l-2 border-[var(--border-subtle)] pl-4">
                    {children.map((child) => (
                      <div
                        key={child.id}
                        className="rounded-lg bg-[var(--surface-elevated)] p-3"
                      >
                        <div className="mb-1 flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                          <span className="truncate font-semibold text-[var(--text-primary)]">
                            @{child.authorHandle}
                          </span>
                          {child.isOpReply && (
                            <span className="rounded bg-[var(--accent-tonal)] px-2 py-0.5 text-[12px] font-bold text-[var(--accent-text)] uppercase">
                              OP
                            </span>
                          )}
                          <span>&bull; {formatRelativeTime(child.createdAt)}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setReportingTarget({
                                type: "comment",
                                id: child.id,
                                preview: child.bodyMarkdown,
                              })
                            }
                            aria-label="Report nested reply"
                            className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--semantic-danger-text)]"
                          >
                            <Flag className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <SafeMarkdown content={child.bodyMarkdown} compact />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {reportingTarget && (
        <ReportModal
          targetType={reportingTarget.type}
          targetId={reportingTarget.id}
          targetPreview={reportingTarget.preview}
          onClose={() => setReportingTarget(null)}
        />
      )}
    </div>
  );
}
