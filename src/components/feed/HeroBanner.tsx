"use client";

import React, { useEffect, useState } from "react";
import { Eye, FileText, Lock, ShieldCheck, Sparkles, X } from "lucide-react";
import { useStealth } from "@/state/stealth-context";
import { useAuth } from "@/state/auth-context";

const HERO_DISMISSED_KEY = "kalat_hero_dismissed";

/**
 * Renders a completely public-safe neutral Workspace Notes banner in Stealth Mode,
 * and a compact, dismissible marketing hero for signed-out visitors only so threads
 * appear immediately above the fold on mobile screens.
 */
export function HeroBanner({ onCompose: _onCompose }: { onCompose?: () => void }) {
  const { toggleStealth } = useStealth();
  const { profile, loading, openAuthModal } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(HERO_DISMISSED_KEY) === "1") {
        setDismissed(true);
      }
    } catch {
      // ignore storage restriction
    }
    setHydrated(true);
  }, []);

  function handleDismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(HERO_DISMISSED_KEY, "1");
    } catch {
      // ignore storage restriction
    }
  }

  const showNormalHero = hydrated && !loading && !profile && !dismissed;

  return (
    <>
      {/* Public-safe disguised Stealth banner (never mentions Stealth Mode or KalatPH) */}
      <section className="stealth-only mb-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]">
            <FileText className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            <span>Workspace Notes &mdash; Quick View</span>
          </div>
          <button
            type="button"
            onClick={toggleStealth}
            aria-label="Exit Stealth Mode"
            className="min-h-12 rounded-xl bg-[var(--surface-elevated)] px-3 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
          >
            Standard View
          </button>
        </div>
      </section>

      {showNormalHero && (
        <section className="stealth-hide relative mb-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:mb-4 sm:p-5">
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss welcome banner"
            className="absolute top-2 right-2 flex h-12 w-12 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-tonal)] px-3 py-1 pr-3 text-[11px] font-semibold tracking-wider text-[var(--accent-text)] uppercase sm:text-[12px]">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>18+ Pinoy Community &bull; Zero Pop-Ups</span>
          </div>

          <h1 className="mb-2 pr-10 text-[18px] leading-[24px] font-bold tracking-tight text-[var(--text-primary)] sm:text-[24px] sm:leading-[32px]">
            Ang bagong tambayan ng mga Pinoy 18+. Walang pop-up, walang &ldquo;ty ts&rdquo; spam.
          </h1>

          <p className="mb-3 hidden text-[14px] leading-[21px] text-[var(--text-secondary)] sm:block">
            Fast dark-mode feeds on mobile data, 1-tap{" "}
            <strong className="text-[var(--text-primary)]">Save (Wards)</strong> bookmarks,
            instant <strong className="text-[var(--text-primary)]">Stealth Mode</strong> for
            public commutes, and 100% consent-first discussions.
          </p>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() =>
                openAuthModal("Create a free alias account — no real name required.")
              }
              className="min-h-12 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-[14px] font-semibold text-[var(--accent-on-primary)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)] sm:px-5"
            >
              Join Free (Alias Only)
            </button>

            <button
              type="button"
              onClick={toggleStealth}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-4 py-2 text-[13px] font-semibold text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--surface-hover)] sm:text-[14px]"
            >
              <Eye className="h-4 w-4 text-[var(--semantic-verified)]" />
              <span>Test Stealth</span>
            </button>
          </div>

          <div className="mt-3 hidden flex-wrap gap-x-4 gap-y-2 border-t border-[var(--border-subtle)] pt-3 text-[12px] text-[var(--text-muted)] sm:flex">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-[var(--semantic-verified)]" />
              Alias-only signup (no real name)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--semantic-success)]" />
              Strict anti-doxxing &amp; RA 9995 consent rules
            </span>
          </div>
        </section>
      )}
    </>
  );
}
