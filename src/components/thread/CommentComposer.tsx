"use client";

import React, { useEffect, useState } from "react";
import { ArrowBigUp, Bookmark, Send, Sparkles, X } from "lucide-react";
import { detectDoxxingWarning, isLowEffortSpamReply } from "@/domain/constants";
import type { Comment } from "@/domain/types";

export function CommentComposer({
  replyingTo,
  prefillMention,
  textareaRef,
  onCancelReply,
  onSubmitComment,
  onQuickWard,
  onQuickUpvote,
}: {
  replyingTo: Comment | null;
  prefillMention?: string | null;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
  onCancelReply: () => void;
  onSubmitComment: (body: string) => Promise<string | null>;
  onQuickWard: () => void;
  onQuickUpvote: () => void;
}) {
  const [body, setBody] = useState("");
  const [spamNudge, setSpamNudge] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const doxxingAlert = detectDoxxingWarning(body);

  useEffect(() => {
    if (!prefillMention) return;
    const cleanHandle = prefillMention.trim().replace(/^@/, "");
    if (!cleanHandle) return;
    const mentionPrefix = `@${cleanHandle} `;

    setBody((prev) => {
      const trimmed = prev.trim();
      if (!trimmed || /^@[a-zA-Z0-9_]+$/.test(trimmed)) {
        return mentionPrefix;
      }
      if (prev.startsWith(mentionPrefix)) return prev;
      return prev;
    });
    setSpamNudge(false);
    setSubmitError(null);
  }, [prefillMention, replyingTo?.id]);

  async function submitBody(bypassSpamGuard: boolean) {
    if (!body.trim() || doxxingAlert || submitting) return;

    // Anti-XenForo Low-Effort Spam Guard (planning/v2.0/02-core-features-and-prd.md)
    if (!bypassSpamGuard && isLowEffortSpamReply(body)) {
      setSpamNudge(true);
      return;
    }

    setSpamNudge(false);
    setSubmitError(null);
    setSubmitting(true);
    const errMessage = await onSubmitComment(body);
    setSubmitting(false);
    if (!errMessage) {
      setBody("");
      onCancelReply();
    } else {
      setSubmitError(errMessage);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitBody(false);
  }

  function handleCancel() {
    setBody((prev) => (/^@[a-zA-Z0-9_]+\s*$/.test(prev.trim()) ? "" : prev));
    setSpamNudge(false);
    onCancelReply();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="scroll-mt-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4"
    >
      {replyingTo && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-[var(--surface-elevated)] px-3 py-1 text-[12px] text-[var(--text-secondary)]">
          <span className="truncate">
            Replying to{" "}
            <strong className="text-[var(--text-primary)]">
              @{replyingTo.authorHandle}
            </strong>
          </span>
          <button
            type="button"
            onClick={handleCancel}
            aria-label="Cancel reply"
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <textarea
        ref={textareaRef}
        rows={3}
        maxLength={5000}
        aria-label="Write a reply"
        value={body}
        onChange={(e) => {
          setBody(e.target.value);
          if (spamNudge) setSpamNudge(false);
          if (submitError) setSubmitError(null);
        }}
        placeholder="Share a thoughtful reply... (Use Save (Wards) to bookmark instead of commenting 'wards' or 'ty ts'!)"
        className="mb-3 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-[14px] leading-[22px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-text)]"
      />

      {/* Non-blocking Low-Effort Spam Guard Nudge */}
      {spamNudge && (
        <div
          role="status"
          className="mb-3 rounded-xl border border-[var(--semantic-warning)]/40 bg-[var(--semantic-warning-tonal)] p-3.5"
        >
          <p className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--semantic-warning)]">
            <Sparkles className="h-4 w-4 shrink-0" />
            Keep threads clean — no need to comment &ldquo;{body.trim()}&rdquo;!
          </p>
          <p className="mb-3 text-[12px] text-[var(--text-secondary)]">
            Use 1-Tap <strong>Save (Wards)</strong> to bookmark &amp; get OP update alerts, or
            tap <strong>Upvote</strong> to appreciate OP. (Or expand your reply to add to the
            discussion.)
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onQuickWard();
                setBody("");
                setSpamNudge(false);
              }}
              className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-[var(--semantic-success)] px-4 text-[13px] font-semibold text-[var(--semantic-on-bright)]"
            >
              <Bookmark className="h-4 w-4" />
              Save to Wards
            </button>
            <button
              type="button"
              onClick={() => {
                onQuickUpvote();
                setBody("");
                setSpamNudge(false);
              }}
              className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 text-[13px] font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              <ArrowBigUp className="h-4 w-4" />
              Upvote OP
            </button>
            {Boolean(replyingTo) && (
              <button
                type="button"
                disabled={submitting || Boolean(doxxingAlert)}
                onClick={() => submitBody(true)}
                className="inline-flex min-h-12 items-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-4 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
              >
                Post anyway
              </button>
            )}
          </div>
        </div>
      )}

      {doxxingAlert && (
        <p className="mb-3 text-[13px] text-[var(--semantic-danger-text)]">{doxxingAlert}</p>
      )}
      {submitError && (
        <p role="alert" className="mb-3 text-[13px] text-[var(--semantic-danger-text)]">
          {submitError}
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] text-[var(--text-muted)]">
          Supports **bold**, *italic*, ||spoilers||
        </span>
        <button
          type="submit"
          disabled={submitting || !body.trim() || Boolean(doxxingAlert)}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 text-[14px] font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          {submitting ? "Posting..." : "Reply"}
        </button>
      </div>
    </form>
  );
}
