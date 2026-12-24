"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, CheckCircle2, Copy, Scale, ShieldAlert } from "lucide-react";
import { submitPublicTakedown } from "@/infrastructure/firebase/safety.repo";
import type { TakedownSubmission } from "@/domain/types";

export default function TakedownPage() {
  const [claimType, setClaimType] = useState<TakedownSubmission["claimType"]>("ncii");
  const [targetUrl, setTargetUrl] = useState("");
  const [claimantContact, setClaimantContact] = useState("");
  const [notes, setNotes] = useState("");
  const [attested, setAttested] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<TakedownSubmission | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function handleCopyCaseCode(caseCode: string) {
    try {
      await navigator.clipboard.writeText(caseCode);
      setCopiedCode(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopiedCode(false);
        copyTimerRef.current = null;
      }, 2500);
    } catch {
      // Fallback: prompt user if clipboard API is unavailable
      setCopiedCode(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!attested) {
      setErrorMsg("Please confirm the good-faith attestation box before submitting.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);

    const res = await submitPublicTakedown({
      claimType,
      targetUrl,
      claimantContact,
      notes,
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error.message);
      return;
    }
    setReceipt(res.data);
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--semantic-danger-tonal)] text-[var(--semantic-danger-text)]">
            <Scale className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[var(--semantic-danger-text)] uppercase">
              No Account Required &bull; RA 9995 / RA 11930 / DMCA
            </p>
            <h1 className="text-[20px] font-bold text-[var(--text-primary)]">
              Public Takedown &amp; Privacy Removal
            </h1>
          </div>
        </div>

        <p className="text-[14px] leading-[22px] text-[var(--text-secondary)]">
          Anyone—even without a KalatPH account—can report non-consensual intimate content
          (RA 9995), suspected minor safety violations (RA 11930), personal doxxing (RA 10173),
          or copyright infringement. Valid NCII and minor-safety reports are permanently purged
          and hash-blocked from re-upload.
        </p>
      </section>

      {receipt ? (
        <section className="rounded-2xl border border-[var(--semantic-success)]/40 bg-[var(--surface-card)] p-6 text-center">
          <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-[var(--semantic-success)]" />
          <h2 className="mb-1 text-[18px] font-bold text-[var(--text-primary)]">
            Takedown Request Logged
          </h2>
          <p className="mb-3 text-[14px] text-[var(--text-secondary)]">
            Save your tracking reference code below:
          </p>
          <p className="font-mono-code mb-4 inline-block rounded-xl bg-[var(--surface-elevated)] px-5 py-2.5 text-[18px] font-bold text-[var(--semantic-verified)]">
            {receipt.caseCode}
          </p>
          <p className="mb-5 text-[13px] text-[var(--text-secondary)]">
            High-severity NCII and safety reports are prioritized immediately (&lt; 24h SLA).
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => handleCopyCaseCode(receipt.caseCode)}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 text-[14px] font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              {copiedCode ? (
                <>
                  <Check className="h-4 w-4" />
                  Copied ✓
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy Case Code
                </>
              )}
            </button>
            <Link
              href="/"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-5 text-[14px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)]"
            >
              <ArrowLeft className="h-4 w-4" />
              Return to Feed
            </Link>
          </div>
        </section>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6"
        >
          <div>
            <label className="mb-1.5 block text-[13px] font-semibold text-[var(--text-secondary)]">
              Violation Type
            </label>
            <select
              value={claimType}
              onChange={(e) =>
                setClaimType(e.target.value as TakedownSubmission["claimType"])
              }
              className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-[14px] text-[var(--text-primary)]"
            >
              <option value="ncii">Non-Consensual Intimate Content / Leak (RA 9995)</option>
              <option value="csam">Suspected Minor / Underage Safety (RA 11930)</option>
              <option value="doxxing">Personal Info / Doxxing Removal (RA 10173)</option>
              <option value="dmca">Copyright / Uncredited Original Work (DMCA)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-semibold text-[var(--text-secondary)]">
              Target Thread URL or Thread ID
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={500}
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://kalat.ph/t/..."
              className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-[14px] text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-semibold text-[var(--text-secondary)]">
              Contact Email (Private — for status confirmation only)
            </label>
            <input
              type="email"
              required
              value={claimantContact}
              onChange={(e) => setClaimantContact(e.target.value)}
              placeholder="you@example.com"
              className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-[14px] text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-semibold text-[var(--text-secondary)]">
              Details &amp; Context
            </label>
            <textarea
              required
              rows={4}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Describe the content to be removed and why it violates consent, safety, or copyright..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 text-[14px] text-[var(--text-primary)]"
            />
          </div>

          <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5 text-[13px] text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={attested}
              onChange={(e) => setAttested(e.target.checked)}
              className="mt-0.5 h-5 w-5 accent-[var(--accent-primary)]"
            />
            <span>
              I attest in good faith that the information submitted is accurate and relates to
              non-consensual, unlawful, doxxing, or infringing content.
            </span>
          </label>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl bg-[var(--semantic-danger-tonal)] p-3 text-[13px] text-[var(--semantic-danger-text)]"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" />
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-12 w-full rounded-xl bg-[var(--semantic-danger)] text-[14px] font-semibold text-[var(--semantic-on-danger)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? "Submitting..." : "Submit Takedown Request"}
          </button>
        </form>
      )}
    </div>
  );
}
