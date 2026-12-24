"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Scale,
  Shield,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { formatRelativeTime } from "@/domain/sanitize";
import type { ModAuditEntry, ReportItem, TakedownSubmission } from "@/domain/types";
import {
  listModAuditLogs,
  listOpenReports,
  listOpenTakedowns,
  resolveReportWithAudit,
  updateTakedownStatus,
} from "@/infrastructure/firebase/safety.repo";
import { useAuth } from "@/state/auth-context";
import { useStealth } from "@/state/stealth-context";
import { EmptyState, ErrorState } from "@/components/ui/EmptyErrorStates";

function getSafeTargetLink(raw: string): { href: string; external: boolean } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return { href: trimmed, external: false };
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return { href: parsed.toString(), external: true };
      }
    } catch {
      return null;
    }
  }
  return null;
}

export default function ModQueuePage() {
  const { profile, loading } = useAuth();
  const { isStealth } = useStealth();
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [takedowns, setTakedowns] = useState<TakedownSubmission[]>([]);
  const [auditLogs, setAuditLogs] = useState<ModAuditEntry[]>([]);
  const [fetching, setFetching] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [peekingIds, setPeekingIds] = useState<Set<string>>(new Set());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isStaff = profile?.role === "moderator" || profile?.role === "admin";

  const togglePeek = useCallback((key: string) => {
    setPeekingIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const loadQueue = useCallback(async () => {
    if (!isStaff) {
      setFetching(false);
      return;
    }
    setFetching(true);
    setErrorMsg(null);
    const [rRes, tRes, aRes] = await Promise.all([
      listOpenReports(),
      listOpenTakedowns(),
      listModAuditLogs(),
    ]);
    if (!rRes.ok) setErrorMsg(rRes.error.message);
    else setReports(rRes.data);

    if (tRes.ok) setTakedowns(tRes.data);
    if (aRes.ok) setAuditLogs(aRes.data);
    setFetching(false);
  }, [isStaff]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  if (loading || fetching) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading moderation queue"
        className="skeleton-pulse h-48 rounded-2xl"
      />
    );
  }

  if (!isStaff || !profile) {
    return (
      <ErrorState
        title="Moderator Access Required"
        message="This area is restricted to authorized KalatPH moderators and Trust & Safety staff."
      />
    );
  }

  async function handleReportAction(report: ReportItem, quarantineTarget: boolean) {
    if (!profile || busyId) return;
    setBusyId(report.id);
    setConfirmKey(null);
    setErrorMsg(null);
    const res = await resolveReportWithAudit({
      report,
      resolution: quarantineTarget ? "actioned" : "dismissed",
      quarantineTarget,
      actor: profile,
      reasonCode: quarantineTarget ? `quarantine_${report.category}` : "dismissed_ok",
    });
    setBusyId(null);
    if (!res.ok) {
      setErrorMsg(res.error.message);
      return;
    }
    await loadQueue();
  }

  async function handleTakedownAction(
    caseCode: string,
    nextStatus: "in_review" | "purged"
  ) {
    if (!profile || busyId) return;
    setBusyId(caseCode);
    setConfirmKey(null);
    setErrorMsg(null);
    const res = await updateTakedownStatus({ caseCode, nextStatus, actor: profile });
    setBusyId(null);
    if (!res.ok) {
      setErrorMsg(res.error.message);
      return;
    }
    await loadQueue();
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
        <h1 className="flex items-center gap-2 text-[20px] font-bold text-[var(--text-primary)]">
          <Shield className="h-5 w-5 text-[var(--accent-text)]" />
          Moderation &amp; Takedown Workbench ({reports.length} Reports &bull; {takedowns.length}{" "}
          Takedowns)
        </h1>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          Sorted by Severity 1 (Critical) &rarr; Severity 4. Every action commits atomically to the
          immutable moderation audit log.
        </p>
      </section>

      {errorMsg && <ErrorState message={errorMsg} onRetry={loadQueue} />}

      {/* Priority Public /takedown Requests (RA 9995 / RA 11930 / DMCA) */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-[16px] font-bold text-[var(--semantic-danger-text)]">
          <Scale className="h-4 w-4" />
          Public Takedown Requests ({takedowns.length})
        </h2>
        {takedowns.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-[13px] text-[var(--text-secondary)]">
            No open public takedown requests.
          </div>
        ) : (
          takedowns.map((td) => {
            const peekKey = `td:${td.caseCode}`;
            const isPeeking = peekingIds.has(peekKey);
            const purgeConfirmId = `purge:${td.caseCode}`;
            const isConfirmingPurge = confirmKey === purgeConfirmId;
            const safeLink = getSafeTargetLink(td.targetUrl);

            return (
              <div
                key={td.caseCode}
                className="rounded-xl border border-[var(--semantic-danger)]/40 bg-[var(--surface-card)] p-4"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="font-mono-code rounded bg-[var(--semantic-danger-tonal)] px-2 py-1 font-bold text-[var(--semantic-danger-text)] uppercase">
                    {td.caseCode} &bull; {td.claimType}
                  </span>
                  <span className="rounded bg-[var(--surface-elevated)] px-2 py-1 text-[var(--text-secondary)]">
                    Status: {td.status}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {formatRelativeTime(td.createdAt)}
                  </span>
                  {isStealth && (
                    <button
                      type="button"
                      onClick={() => togglePeek(peekKey)}
                      className="ml-auto inline-flex min-h-12 items-center gap-1.5 rounded-xl border border-[var(--semantic-verified)]/40 bg-[var(--semantic-verified-tonal)] px-3 text-[12px] font-semibold text-[var(--semantic-verified)]"
                    >
                      {isPeeking ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          Re-blur
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          Tap to Peek
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="mb-2 flex flex-wrap items-center gap-2 text-[14px] font-medium text-[var(--text-primary)]">
                  <span className="break-all">Target: {td.targetUrl}</span>
                  {safeLink &&
                    (safeLink.external ? (
                      <a
                        href={safeLink.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-12 items-center gap-1 rounded-xl bg-[var(--surface-elevated)] px-3 text-[12px] font-semibold text-[var(--semantic-verified)] hover:bg-[var(--surface-hover)]"
                      >
                        Inspect URL
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <Link
                        href={safeLink.href}
                        className="inline-flex min-h-12 items-center gap-1 rounded-xl bg-[var(--surface-elevated)] px-3 text-[12px] font-semibold text-[var(--semantic-verified)] hover:bg-[var(--surface-hover)]"
                      >
                        Inspect Target
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    ))}
                </div>

                <p
                  className="stealth-blur mb-3 rounded-lg bg-[var(--surface-elevated)] p-3 text-[13px] text-[var(--text-secondary)]"
                  data-peek={isPeeking ? "true" : "false"}
                >
                  {td.notes}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  {td.status === "open" && (
                    <button
                      type="button"
                      disabled={busyId === td.caseCode}
                      onClick={() => handleTakedownAction(td.caseCode, "in_review")}
                      className="min-h-12 rounded-xl bg-[var(--surface-elevated)] px-4 text-[13px] font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
                    >
                      Mark In Review
                    </button>
                  )}

                  {isConfirmingPurge ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === td.caseCode}
                        onClick={() => handleTakedownAction(td.caseCode, "purged")}
                        className="min-h-12 rounded-xl bg-[var(--semantic-danger)] px-4 text-[13px] font-semibold text-[var(--semantic-on-danger)] disabled:opacity-50"
                      >
                        {busyId === td.caseCode ? "Purging..." : "Confirm Purge?"}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === td.caseCode}
                        onClick={() => setConfirmKey(null)}
                        className="min-h-12 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-4 text-[13px] font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === td.caseCode}
                      onClick={() => setConfirmKey(purgeConfirmId)}
                      className="min-h-12 rounded-xl bg-[var(--semantic-danger)] px-4 text-[13px] font-semibold text-[var(--semantic-on-danger)] disabled:opacity-50"
                    >
                      Mark Purged &amp; Resolved
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Member Reports Queue */}
      <section className="space-y-3">
        <h2 className="text-[16px] font-bold text-[var(--text-primary)]">
          Member Reports ({reports.length})
        </h2>
        {reports.length === 0 ? (
          <EmptyState
            title="Report Queue is clean!"
            description="No open member reports awaiting triage right now."
          />
        ) : (
          reports.map((report) => {
            const peekKey = `rep:${report.id}`;
            const isPeeking = peekingIds.has(peekKey);
            const quarantineConfirmId = `quarantine:${report.id}`;
            const isConfirmingQuarantine = confirmKey === quarantineConfirmId;

            return (
              <div
                key={report.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2 text-[12px]">
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-bold uppercase ${
                      report.severity === 1
                        ? "bg-[var(--semantic-danger-tonal)] text-[var(--semantic-danger-text)]"
                        : "bg-[var(--semantic-warning-tonal)] text-[var(--semantic-warning)]"
                    }`}
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Sev {report.severity} &bull; {report.category}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {report.targetType} &bull; {formatRelativeTime(report.createdAt)}
                  </span>

                  <div className="ml-auto flex flex-wrap items-center gap-2">
                    {report.targetType === "thread" && (
                      <Link
                        href={`/t/${report.targetId}`}
                        className="inline-flex min-h-12 items-center gap-1 rounded-xl bg-[var(--surface-elevated)] px-3 text-[12px] font-semibold text-[var(--semantic-verified)] hover:bg-[var(--surface-hover)]"
                      >
                        Inspect Thread
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    )}
                    {isStealth && (
                      <button
                        type="button"
                        onClick={() => togglePeek(peekKey)}
                        className="inline-flex min-h-12 items-center gap-1.5 rounded-xl border border-[var(--semantic-verified)]/40 bg-[var(--semantic-verified-tonal)] px-3 text-[12px] font-semibold text-[var(--semantic-verified)]"
                      >
                        {isPeeking ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            Re-blur
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            Tap to Peek
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                <p
                  className="stealth-blur mb-2 text-[14px] font-medium text-[var(--text-primary)]"
                  data-peek={isPeeking ? "true" : "false"}
                >
                  {report.targetPreview}
                </p>
                {report.notes && (
                  <p
                    className="stealth-blur mb-3 rounded-lg bg-[var(--surface-elevated)] p-3 text-[13px] text-[var(--text-secondary)]"
                    data-peek={isPeeking ? "true" : "false"}
                  >
                    Reporter note: {report.notes}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {isConfirmingQuarantine ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === report.id}
                        onClick={() => handleReportAction(report, true)}
                        className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--semantic-danger)] px-4 text-[13px] font-semibold text-[var(--semantic-on-danger)] disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                        {busyId === report.id ? "Quarantining..." : "Confirm Quarantine?"}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === report.id}
                        onClick={() => setConfirmKey(null)}
                        className="inline-flex min-h-12 items-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-4 text-[13px] font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === report.id}
                      onClick={() => setConfirmKey(quarantineConfirmId)}
                      className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--semantic-danger)] px-4 text-[13px] font-semibold text-[var(--semantic-on-danger)] disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      Quarantine {report.targetType}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busyId === report.id}
                    onClick={() => handleReportAction(report, false)}
                    className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--surface-elevated)] px-4 text-[13px] font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                    Dismiss Report
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Immutable Audit Log */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
        <h2 className="mb-3 text-[16px] font-bold text-[var(--text-primary)]">
          Immutable Audit Log (Latest 30)
        </h2>
        {auditLogs.length === 0 ? (
          <p className="text-[13px] text-[var(--text-muted)]">No moderation actions recorded yet.</p>
        ) : (
          <div className="space-y-2 text-[13px]">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-elevated)] px-3 py-2"
              >
                <span>
                  <strong className="text-[var(--text-primary)]">@{log.actorHandle}</strong>{" "}
                  <span className="font-mono-code text-[var(--semantic-verified)]">
                    {log.action}
                  </span>{" "}
                  on {log.targetType} ({log.reasonCode})
                </span>
                <span className="text-[12px] text-[var(--text-muted)]">
                  {formatRelativeTime(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
