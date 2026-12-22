"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Eye, Ghost, Send, X } from "lucide-react";
import { SPACES, SPACE_MAP, detectDoxxingWarning } from "@/domain/constants";
import type { SpaceSlug, Thread } from "@/domain/types";
import { useAuth } from "@/state/auth-context";
import { createThread } from "@/infrastructure/firebase/threads.repo";
import { SafeMarkdown } from "@/components/ui/SafeMarkdown";

const DRAFT_KEY = "kalat_compose_draft_v1";

export function ComposeModal({
  open,
  defaultSpace,
  onClose,
  onCreated,
}: {
  open: boolean;
  defaultSpace: SpaceSlug;
  onClose: () => void;
  onCreated: (thread: Thread) => void;
}) {
  const { profile, openAuthModal } = useAuth();
  const [spaceSlug, setSpaceSlug] = useState<SpaceSlug>(defaultSpace);
  const [flair, setFlair] = useState<string>(SPACE_MAP[defaultSpace].flairs[0]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [contentWarning, setContentWarning] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const draftLoadedRef = React.useRef(false);

  // Restore local draft on open and reset transient modal flags on close
  useEffect(() => {
    if (!open) {
      draftLoadedRef.current = false;
      setPreviewMode(false);
      setErrorMsg(null);
      setIsAnonymous(false);
      return;
    }
    setSpaceSlug(defaultSpace);
    setFlair(SPACE_MAP[defaultSpace].flairs[0]);
    try {
      const saved = window.localStorage.getItem(DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { title?: string; body?: string };
        if (parsed.title) setTitle(parsed.title);
        if (parsed.body) setBody(parsed.body);
      }
    } catch {
      // ignore corrupted draft
    }
    draftLoadedRef.current = true;
  }, [open, defaultSpace]);

  // Auto-save local draft ONLY after initial restore completes (prevents StrictMode erase)
  useEffect(() => {
    if (!open || !draftLoadedRef.current) return;
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ title, body }));
    } catch {
      // ignore quota errors
    }
  }, [open, title, body]);

  if (!open) return null;

  const activeSpace = SPACE_MAP[spaceSlug];
  const doxxingAlert = detectDoxxingWarning(`${title} ${body}`);
  const isLockedSpace =
    activeSpace.minPostTier === 1 &&
    (profile?.trustTier ?? 0) < 1 &&
    profile?.role === "user";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) {
      openAuthModal();
      return;
    }
    if (doxxingAlert) {
      setErrorMsg(doxxingAlert);
      return;
    }
    if (isLockedSpace) {
      setErrorMsg(`Posting in ${activeSpace.name} requires Established rank.`);
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await createThread(
        {
          spaceSlug,
          title,
          bodyMarkdown: body,
          flair,
          contentWarning,
          isAnonymous: activeSpace.allowAnonymous && isAnonymous,
        },
        profile
      );
      if (!res.ok) {
        setErrorMsg(res.error.message);
        return;
      }
      window.localStorage.removeItem(DRAFT_KEY);
      setTitle("");
      setBody("");
      setContentWarning("");
      setIsAnonymous(false);
      onCreated(res.data);
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compose-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-[var(--border-strong)] bg-[var(--surface-card)] p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="compose-title" className="text-[18px] font-bold text-[var(--text-primary)]">
            Start a Thread
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close composer"
            className="flex h-12 w-12 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Space & Flair selectors */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12px] font-semibold text-[var(--text-secondary)]">
                Space
              </label>
              <select
                value={spaceSlug}
                onChange={(e) => {
                  const next = e.target.value as SpaceSlug;
                  setSpaceSlug(next);
                  setFlair(SPACE_MAP[next].flairs[0]);
                }}
                className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-[14px] text-[var(--text-primary)]"
              >
                {SPACES.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name} {s.minPostTier === 1 ? "(Est+)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-semibold text-[var(--text-secondary)]">
                Flair (Required)
              </label>
              <select
                value={flair}
                onChange={(e) => setFlair(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-[14px] text-[var(--text-primary)]"
              >
                {activeSpace.flairs.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Throwaway Alias toggle for Confessions */}
          {activeSpace.allowAnonymous && (
            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 py-2.5">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="h-5 w-5 accent-[var(--accent-primary)]"
              />
              <Ghost className="h-4 w-4 text-[var(--semantic-verified)]" />
              <div className="text-[13px]">
                <span className="font-semibold text-[var(--text-primary)]">
                  Post as Throwaway Alias
                </span>{" "}
                <span className="text-[var(--text-secondary)]">
                  (hides your main handle from public threads)
                </span>
              </div>
            </label>
          )}

          <div>
            <label className="mb-1.5 block text-[12px] font-semibold text-[var(--text-secondary)]">
              Title
            </label>
            <input
              type="text"
              required
              minLength={5}
              maxLength={180}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Write a clear, engaging title..."
              className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[12px] font-semibold text-[var(--text-secondary)]">
                Body (Markdown: **bold**, *italic*, ||spoiler||, &gt; quote)
              </label>
              <button
                type="button"
                onClick={() => setPreviewMode((p) => !p)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold text-[var(--semantic-verified)] hover:bg-[var(--surface-elevated)]"
              >
                <Eye className="h-3.5 w-3.5" />
                {previewMode ? "Edit" : "Preview"}
              </button>
            </div>

            {previewMode ? (
              <div className="min-h-[160px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
                {body.trim() ? (
                  <SafeMarkdown content={body} />
                ) : (
                  <p className="text-[14px] text-[var(--text-muted)]">Nothing to preview yet.</p>
                )}
              </div>
            ) : (
              <textarea
                required
                minLength={10}
                maxLength={20000}
                rows={6}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Share your story, question, or hot take... (External image embeds are stripped automatically to protect member IP privacy.)"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 text-[15px] leading-[23px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-semibold text-[var(--text-secondary)]">
              Content Warning (Optional)
            </label>
            <input
              type="text"
              maxLength={64}
              value={contentWarning}
              onChange={(e) => setContentWarning(e.target.value)}
              placeholder="e.g. Mature Themes, Strong Language"
              className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          {doxxingAlert && (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--semantic-warning)]/40 bg-[var(--semantic-warning-tonal)] p-3 text-[13px] text-[var(--semantic-warning)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{doxxingAlert}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--semantic-danger)]/40 bg-[var(--semantic-danger-tonal)] p-3 text-[13px] text-[var(--semantic-danger)]"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-12 rounded-xl border border-[var(--border-subtle)] px-4 text-[14px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || Boolean(doxxingAlert)}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 text-[14px] font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {submitting ? "Publishing..." : "Publish Thread"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
