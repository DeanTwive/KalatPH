"use client";

import React from "react";
import { AlertTriangle, Inbox, RefreshCw, WifiOff } from "lucide-react";

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-6 py-12 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-elevated)] text-[var(--text-secondary)]">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="mb-2 text-[16px] font-semibold text-[var(--text-primary)]">
        {title}
      </h3>
      <p className="mb-6 max-w-md text-[14px] leading-[21px] text-[var(--text-secondary)]">
        {description}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="min-h-12 rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-[14px] font-semibold text-[var(--accent-on-primary)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)]"
          >
            {actionLabel}
          </button>
        )}
        {secondaryLabel && onSecondary && (
          <button
            type="button"
            onClick={onSecondary}
            className="min-h-12 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-5 py-3 text-[14px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--surface-hover)]"
          >
            {secondaryLabel}
          </button>
        )}
      </div>
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border border-[var(--semantic-danger)]/40 bg-[var(--semantic-danger-tonal)] px-6 py-10 text-center"
    >
      <AlertTriangle className="mb-3 h-7 w-7 text-[var(--semantic-danger)]" />
      <h3 className="mb-1 text-[16px] font-semibold text-[var(--text-primary)]">
        {title}
      </h3>
      <p className="mb-5 max-w-lg text-[14px] text-[var(--text-secondary)]">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--surface-elevated)] px-5 py-3 text-[14px] font-semibold text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--surface-hover)]"
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
      )}
    </div>
  );
}

export function OfflineBanner({ isOffline }: { isOffline: boolean }) {
  if (!isOffline) return null;
  return (
    <div
      role="status"
      className="mb-4 flex items-center gap-2 rounded-xl border border-[var(--semantic-warning)]/40 bg-[var(--semantic-warning-tonal)] px-4 py-3 text-[13px] font-medium text-[var(--semantic-warning)]"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>You appear to be offline — showing cached threads & local drafts.</span>
    </div>
  );
}
