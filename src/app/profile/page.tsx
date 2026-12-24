"use client";

import React, { useState } from "react";
import {
  BadgeCheck,
  Ban,
  CheckCircle2,
  EyeOff,
  LogOut,
  Shield,
  Sparkles,
  User,
} from "lucide-react";
import { ESTABLISHED_GATES } from "@/domain/constants";
import { useAuth } from "@/state/auth-context";
import { useStealth } from "@/state/stealth-context";
import { updateUserStealthDefault } from "@/infrastructure/firebase/auth.repo";
import { EmptyState } from "@/components/ui/EmptyErrorStates";

export default function ProfilePage() {
  const {
    profile,
    loading,
    blockedUserIds,
    unblockUserById,
    openAuthModal,
    signOut,
    refreshProfile,
  } = useAuth();
  const { isStealth, toggleStealth } = useStealth();
  const [savingDefault, setSavingDefault] = useState(false);
  const [busyUnblockUid, setBusyUnblockUid] = useState<string | null>(null);
  const [unblockError, setUnblockError] = useState<string | null>(null);

  if (loading) {
    return <div className="skeleton-pulse h-48 rounded-2xl" />;
  }

  if (!profile) {
    return (
      <EmptyState
        title="Sign in to view your KalatPH profile"
        description="Track your 3-Gate progress toward Established rank, sync your Stealth Mode preference, and manage your Saved Threads (Wards)."
        actionLabel="Create Alias / Sign In"
        onAction={() =>
          openAuthModal("Sign in with a private alias to view your profile and settings.")
        }
      />
    );
  }

  const accountAgeDays = Math.max(
    0,
    Math.floor((Date.now() - profile.createdAt) / (1000 * 60 * 60 * 24))
  );

  const gates = [
    {
      label: `Account age (≥ ${ESTABLISHED_GATES.minAccountAgeDays} days)`,
      current: accountAgeDays,
      target: ESTABLISHED_GATES.minAccountAgeDays,
    },
    {
      label: `Active visit days (≥ ${ESTABLISHED_GATES.minActiveDays} days)`,
      current: profile.activeDaysCount,
      target: ESTABLISHED_GATES.minActiveDays,
    },
    {
      label: `Net upvotes received (≥ ${ESTABLISHED_GATES.minNetUpvotes})`,
      current: profile.netUpvotesCount,
      target: ESTABLISHED_GATES.minNetUpvotes,
    },
    {
      label: `Meaningful posts/replies (≥ ${ESTABLISHED_GATES.minMeaningfulPosts})`,
      current: profile.meaningfulPostsCount,
      target: ESTABLISHED_GATES.minMeaningfulPosts,
    },
  ];

  const blockedList = Array.from(blockedUserIds);

  async function handleToggleStealthDefault() {
    if (!profile || savingDefault) return;
    setSavingDefault(true);
    try {
      const nextDefault = !profile.stealthDefault;
      await updateUserStealthDefault(profile.uid, nextDefault);
      await refreshProfile();
    } finally {
      setSavingDefault(false);
    }
  }

  async function handleUnblock(blockedUid: string) {
    if (busyUnblockUid) return;
    setBusyUnblockUid(blockedUid);
    setUnblockError(null);
    try {
      const ok = await unblockUserById(blockedUid);
      if (!ok) {
        setUnblockError("Could not unblock that account right now. Please try again.");
      }
    } finally {
      setBusyUnblockUid(null);
    }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-tonal)] text-[var(--accent-text)]">
              <User className="h-7 w-7" />
            </div>
            <div>
              <h1 className="flex items-center gap-1.5 text-[20px] font-bold text-[var(--text-primary)]">
                @{profile.username}
                {profile.isVerifiedCreator && (
                  <BadgeCheck className="h-5 w-5 text-[var(--semantic-verified)]" />
                )}
              </h1>
              <div className="mt-1 flex flex-wrap gap-2 text-[12px]">
                <span className="rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 font-semibold text-[var(--semantic-verified)]">
                  {profile.trustTier === 1 ? "Established" : "Newcomer"}
                </span>
                {profile.role !== "user" && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-tonal)] px-2 py-0.5 font-semibold text-[var(--accent-text)] uppercase">
                    <Shield className="h-3 w-3" />
                    {profile.role}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={signOut}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-4 text-[14px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </section>

      {/* Transparent 3-Gate Established Progress */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6">
        <h2 className="mb-1 flex items-center gap-2 text-[17px] font-bold text-[var(--text-primary)]">
          <Sparkles className="h-5 w-5 text-[var(--semantic-verified)]" />
          Established Rank Progress
        </h2>
        <p className="mb-4 text-[13px] text-[var(--text-secondary)]">
          Unlocks R4R &amp; Meetups, posting in Originals, and monthly Invite Codes. Earned via
          real community upvotes—never spam comments.
        </p>

        <div className="space-y-4">
          {gates.map((g) => {
            const pct = Math.min(100, Math.round((g.current / g.target) * 100));
            const done = g.current >= g.target;
            return (
              <div key={g.label}>
                <div className="mb-1.5 flex items-center justify-between text-[13px]">
                  <span className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                    {done && (
                      <CheckCircle2 className="h-4 w-4 text-[var(--semantic-success)]" />
                    )}
                    {g.label}
                  </span>
                  <span className="font-mono-code text-[var(--text-secondary)]">
                    {Math.min(g.current, g.target)} / {g.target}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      done ? "bg-[var(--semantic-success)]" : "bg-[var(--accent-primary)]"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Privacy & Stealth Controls */}
      <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-2 text-[16px] font-bold text-[var(--text-primary)]">
              <EyeOff className="h-5 w-5 text-[var(--semantic-verified)]" />
              Current Session Stealth Mode
            </h2>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
              Immediately blur sensitive previews and disguise this tab as &ldquo;Notes —
              Workspace&rdquo; right now. (Shortcut: Shift+B or Ctrl/Cmd+Shift+B)
            </p>
          </div>
          <button
            type="button"
            onClick={toggleStealth}
            aria-pressed={isStealth}
            className={`min-h-12 shrink-0 rounded-xl px-4 text-[13px] font-semibold transition-colors ${
              isStealth
                ? "bg-[var(--semantic-verified)] text-[var(--semantic-on-bright)]"
                : "bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
            }`}
          >
            {isStealth ? "Active Now" : "Off Now"}
          </button>
        </div>

        <div className="border-t border-[var(--border-subtle)] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <h3 className="text-[15px] font-bold text-[var(--text-primary)]">
                Always start in Stealth Mode (Account Default)
              </h3>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                Saved to your account. Automatically enables Stealth Mode whenever you open
                KalatPH in a new session.
              </p>
            </div>
            <button
              type="button"
              disabled={savingDefault}
              onClick={handleToggleStealthDefault}
              aria-pressed={profile.stealthDefault}
              className={`min-h-12 shrink-0 rounded-xl px-4 text-[13px] font-semibold transition-colors disabled:opacity-50 ${
                profile.stealthDefault
                  ? "bg-[var(--semantic-verified)] text-[var(--semantic-on-bright)]"
                  : "bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              }`}
            >
              {savingDefault
                ? "Saving..."
                : profile.stealthDefault
                  ? "Enabled"
                  : "Disabled"}
            </button>
          </div>
        </div>
      </section>

      {/* Blocked Users Management */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6">
        <h2 className="mb-1 flex items-center gap-2 text-[16px] font-bold text-[var(--text-primary)]">
          <Ban className="h-5 w-5 text-[var(--semantic-danger-text)]" />
          Blocked Users ({blockedList.length})
        </h2>
        <p className="mb-4 text-[13px] text-[var(--text-secondary)]">
          Threads and replies from blocked accounts are automatically hidden across your feed.
        </p>

        {unblockError && (
          <p role="alert" className="mb-3 text-[13px] text-[var(--semantic-danger-text)]">
            {unblockError}
          </p>
        )}

        {blockedList.length === 0 ? (
          <p className="rounded-xl bg-[var(--surface-elevated)] px-4 py-3 text-[13px] text-[var(--text-muted)]">
            You have not blocked any users.
          </p>
        ) : (
          <ul className="space-y-2">
            {blockedList.map((blockedUid) => {
              const isBusy = busyUnblockUid === blockedUid;
              return (
                <li
                  key={blockedUid}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 py-2.5"
                >
                  <span className="font-mono-code min-w-0 truncate text-[13px] text-[var(--text-primary)]">
                    {blockedUid}
                  </span>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleUnblock(blockedUid)}
                    className="inline-flex min-h-12 shrink-0 items-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-[13px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)] disabled:opacity-50"
                  >
                    {isBusy ? "Unblocking..." : "Unblock"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
