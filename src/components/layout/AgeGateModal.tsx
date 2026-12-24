"use client";

import React, { useEffect, useState } from "react";
import { ShieldAlert, EyeOff, CheckCircle2 } from "lucide-react";
import { useStealth } from "@/state/stealth-context";

const AGE_KEY = "kalat_age_ok";

export function AgeGateModal() {
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [startStealth, setStartStealth] = useState(false);
  const { setStealth } = useStealth();

  useEffect(() => {
    try {
      const confirmed = window.localStorage.getItem(AGE_KEY) === "1";
      if (confirmed) {
        document.documentElement.dataset.ageOk = "true";
      } else {
        setNeedsConfirmation(true);
      }
    } catch {
      setNeedsConfirmation(true);
    }
  }, []);

  if (!needsConfirmation) return null;

  function handleConfirm() {
    document.documentElement.dataset.ageOk = "true";
    try {
      window.localStorage.setItem(AGE_KEY, "1");
    } catch {
      // ignore storage restriction
    }
    if (startStealth) {
      setStealth(true);
    }
    setNeedsConfirmation(false);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="age-gate-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--surface-scrim)] p-4 backdrop-blur-md"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-card)] p-6 shadow-2xl">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-tonal)] text-[var(--accent-text)]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[12px] font-semibold tracking-wider text-[var(--accent-text)] uppercase">
              18+ Adult Community Gate
            </p>
            <h2
              id="age-gate-title"
              className="text-[20px] font-bold text-[var(--text-primary)]"
            >
              Welcome to KalatPH
            </h2>
          </div>
        </div>

        <p className="mb-4 text-[14px] leading-[22px] text-[var(--text-secondary)]">
          KalatPH is a <strong className="text-[var(--text-primary)]">100% consensual 18+ Filipino community</strong>.
          By entering, you confirm you are at least <strong className="text-[var(--text-primary)]">18 years old</strong> and
          agree to zero tolerance for non-consensual leaks (RA 9995), minor safety violations (RA 11930), and doxxing.
        </p>

        <label className="mb-6 flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 py-3 transition-colors hover:border-[var(--border-strong)]">
          <input
            type="checkbox"
            checked={startStealth}
            onChange={(e) => setStartStealth(e.target.checked)}
            className="h-5 w-5 accent-[var(--accent-primary)]"
          />
          <div className="flex-1">
            <div className="flex items-center gap-1.5 text-[14px] font-medium text-[var(--text-primary)]">
              <EyeOff className="h-4 w-4 text-[var(--semantic-verified)]" />
              Start in Stealth Mode
            </div>
            <p className="text-[12px] text-[var(--text-secondary)]">
              Blurs sensitive previews & disguises tab as &ldquo;Notes — Workspace&rdquo; (great for MRT/office).
            </p>
          </div>
        </label>

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-[15px] font-semibold text-[var(--accent-on-primary)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)]"
          >
            <CheckCircle2 className="h-5 w-5" />
            I am 18+ — Enter
          </button>
          <a
            href="https://www.google.com"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 py-3 text-[14px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Leave
          </a>
        </div>
      </div>
    </div>
  );
}
