"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bold,
  Eye,
  EyeOff,
  Ghost,
  Lock,
  Quote,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import { SPACES, SPACE_MAP, detectDoxxingWarning } from "@/domain/constants";
import type { SpaceSlug, Thread } from "@/domain/types";
import { useAuth } from "@/state/auth-context";
import { createThread } from "@/infrastructure/firebase/threads.repo";
import { SafeMarkdown } from "@/components/ui/SafeMarkdown";

const DRAFT_KEY = "kalat_compose_draft_v1";

interface ComposeDraft {
  spaceSlug?: SpaceSlug;
  flair?: string;
  title?: string;
  body?: string;
  contentWarning?: string;
  isAnonymous?: boolean;
}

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
  const [confirmClose, setConfirmClose] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const draftLoadedRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const hasDraftText = Boolean(
    title.trim() || body.trim() || contentWarning.trim()
  );

  // Restore full local draft on open and reset transient modal flags on close
  useEffect(() => {
    if (!open) {
      draftLoadedRef.current = false;
      setPreviewMode(false);
      setConfirmClose(false);
      setErrorMsg(null);
      return;
    }

    let nextSpace: SpaceSlug = defaultSpace;
    let nextFlair: string = SPACE_MAP[defaultSpace].flairs[0];
    let nextTitle = "";
    let nextBody = "";
    let nextCw = "";
    let nextAnon = false;

    try {
      const saved = window.localStorage.getItem(DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ComposeDraft;
        const hasSavedContent = Boolean(
          parsed.title?.trim() ||
            parsed.body?.trim() ||
            parsed.contentWarning?.trim()
        );
        if (hasSavedContent && parsed.spaceSlug && parsed.spaceSlug in SPACE_MAP) {
          nextSpace = parsed.spaceSlug;
          const validFlairs = SPACE_MAP[nextSpace].flairs;
          nextFlair =
            parsed.flair && validFlairs.includes(parsed.flair)
              ? parsed.flair
              : validFlairs[0];
        }
        if (parsed.title) nextTitle = parsed.title;
        if (parsed.body) nextBody = parsed.body;
        if (parsed.contentWarning) nextCw = parsed.contentWarning;
        if (typeof parsed.isAnonymous === "boolean") {
          nextAnon = SPACE_MAP[nextSpace].allowAnonymous && parsed.isAnonymous;
        }
      }
    } catch {
      // ignore corrupted draft
    }

    setSpaceSlug(nextSpace);
    setFlair(nextFlair);
    setTitle(nextTitle);
    setBody(nextBody);
    setContentWarning(nextCw);
    setIsAnonymous(nextAnon);
    draftLoadedRef.current = true;
  }, [open, defaultSpace]);

  // Auto-save full local draft ONLY after initial restore completes (prevents StrictMode erase)
  useEffect(() => {
    if (!open || !draftLoadedRef.current) return;
    try {
      const payload: ComposeDraft = {
        spaceSlug,
        flair,
        title,
        body,
        contentWarning,
        isAnonymous,
      };
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, [open, spaceSlug, flair, title, body, contentWarning, isAnonymous]);

  const handleRequestClose = useCallback(() => {
    if (submitting) return;
    if (hasDraftText && !confirmClose) {
      setConfirmClose(true);
      return;
    }
    setConfirmClose(false);
    onClose();
  }, [submitting, hasDraftText, confirmClose, onClose]);

  const handleDiscardAndClose = useCallback(() => {
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore storage errors
    }
    setTitle("");
    setBody("");
    setContentWarning("");
    setIsAnonymous(false);
    setConfirmClose(false);
    onClose();
  }, [onClose]);

  // Escape key close (shows inline confirmation if draft has text)
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        handleRequestClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, handleRequestClose]);

  const insertFormatting = useCallback(
    (kind: "bold" | "spoiler" | "quote") => {
      if (previewMode) setPreviewMode(false);
      const el = textareaRef.current;
      const start = el?.selectionStart ?? body.length;
      const end = el?.selectionEnd ?? body.length;
      const selected = body.slice(start, end);

      let replacement = "";
      let cursorOffsetStart = 0;
      let cursorOffsetEnd = 0;

      if (kind === "bold") {
        const inner = selected || "bold text";
        replacement = `**${inner}**`;
        cursorOffsetStart = 2;
        cursorOffsetEnd = 2 + inner.length;
      } else if (kind === "spoiler") {
        const inner = selected || "spoiler text";
        replacement = `||${inner}||`;
        cursorOffsetStart = 2;
        cursorOffsetEnd = 2 + inner.length;
      } else {
        const inner = selected || "quoted text";
        const needsLeadingNewline = start > 0 && body[start - 1] !== "\n";
        const prefix = needsLeadingNewline ? "\n> " : "> ";
        replacement = `${prefix}${inner.replace(/\n/g, "\n> ")}`;
        cursorOffsetStart = prefix.length;
        cursorOffsetEnd = replacement.length;
      }

      const nextBody = body.slice(0, start) + replacement + body.slice(end);
      setBody(nextBody);

      window.requestAnimationFrame(() => {
        const target = textareaRef.current;
        if (target) {
          target.focus();
          target.setSelectionRange(
            start + cursorOffsetStart,
            start + cursorOffsetEnd
          );
        }
      });
    },
    [body, previewMode]
  );

  if (!open) return null;

  const activeSpace = SPACE_MAP[spaceSlug];
  const doxxingAlert = detectDoxxingWarning(`${title} ${body}`);
  const isStaff = profile?.role === "moderator" || profile?.role === "admin";
  const isLockedSpace =
    activeSpace.minPostTier === 1 &&
    (profile?.trustTier ?? 0) < 1 &&
    !isStaff;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) {
      openAuthModal("Sign in with an alias to publish your thread.");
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
      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        // ignore storage errors
      }
      setTitle("");
      setBody("");
      setContentWarning("");
      setIsAnonymous(false);
      setConfirmClose(false);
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
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleRequestClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--surface-scrim)] p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-[var(--border-strong)] bg-[var(--surface-card)] p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2
            id="compose-title"
            className="text-[18px] font-bold text-[var(--text-primary)]"
          >
            Start a Thread
          </h2>
          <button
            type="button"
            onClick={handleRequestClose}
            aria-label="Close composer"
            className="flex h-12 w-12 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Inline non-blocking close confirmation when draft has content */}
        {confirmClose && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-[var(--semantic-warning)]/40 bg-[var(--semantic-warning-tonal)] p-3"
          >
            <p className="mb-2 text-[13px] font-medium text-[var(--text-primary)]">
              You have an unfinished draft (auto-saved on this device). What
              would you like to do?
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setConfirmClose(false)}
                className="min-h-12 rounded-xl bg-[var(--surface-card)] px-4 text-[13px] font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-12 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-4 text-[13px] font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              >
                Save Draft &amp; Close
              </button>
              <button
                type="button"
                onClick={handleDiscardAndClose}
                className="min-h-12 rounded-xl bg-[var(--semantic-danger-tonal)] px-4 text-[13px] font-semibold text-[var(--semantic-danger-text)] hover:opacity-90"
              >
                Discard Draft
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Space & Flair selectors */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="compose-space"
                className="mb-1.5 block text-[12px] font-semibold text-[var(--text-secondary)]"
              >
                Space
              </label>
              <select
                id="compose-space"
                value={spaceSlug}
                onChange={(e) => {
                  const next = e.target.value as SpaceSlug;
                  setSpaceSlug(next);
                  setFlair(SPACE_MAP[next].flairs[0]);
                  if (!SPACE_MAP[next].allowAnonymous) {
                    setIsAnonymous(false);
                  }
                }}
                className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-[14px] text-[var(--text-primary)]"
              >
                {SPACES.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name}
                    {s.minPostTier === 1 ? " (Established Only)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="compose-flair"
                className="mb-1.5 block text-[12px] font-semibold text-[var(--text-secondary)]"
              >
                Flair (Required)
              </label>
              <select
                id="compose-flair"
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

          {/* Immediate inline lock banner for Newcomers selecting Established-only Spaces */}
          {isLockedSpace && (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-xl border border-[var(--semantic-verified)]/40 bg-[var(--semantic-verified-tonal)] p-3 text-[13px] text-[var(--text-primary)] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--semantic-verified)]" />
                <div>
                  <p className="font-semibold">
                    {activeSpace.name} requires Established rank to post
                  </p>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    Unlocks at 7+ days account age, 5 active days, 15 net
                    upvotes, and 3 meaningful posts/replies.
                  </p>
                </div>
              </div>
              <Link
                href="/profile"
                onClick={onClose}
                className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-card)] px-4 text-[13px] font-semibold text-[var(--semantic-verified)] hover:bg-[var(--surface-hover)]"
              >
                Check My Rank &rarr;
              </Link>
            </div>
          )}

          {/* Selected Space rules reminder */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/70 px-3.5 py-2.5 text-[12px] text-[var(--text-secondary)]">
            <p className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--semantic-success)]" />
              {activeSpace.name} Rules
            </p>
            <ul className="list-disc space-y-0.5 pl-4 leading-[18px]">
              {activeSpace.rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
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
              <Ghost className="h-4 w-4 shrink-0 text-[var(--semantic-verified)]" />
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
            <label
              htmlFor="compose-thread-title"
              className="mb-1.5 block text-[12px] font-semibold text-[var(--text-secondary)]"
            >
              Title
            </label>
            <input
              id="compose-thread-title"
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
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="compose-body"
                className="text-[12px] font-semibold text-[var(--text-secondary)]"
              >
                Body
              </label>

              {/* Formatting toolbar + 48px Preview toggle */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => insertFormatting("bold")}
                  aria-label="Insert bold formatting"
                  className="inline-flex min-h-12 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-[12px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                >
                  <Bold className="h-3.5 w-3.5" />
                  Bold
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting("spoiler")}
                  aria-label="Insert spoiler tag"
                  className="inline-flex min-h-12 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-[12px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  Spoiler
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting("quote")}
                  aria-label="Insert quote block"
                  className="inline-flex min-h-12 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-[12px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                >
                  <Quote className="h-3.5 w-3.5" />
                  Quote
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode((p) => !p)}
                  className="inline-flex min-h-12 items-center gap-1.5 rounded-xl border border-[var(--semantic-verified)]/40 bg-[var(--semantic-verified-tonal)] px-3 text-[12px] font-semibold text-[var(--semantic-verified)] transition-colors hover:opacity-90"
                >
                  <Eye className="h-4 w-4" />
                  {previewMode ? "Edit" : "Preview"}
                </button>
              </div>
            </div>

            {previewMode ? (
              <div className="min-h-[160px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
                {body.trim() ? (
                  <SafeMarkdown content={body} />
                ) : (
                  <p className="text-[14px] text-[var(--text-muted)]">
                    Nothing to preview yet.
                  </p>
                )}
              </div>
            ) : (
              <textarea
                id="compose-body"
                ref={textareaRef}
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
            <label
              htmlFor="compose-cw"
              className="mb-1.5 block text-[12px] font-semibold text-[var(--text-secondary)]"
            >
              Content Warning (Optional)
            </label>
            <input
              id="compose-cw"
              type="text"
              maxLength={64}
              value={contentWarning}
              onChange={(e) => setContentWarning(e.target.value)}
              placeholder="e.g. Mature Themes, Strong Language, Relationship Vent"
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
              className="rounded-xl border border-[var(--semantic-danger)]/40 bg-[var(--semantic-danger-tonal)] p-3 text-[13px] text-[var(--semantic-danger-text)]"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleRequestClose}
              className="min-h-12 rounded-xl border border-[var(--border-subtle)] px-4 text-[14px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || Boolean(doxxingAlert) || isLockedSpace}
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
