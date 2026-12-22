"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, BellOff, Bookmark, Trash2 } from "lucide-react";
import { SPACE_MAP } from "@/domain/constants";
import { formatRelativeTime } from "@/domain/sanitize";
import { useAuth } from "@/state/auth-context";
import {
  toggleWardBookmark,
  toggleWardOpNotify,
} from "@/infrastructure/firebase/bookmarks.repo";
import { EmptyState } from "@/components/ui/EmptyErrorStates";

export default function WardsPage() {
  const router = useRouter();
  const { profile, wards, loading, openAuthModal, refreshWards } = useAuth();
  const [busyThreadId, setBusyThreadId] = useState<string | null>(null);

  if (loading) {
    return (
      <div aria-busy="true" aria-label="Loading Wards" className="space-y-3">
        <div className="skeleton-pulse h-20 rounded-xl" />
        <div className="skeleton-pulse h-20 rounded-xl" />
      </div>
    );
  }

  if (!profile) {
    return (
      <EmptyState
        title="Save threads cleanly with Wards"
        description="Sign in with a private alias to bookmark discussions, stories, and series—no more commenting 'wards' or 'bm'."
        actionLabel="Sign Up / Sign In"
        onAction={openAuthModal}
      />
    );
  }

  async function handleToggleNotify(threadId: string, current: boolean) {
    if (!profile || busyThreadId) return;
    setBusyThreadId(threadId);
    await toggleWardOpNotify(profile.uid, threadId, !current);
    await refreshWards();
    setBusyThreadId(null);
  }

  async function handleRemove(
    threadId: string,
    title: string,
    spaceSlug: (typeof wards)[number]["spaceSlug"],
    flair: string
  ) {
    if (!profile || busyThreadId) return;
    setBusyThreadId(threadId);
    await toggleWardBookmark(profile.uid, { id: threadId, title, spaceSlug, flair });
    await refreshWards();
    setBusyThreadId(null);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
        <h1 className="flex items-center gap-2 text-[20px] font-bold">
          <Bookmark className="h-5 w-5 text-[var(--semantic-success)]" />
          My Wards ({wards.length})
        </h1>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          Your private saved threads. Toggle the bell to get notified when the OP posts a new update.
        </p>
      </div>

      {wards.length === 0 ? (
        <EmptyState
          title="No Wards saved yet"
          description="Tap the Wards button on any thread in the feed to save it here instead of commenting 'wards'."
          actionLabel="Explore Feed"
          onAction={() => router.push("/")}
        />
      ) : (
        <div className="space-y-2.5">
          {wards.map((item) => (
            <div
              key={item.threadId}
              className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <Link href={`/t/${item.threadId}`} className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                  <span className="rounded bg-[var(--surface-elevated)] px-2 py-0.5 font-semibold text-[var(--text-primary)]">
                    {SPACE_MAP[item.spaceSlug]?.name ?? item.spaceSlug}
                  </span>
                  <span>{item.flair}</span>
                  <span>&bull; Saved {formatRelativeTime(item.savedAt)}</span>
                </div>
                <p className="line-clamp-2 text-[15px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary-hover)]">
                  {item.threadTitle}
                </p>
              </Link>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleNotify(item.threadId, item.notifyOnOpPost)}
                  className={`inline-flex min-h-12 items-center gap-1.5 rounded-xl px-3 text-[12px] font-semibold transition-colors ${
                    item.notifyOnOpPost
                      ? "bg-[var(--semantic-verified-tonal)] text-[var(--semantic-verified)]"
                      : "bg-[var(--surface-elevated)] text-[var(--text-secondary)]"
                  }`}
                >
                  {item.notifyOnOpPost ? (
                    <Bell className="h-4 w-4" />
                  ) : (
                    <BellOff className="h-4 w-4" />
                  )}
                  {item.notifyOnOpPost ? "OP Alerts ON" : "Alerts OFF"}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleRemove(item.threadId, item.threadTitle, item.spaceSlug, item.flair)
                  }
                  aria-label="Remove Ward"
                  className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--semantic-danger)]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
