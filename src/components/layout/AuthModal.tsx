"use client";

import React, { useState } from "react";
import { X, Lock, UserPlus, LogIn } from "lucide-react";
import { useAuth } from "@/state/auth-context";
import {
  registerAliasAccount,
  signInAliasAccount,
} from "@/infrastructure/firebase/auth.repo";

export function AuthModal() {
  const { authModalOpen, closeAuthModal, refreshProfile } = useAuth();
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!authModalOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      if (mode === "signup") {
        const res = await registerAliasAccount({ username, email, password });
        if (!res.ok) {
          setErrorMsg(res.error.message);
          return;
        }
      } else {
        const res = await signInAliasAccount({ email, password });
        if (!res.ok) {
          setErrorMsg(res.error.message);
          return;
        }
      }
      await refreshProfile();
      setUsername("");
      setEmail("");
      setPassword("");
      closeAuthModal();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-card)] p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2
              id="auth-modal-title"
              className="text-[20px] font-bold text-[var(--text-primary)]"
            >
              {mode === "signup" ? "Create Alias Account" : "Sign In to KalatPH"}
            </h2>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Walang real name o Facebook — alias lang.
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close modal"
            className="flex h-12 w-12 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-[var(--surface-elevated)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setErrorMsg(null);
            }}
            className={`min-h-10 rounded-lg text-[14px] font-semibold transition-colors ${
              mode === "signup"
                ? "bg-[var(--surface-card)] text-[var(--text-primary)] shadow"
                : "text-[var(--text-secondary)]"
            }`}
          >
            Sign Up
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMsg(null);
            }}
            className={`min-h-10 rounded-lg text-[14px] font-semibold transition-colors ${
              mode === "login"
                ? "bg-[var(--surface-card)] text-[var(--text-primary)] shadow"
                : "text-[var(--text-secondary)]"
            }`}
          >
            Sign In
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]">
                Public Alias (3–24 chars)
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={24}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. nightowl_mnl"
                className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]">
              Email (Private — never shown publicly)
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alias@proton.me"
              className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 6 characters"
              className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--semantic-danger)]/40 bg-[var(--semantic-danger-tonal)] px-4 py-3 text-[13px] text-[var(--semantic-danger)]"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-[15px] font-semibold text-[var(--accent-on-primary)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
          >
            {mode === "signup" ? (
              <UserPlus className="h-5 w-5" />
            ) : (
              <LogIn className="h-5 w-5" />
            )}
            {submitting
              ? "Please wait..."
              : mode === "signup"
              ? "Join KalatPH (18+)"
              : "Sign In"}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-center text-[12px] text-[var(--text-muted)]">
            <Lock className="h-3.5 w-3.5" />
            Email stored privately in user_private — zero PII exposed in public feeds.
          </p>
        </form>
      </div>
    </div>
  );
}
