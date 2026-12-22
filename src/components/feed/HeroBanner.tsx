"use client";

import React from "react";
import { Eye, EyeOff, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { useStealth } from "@/state/stealth-context";
import { useAuth } from "@/state/auth-context";

/**
 * Renders both Stealth & Normal hero banners with frame-0 CSS gating
 * (.stealth-only / .stealth-hide) so zero explicit copy ever flashes on hydration.
 */
export function HeroBanner({ onCompose }: { onCompose: () => void }) {
  const { toggleStealth } = useStealth();
  const { profile, openAuthModal } = useAuth();

  return (
    <>
      <section className="stealth-only mb-4 rounded-xl border border-[var(--semantic-verified)]/40 bg-[var(--surface-card)] px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--semantic-verified)]">
            <EyeOff className="h-4 w-4 shrink-0" />
            <span>
              Stealth Mode Active — previews blurred &amp; tab disguised as{" "}
              <strong className="font-mono-code">Notes — Workspace</strong> (Shift + B)
            </span>
          </div>
          <button
            type="button"
            onClick={toggleStealth}
            className="min-h-12 rounded-xl bg-[var(--surface-elevated)] px-4 text-[13px] font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
          >
            Exit Stealth
          </button>
        </div>
      </section>

      <section className="stealth-hide mb-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
        <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-[var(--accent-tonal)] px-3 py-1 text-[12px] font-semibold tracking-wider text-[var(--accent-text)] uppercase">
          <Sparkles className="h-3.5 w-3.5" />
          18+ Filipino Community &bull; Zero Pop-Up Ads
        </div>

        <h1 className="mb-2 text-[20px] leading-[28px] font-bold tracking-tight text-[var(--text-primary)] sm:text-[28px] sm:leading-[34px]">
          Ang bagong tambayan ng mga Pinoy 18+. Walang pop-up, walang &ldquo;ty ts&rdquo; spam.
        </h1>

        <p className="mb-4 text-[15px] leading-[23px] text-[var(--text-secondary)]">
          Fast dark-mode feeds on mobile data, 1-tap <strong className="text-[var(--text-primary)]">Wards</strong>{" "}
          bookmarks, instant <strong className="text-[var(--text-primary)]">Stealth Mode</strong> for public commutes,
          and 100% consent-first discussions.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          {profile ? (
            <button
              type="button"
              onClick={onCompose}
              className="min-h-12 rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-[14px] font-semibold text-[var(--accent-on-primary)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)]"
            >
              + Start a Thread
            </button>
          ) : (
            <button
              type="button"
              onClick={openAuthModal}
              className="min-h-12 rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-[14px] font-semibold text-[var(--accent-on-primary)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)]"
            >
              Join Free (Alias Only)
            </button>
          )}

          {/* Interactive Conversion Proof (planning/v2.0/06-marketing-growth-and-monetization.md) */}
          <button
            type="button"
            onClick={toggleStealth}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-4 py-3 text-[14px] font-semibold text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--surface-hover)]"
          >
            <Eye className="h-4 w-4 text-[var(--semantic-verified)]" />
            Test Stealth Mode Now
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-[var(--border-subtle)] pt-3 text-[13px] text-[var(--text-muted)]">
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
    </>
  );
}
