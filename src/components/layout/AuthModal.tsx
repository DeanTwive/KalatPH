"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Lock,
  LogIn,
  Mail,
  UserPlus,
  X,
} from "lucide-react";
import { useAuth } from "@/state/auth-context";
import {
  registerAliasAccount,
  sendPasswordReset,
  signInAliasAccount,
} from "@/infrastructure/firebase/auth.repo";

type AuthModalMode = "signup" | "login" | "reset";

export function AuthModal() {
  const { authModalOpen, authModalReason, closeAuthModal, refreshProfile } =
    useAuth();
  const [mode, setMode] = useState<AuthModalMode>("signup");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Reset transient state whenever modal closes
  useEffect(() => {
    if (!authModalOpen) {
      setErrorMsg(null);
      setResetSent(false);
      setShowPassword(false);
      setMode("signup");
    }
  }, [authModalOpen]);

  // Escape key closes modal cleanly
  useEffect(() => {
    if (!authModalOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) {
        closeAuthModal();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [authModalOpen, submitting, closeAuthModal]);

  if (!authModalOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      if (mode === "reset") {
        const res = await sendPasswordReset(email);
        if (!res.ok) {
          setErrorMsg(res.error.message);
          return;
        }
        setResetSent(true);
        return;
      }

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
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          closeAuthModal();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--surface-scrim)] p-4 backdrop-blur-sm"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-card)] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="auth-modal-title"
              className="text-[20px] font-bold text-[var(--text-primary)]"
            >
              {mode === "signup"
                ? "Create Alias Account"
                : mode === "login"
                ? "Sign In to KalatPH"
                : "Reset Your Password"}
            </h2>
            <p className="text-[13px] text-[var(--text-secondary)]">
              {mode === "reset"
                ? "Enter your private email to receive a reset link."
                : "Walang real name o Facebook — alias lang."}
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close modal"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Contextual reason banner when opened from an action like Upvote / Save / Post */}
        {authModalReason && mode !== "reset" && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-[var(--semantic-verified)]/40 bg-[var(--semantic-verified-tonal)] px-3 py-2.5 text-[13px] text-[var(--text-primary)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--semantic-verified)]" />
            <span>{authModalReason}</span>
          </div>
        )}

        {mode !== "reset" ? (
          <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-[var(--surface-elevated)] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setErrorMsg(null);
              }}
              className={`min-h-12 rounded-lg text-[14px] font-semibold transition-colors ${
                mode === "signup"
                  ? "bg-[var(--surface-card)] text-[var(--text-primary)] shadow"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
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
              className={`min-h-12 rounded-lg text-[14px] font-semibold transition-colors ${
                mode === "login"
                  ? "bg-[var(--surface-card)] text-[var(--text-primary)] shadow"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Sign In
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setResetSent(false);
              setErrorMsg(null);
            }}
            className="mb-4 inline-flex min-h-12 items-center gap-2 rounded-xl px-2 text-[13px] font-semibold text-[var(--semantic-verified)] hover:bg-[var(--surface-elevated)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Sign In
          </button>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div>
              <label
                htmlFor="auth-username"
                className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
              >
                Public Alias (3–24 chars)
              </label>
              <input
                id="auth-username"
                type="text"
                required
                minLength={3}
                maxLength={24}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. nightowl_mnl"
                className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-text)] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]"
            >
              Email (Private — never shown publicly)
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (resetSent) setResetSent(false);
              }}
              placeholder="alias@proton.me"
              className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-text)] focus:outline-none"
            />
          </div>

          {mode !== "reset" && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="auth-password"
                  className="text-[13px] font-medium text-[var(--text-secondary)]"
                >
                  Password
                </label>
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode("reset");
                      setErrorMsg(null);
                      setResetSent(false);
                    }}
                    className="rounded-lg px-2 py-1 text-[12px] font-semibold text-[var(--semantic-verified)] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>

              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete={
                    mode === "signup" ? "new-password" : "current-password"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 6 characters"
                  className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] pr-12 pl-4 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-text)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-0 right-0 flex min-h-12 min-w-12 items-center justify-center rounded-r-xl text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          {mode === "reset" && resetSent && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-[var(--semantic-success)]/40 bg-[var(--semantic-success-tonal)] px-4 py-3 text-[13px] text-[var(--semantic-success)]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                If an account exists for that email, a password reset link has
                been sent. Check your inbox and spam folder.
              </span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--semantic-danger)]/40 bg-[var(--semantic-danger-tonal)] px-4 py-3 text-[13px] text-[var(--semantic-danger-text)]"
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
            ) : mode === "login" ? (
              <LogIn className="h-5 w-5" />
            ) : (
              <Mail className="h-5 w-5" />
            )}
            {submitting
              ? "Please wait..."
              : mode === "signup"
              ? "Join KalatPH (18+)"
              : mode === "login"
              ? "Sign In"
              : resetSent
              ? "Send Reset Link Again"
              : "Send Reset Link"}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-center text-[12px] text-[var(--text-muted)]">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            Your email stays private and is never shown on your profile.
          </p>
        </form>
      </div>
    </div>
  );
}
