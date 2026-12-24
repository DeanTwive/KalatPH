"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowBigUp,
  BadgeCheck,
  Bookmark,
  Flag,
  MessageSquare,
  Pin,
  ShieldAlert,
} from "lucide-react";
import { SPACE_MAP } from "@/domain/constants";
import { formatRelativeTime } from "@/domain/sanitize";
import type { Thread } from "@/domain/types";

interface ThreadCardProps {
  thread: Thread;
  hasUpvoted: boolean;
  isWarded: boolean;
  onToggleUpvote: (thread: Thread) => void;
  onToggleWard: (thread: Thread) => void;
  onReport: (thread: Thread) => void;
}

export const ThreadCard = React.memo(function ThreadCard({
  thread,
  hasUpvoted,
  isWarded,
  onToggleUpvote,
  onToggleWard,
  onReport,
}: ThreadCardProps) {
  const space = SPACE_MAP[thread.spaceSlug];
  const isExplicitSpace = Boolean(space?.isNsfwDefault);
  const isSensitive = Boolean(thread.contentWarning || isExplicitSpace);

  return (
    <article className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 transition-colors duration-150 hover:border-[var(--border-strong)]">
      {/* Meta Row */}
      <div className="mb-2 flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-secondary)]">
        {thread.isPinned && (
          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-tonal)] px-2 py-0.5 font-semibold text-[var(--accent-text)]">
            <Pin className="h-3 w-3" />
            Pinned
          </span>
        )}

        <span
          className={`rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 font-semibold text-[var(--text-primary)] ${
            isExplicitSpace ? "stealth-hide" : ""
          }`}
        >
          {space?.name ?? thread.spaceSlug}
        </span>
        {isExplicitSpace && (
          <span className="stealth-only rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 font-semibold text-[var(--text-secondary)]">
            Note
          </span>
        )}

        <span
          className={`rounded-md border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] font-medium ${
            isSensitive ? "stealth-hide" : ""
          }`}
        >
          {thread.flair}
        </span>

        {thread.contentWarning && (
          <span className="stealth-hide inline-flex items-center gap-1 rounded-md bg-[var(--semantic-warning-tonal)] px-2 py-0.5 text-[11px] font-semibold text-[var(--semantic-warning)]">
            <ShieldAlert className="h-3 w-3" />
            CW: {thread.contentWarning}
          </span>
        )}

        <span className="ml-auto truncate text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
            @{thread.authorHandle}
            {thread.authorVerified && (
              <BadgeCheck
                className="h-3.5 w-3.5 text-[var(--semantic-verified)]"
                aria-label="Verified Creator"
              />
            )}
          </span>{" "}
          &bull; {formatRelativeTime(thread.createdAt)}
        </span>
      </div>

      {/* Title & Preview */}
      <Link href={`/t/${thread.id}`} className="group block">
        <h2
          className={`mb-1.5 line-clamp-2 text-[16px] leading-[22px] font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-text)] ${
            isSensitive ? "stealth-blur" : ""
          }`}
        >
          {thread.title}
        </h2>
        <p
          className={`stealth-hide-preview mb-3 line-clamp-3 text-[14px] leading-[21px] text-[var(--text-secondary)] ${
            isSensitive ? "stealth-blur" : ""
          }`}
        >
          {thread.bodyMarkdown.replace(/\|\|[^|]+\|\|/g, "[spoiler]")}
        </p>
      </Link>

      {/* Action Row (48px min touch targets, wraps safely at 360px / 200% font scale) */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => onToggleUpvote(thread)}
          aria-pressed={hasUpvoted}
          aria-label={hasUpvoted ? "Remove upvote" : "Upvote thread"}
          className={`inline-flex min-h-12 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold transition-colors duration-150 ${
            hasUpvoted
              ? "bg-[var(--accent-tonal)] text-[var(--accent-text)]"
              : "bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
          }`}
        >
          <ArrowBigUp className={`h-5 w-5 ${hasUpvoted ? "fill-current" : ""}`} />
          <span>{thread.upvotesCount}</span>
        </button>

        <Link
          href={`/t/${thread.id}`}
          aria-label={`${thread.commentsCount} comments`}
          className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-[var(--surface-elevated)] px-3 text-[13px] font-semibold text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
        >
          <MessageSquare className="h-4 w-4" />
          <span>{thread.commentsCount}</span>
        </Link>

        {/* 1-Tap Save (Wards) Bookmark */}
        <button
          type="button"
          onClick={() => onToggleWard(thread)}
          aria-pressed={isWarded}
          className={`inline-flex min-h-12 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold transition-colors duration-150 ${
            isWarded
              ? "bg-[var(--semantic-success-tonal)] text-[var(--semantic-success)]"
              : "bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Bookmark className={`h-4 w-4 ${isWarded ? "fill-current" : ""}`} />
          <span>{isWarded ? "Saved ✓" : "Save (Wards)"}</span>
        </button>

        <button
          type="button"
          onClick={() => onReport(thread)}
          aria-label="Report thread"
          className="ml-auto inline-flex h-12 w-12 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--semantic-danger-text)]"
        >
          <Flag className="h-4 w-4" />
        </button>
      </div>
    </article>
  );
});
