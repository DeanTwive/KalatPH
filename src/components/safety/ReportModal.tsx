"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Ban, CheckCircle2, Flag, LogIn, Scale, X } from "lucide-react";
import { REPORT_CATEGORIES } from "@/domain/constants";
import type { ReportCategory } from "@/domain/types";
import { submitReport } from "@/infrastructure/firebase/safety.repo";
import { useAuth } from "@/state/auth-context";

export function ReportModal({
  targetType,
  targetId,
  targetPreview,
  targetAuthorId,
  targetAuthorHandle,
  onClose,
}: {
  targetType: "thread" | "comment" | "user";
  targetId: string;
  targetPreview: string;
  targetAuthorId?: string | null;
  targetAuthorHandle?: string;
  onClose: () => void;
}) {
  const { profile, blockedUserIds, blockUserById, openAuthModal } = useAuth();
  const [category, setCategory] = useState<ReportCategory>("ncii");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const selected =
    REPORT_CATEGORIES.find((c) => c.id === category) ?? REPORT_CATEGORIES[0];

  const canBlockAuthor = Boolean(
    profile && targetAuthorId && targetAuthorId !== profile.uid
  );
  const isAuthorBlocked = Boolean(
    targetAuthorId && blockedUserIds.has(targetAuthorId)
  );
  const cleanHandle = targetAuthorHandle?.replace(/^@/, "");

  async function handleBlockAuthor() {
    if (!targetAuthorId || blocking || isAuthorBlocked) return;
    setBlocking(true);
    setBlockError(null);
    const ok = await blockUserById(targetAuthorId);
    setBlocking(false);
    if (!ok) {
      setBlockError("Could not block this user right now. Please try again.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) {
      onClose();
      openAuthModal("Sign in with an alias to submit a member report.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    const res = await submitReport({
      reporterId: profile.uid,
      targetType,
      targetId,
      targetPreview,
      category,
      severity: selected.severity,
      notes,
    });
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error.message);
      return;
    }
    setSubmitted(true);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--surface-scrim)] p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-card)] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flag className="h-5 w-5 text-[var(--semantic-danger-text)]" />
            <h2 id="report-modal-title" className="text-[18px] font-bold text-[var(--text-primary)]">
              Report {targetType}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="flex h-12 w-12 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!profile ? (
          <div className="space-y-4">
            <p className="truncate rounded-lg bg-[var(--surface-elevated)] px-3 py-2 text-[12px] text-[var(--text-secondary)]">
              Target: {targetPreview}
            </p>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 text-[13px] leading-[20px] text-[var(--text-secondary)]">
              Sign in with an alias to submit a member report, OR use our account-free{" "}
              <strong className="text-[var(--text-primary)]">Public Takedown Portal</strong>{" "}
              for urgent leaks/doxxing/minor safety.
            </div>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openAuthModal("Sign in with an alias to submit a member report.");
                }}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-[14px] font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <LogIn className="h-4 w-4" />
                Sign In
              </button>
              <Link
                href="/takedown"
                onClick={onClose}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[var(--semantic-danger)]/40 bg-[var(--semantic-danger-tonal)] px-4 text-[14px] font-semibold text-[var(--semantic-danger-text)] transition-colors hover:bg-[var(--surface-hover)]"
              >
                <Scale className="h-4 w-4" />
                Public Takedown Portal
              </Link>
            </div>
          </div>
        ) : submitted ? (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-[var(--semantic-success)]" />
            <h3 className="mb-1 text-[16px] font-semibold text-[var(--text-primary)]">
              Report Received
            </h3>
            <p className="mb-5 text-[13px] text-[var(--text-secondary)]">
              Thank you for keeping KalatPH safe and consent-first. Severity-1 reports
              are prioritized immediately in the Mod Queue.
            </p>

            {canBlockAuthor && (
              <div className="mb-3">
                <button
                  type="button"
                  disabled={blocking || isAuthorBlocked}
                  onClick={handleBlockAuthor}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-4 text-[14px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)] disabled:opacity-60"
                >
                  <Ban className="h-4 w-4 text-[var(--semantic-danger-text)]" />
                  {isAuthorBlocked
                    ? `Blocked ${cleanHandle ? `@${cleanHandle}` : "user"} ✓`
                    : blocking
                      ? "Blocking..."
                      : `Block ${cleanHandle ? `@${cleanHandle}` : "this user"}`}
                </button>
                {blockError && (
                  <p role="alert" className="mt-2 text-[12px] text-[var(--semantic-danger-text)]">
                    {blockError}
                  </p>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="min-h-12 w-full rounded-xl bg-[var(--surface-elevated)] font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="truncate rounded-lg bg-[var(--surface-elevated)] px-3 py-2 text-[12px] text-[var(--text-secondary)]">
              Target: {targetPreview}
            </p>

            {canBlockAuthor && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] text-[var(--text-secondary)]">
                    Want to mute {cleanHandle ? `@${cleanHandle}` : "this author"} immediately?
                  </span>
                  <button
                    type="button"
                    disabled={blocking || isAuthorBlocked}
                    onClick={handleBlockAuthor}
                    className="inline-flex min-h-12 items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-[13px] font-semibold text-[var(--semantic-danger-text)] transition-colors hover:bg-[var(--surface-hover)] disabled:opacity-60"
                  >
                    <Ban className="h-4 w-4" />
                    {isAuthorBlocked
                      ? `Blocked ${cleanHandle ? `@${cleanHandle}` : ""} ✓`
                      : blocking
                        ? "Blocking..."
                        : `Block ${cleanHandle ? `@${cleanHandle}` : "user"}`}
                  </button>
                </div>
                {blockError && (
                  <p role="alert" className="mt-2 text-[12px] text-[var(--semantic-danger-text)]">
                    {blockError}
                  </p>
                )}
              </div>
            )}

            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {REPORT_CATEGORIES.map((item) => (
                <label
                  key={item.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                    category === item.id
                      ? "border-[var(--accent-primary)] bg-[var(--accent-tonal)]"
                      : "border-[var(--border-subtle)] bg-[var(--surface-elevated)]"
                  }`}
                >
                  <input
                    type="radio"
                    name="report-category"
                    checked={category === item.id}
                    onChange={() => setCategory(item.id)}
                    className="mt-1 accent-[var(--accent-primary)]"
                  />
                  <div>
                    <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                      {item.label}
                    </p>
                    <p className="text-[12px] text-[var(--text-secondary)]">
                      {item.description}
                    </p>
                  </div>
                </label>
              ))}
            </div>

            <textarea
              rows={3}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional context for moderators..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />

            {errorMsg && (
              <p role="alert" className="text-[13px] text-[var(--semantic-danger-text)]">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="min-h-12 w-full rounded-xl bg-[var(--semantic-danger)] text-[14px] font-semibold text-[var(--semantic-on-danger)] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Submit Report"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
