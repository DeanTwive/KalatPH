"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  Eye,
  EyeOff,
  Flame,
  Home,
  Scale,
  Shield,
  Sparkles,
  User,
} from "lucide-react";
import { SPACES, WEEKLY_RITUALS } from "@/domain/constants";
import { useStealth } from "@/state/stealth-context";
import { useAuth } from "@/state/auth-context";
import { AgeGateModal } from "./AgeGateModal";
import { AuthModal } from "./AuthModal";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isStealth, toggleStealth } = useStealth();
  const { profile, wards, openAuthModal } = useAuth();

  const isStaff = profile?.role === "moderator" || profile?.role === "admin";

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      <AgeGateModal />
      <AuthModal />

      {/* Sticky Top Header (56px mobile-first) */}
      <header className="sticky top-0 z-30 h-14 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-4">
          <Link
            href="/"
            className="flex min-h-12 items-center gap-2 font-display text-[18px] font-bold tracking-tight text-[var(--text-primary)]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-[14px] font-extrabold text-[var(--accent-on-primary)]">
              <span className="stealth-hide">K</span>
              <span className="stealth-only">N</span>
            </span>
            <span className="stealth-hide">KalatPH</span>
            <span className="stealth-only">Notes</span>
            <span className="stealth-hide hidden rounded-md bg-[var(--accent-tonal)] px-2 py-1 text-[12px] font-semibold text-[var(--accent-text)] sm:inline">
              18+
            </span>
          </Link>

          <div className="flex items-center gap-2">
            {/* 1-Tap Stealth Mode Shield (48x48px min hit target) */}
            <button
              type="button"
              onClick={toggleStealth}
              aria-label={isStealth ? "Exit Stealth Mode" : "Enable Stealth Mode"}
              title="Toggle Stealth Mode (Shift + B)"
              aria-pressed={isStealth}
              className={`inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-xl border px-3 text-[13px] font-semibold transition-colors duration-150 ${
                isStealth
                  ? "border-[var(--semantic-verified)] bg-[var(--semantic-verified-tonal)] text-[var(--semantic-verified)]"
                  : "border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {isStealth ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                {isStealth ? "Stealth ON" : "Stealth"}
              </span>
            </button>

            {profile ? (
              <Link
                href="/profile"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-[13px] font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              >
                <User className="h-4 w-4 text-[var(--accent-primary)]" />
                <span className="max-w-[110px] truncate">@{profile.username}</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={openAuthModal}
                className="inline-flex min-h-12 items-center rounded-xl bg-[var(--accent-primary)] px-4 text-[14px] font-semibold text-[var(--accent-on-primary)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)]"
              >
                Join Free
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Responsive 3-Column Desktop -> Single-Column Mobile Shell */}
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-6 px-4 pt-4 pb-24 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,680px)_300px] xl:justify-center">
        {/* Left Navigation Rail (Desktop) */}
        <aside className="hidden lg:block">
          <nav aria-label="Main navigation" className="sticky top-20 space-y-6">
            <div className="space-y-1">
              <Link
                href="/"
                className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-[14px] font-semibold transition-colors ${
                  pathname === "/"
                    ? "bg-[var(--accent-tonal)] text-[var(--accent-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-card)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Home className="h-5 w-5" />
                Unified Feed
              </Link>
              <Link
                href="/wards"
                className={`flex min-h-12 items-center justify-between rounded-xl px-3 text-[14px] font-semibold transition-colors ${
                  pathname === "/wards"
                    ? "bg-[var(--accent-tonal)] text-[var(--accent-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-card)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Bookmark className="h-5 w-5" />
                  Wards (Saved)
                </span>
                {wards.length > 0 && (
                  <span className="rounded-full bg-[var(--surface-elevated)] px-2 py-0.5 text-[12px] text-[var(--text-secondary)]">
                    {wards.length}
                  </span>
                )}
              </Link>
              <Link
                href="/profile"
                className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-[14px] font-semibold transition-colors ${
                  pathname === "/profile"
                    ? "bg-[var(--accent-tonal)] text-[var(--accent-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-card)] hover:text-[var(--text-primary)]"
                }`}
              >
                <User className="h-5 w-5" />
                My Rank & Profile
              </Link>
              {isStaff && (
                <Link
                  href="/mod"
                  className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-[14px] font-semibold transition-colors ${
                    pathname === "/mod"
                      ? "bg-[var(--accent-tonal)] text-[var(--accent-primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--surface-card)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Shield className="h-5 w-5" />
                  Mod Queue
                </Link>
              )}
              <Link
                href="/takedown"
                className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-[14px] font-semibold transition-colors ${
                  pathname === "/takedown"
                    ? "bg-[var(--accent-tonal)] text-[var(--accent-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-card)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Scale className="h-5 w-5" />
                Takedown / Safety
              </Link>
            </div>

            <div>
              <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                5 Launch Spaces
              </p>
              <div className="space-y-1">
                {SPACES.map((space) => (
                  <Link
                    key={space.slug}
                    href={`/?space=${space.slug}`}
                    className="flex min-h-10 items-center justify-between rounded-xl px-3 text-[14px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-card)] hover:text-[var(--text-primary)]"
                  >
                    <span className="truncate">{space.name}</span>
                    {space.minReadTier === 1 && (
                      <span className="rounded bg-[var(--semantic-verified-tonal)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--semantic-verified)]">
                        Est+
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          </nav>
        </aside>

        {/* Center Main Content */}
        <main className="min-w-0">{children}</main>

        {/* Right Rail (Desktop xl+) */}
        <aside className="hidden xl:block">
          <div className="sticky top-20 space-y-4">
            {/* 3-Gate Established Progress Card */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[14px] font-semibold text-[var(--text-primary)]">
                  <Sparkles className="h-4 w-4 text-[var(--semantic-verified)]" />
                  Established Rank
                </span>
                <span className="rounded-full bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                  {profile?.trustTier === 1 ? "Unlocked ✓" : "3 Gates"}
                </span>
              </div>
              <p className="mb-3 text-[12px] leading-[18px] text-[var(--text-secondary)]">
                Earned via real community contribution—never raw &ldquo;ty ts&rdquo; post spam.
              </p>
              <div className="space-y-2 text-[12px]">
                <div className="flex justify-between text-[var(--text-secondary)]">
                  <span>Active days</span>
                  <span className="font-mono-code text-[var(--text-primary)]">
                    {Math.min(profile?.activeDaysCount ?? 0, 5)} / 5
                  </span>
                </div>
                <div className="flex justify-between text-[var(--text-secondary)]">
                  <span>Net upvotes received</span>
                  <span className="font-mono-code text-[var(--text-primary)]">
                    {Math.min(profile?.netUpvotesCount ?? 0, 15)} / 15
                  </span>
                </div>
                <div className="flex justify-between text-[var(--text-secondary)]">
                  <span>Meaningful posts/replies</span>
                  <span className="font-mono-code text-[var(--text-primary)]">
                    {Math.min(profile?.meaningfulPostsCount ?? 0, 3)} / 3
                  </span>
                </div>
              </div>
            </div>

            {/* Weekly Community Rituals */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
              <p className="mb-3 flex items-center gap-1.5 text-[14px] font-semibold text-[var(--text-primary)]">
                <Flame className="h-4 w-4 text-[var(--accent-primary)]" />
                Weekly Rituals
              </p>
              <div className="space-y-2.5">
                {WEEKLY_RITUALS.map((r) => (
                  <Link
                    key={r.day}
                    href={`/?space=${r.space}`}
                    className="block rounded-lg bg-[var(--surface-elevated)] px-3 py-2 transition-colors hover:bg-[var(--surface-hover)]"
                  >
                    <p className="text-[11px] font-semibold text-[var(--accent-primary)] uppercase">
                      {r.day}
                    </p>
                    <p className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                      {r.title}
                    </p>
                  </Link>
                ))}
              </div>
            </div>

            {/* Safety & Compliance Footer */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-[12px] leading-[18px] text-[var(--text-secondary)]">
              <p className="mb-2 font-semibold text-[var(--text-primary)]">
                100% Consent-First &bull; Zero Pop-Up Ads
              </p>
              <p className="mb-3">
                Zero tolerance for NCII (RA 9995), minor safety violations (RA 11930), or doxxing.
              </p>
              <Link
                href="/takedown"
                className="font-semibold text-[var(--semantic-verified)] hover:underline"
              >
                Submit Account-Free Takedown Request &rarr;
              </Link>
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Navigation Bar (64px + iOS/Android safe-area, 48x48px hit targets) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-4">
          <Link
            href="/"
            aria-current={pathname === "/" ? "page" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 text-[12px] font-medium ${
              pathname === "/"
                ? "text-[var(--accent-text)]"
                : "text-[var(--text-secondary)]"
            }`}
          >
            <Home className="h-5 w-5" />
            Feed
          </Link>
          <Link
            href="/wards"
            aria-current={pathname === "/wards" ? "page" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 text-[12px] font-medium ${
              pathname === "/wards"
                ? "text-[var(--accent-text)]"
                : "text-[var(--text-secondary)]"
            }`}
          >
            <Bookmark className="h-5 w-5" />
            Wards
          </Link>
          <Link
            href="/takedown"
            aria-current={pathname === "/takedown" ? "page" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 text-[12px] font-medium ${
              pathname === "/takedown"
                ? "text-[var(--accent-text)]"
                : "text-[var(--text-secondary)]"
            }`}
          >
            <Scale className="h-5 w-5" />
            Safety
          </Link>
          <Link
            href="/profile"
            aria-current={pathname === "/profile" ? "page" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 text-[12px] font-medium ${
              pathname === "/profile"
                ? "text-[var(--accent-text)]"
                : "text-[var(--text-secondary)]"
            }`}
          >
            <User className="h-5 w-5" />
            Me
          </Link>
        </div>
      </nav>
    </div>
  );
}
