"use client";

import React, { useState } from "react";
import { CheckCircle2, Flag, X } from "lucide-react";
import { REPORT_CATEGORIES } from "@/domain/constants";
import type { ReportCategory } from "@/domain/types";
import { submitReport } from "@/infrastructure/firebase/safety.repo";
import { useAuth } from "@/state/auth-context";

export function ReportModal({
  targetType,
  targetId,
  targetPreview,
  onClose,
}: {
  targetType: "thread" | "comment" | "user";
  targetId: string;
  targetPreview: string;
  onClose: () => void;
}) {
  const { profile, openAuthModal } = useAuth();
  const [category, setCategory] = useState<ReportCategory>("ncii");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selected =
    REPORT_CATEGORIES.find((c) => c.id === category) ?? REPORT_CATEGORIES[0];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) {
      openAuthModal();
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-card)] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flag className="h-5 w-5 text-[var(--semantic-danger)]" />
            <h2 id="report-modal-title" className="text-[18px] font-bold">
              Report {targetType}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="flex h-12 w-12 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {submitted ? (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-[var(--semantic-success)]" />
            <h3 className="mb-1 text-[16px] font-semibold">Report Received</h3>
            <p className="mb-5 text-[13px] text-[var(--text-secondary)]">
              Thank you for keeping KalatPH safe and consent-first. Severity-1 reports
              are prioritized immediately in the Mod Queue.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="min-h-12 w-full rounded-xl bg-[var(--surface-elevated)] font-semibold text-[var(--text-primary)]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="truncate rounded-lg bg-[var(--surface-elevated)] px-3 py-2 text-[12px] text-[var(--text-secondary)]">
              Target: {targetPreview}
            </p>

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
              <p className="text-[13px] text-[var(--semantic-danger)]">{errorMsg}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="min-h-12 w-full rounded-xl bg-[var(--semantic-danger)] text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Submit Report"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
