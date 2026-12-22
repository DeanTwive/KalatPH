"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Scale, Shield, ShieldAlert, Trash2 } from "lucide-react";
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
import { EmptyState, ErrorState } from "@/components/ui/EmptyErrorStates";

export default function ModQueuePage() {
  const { profile, loading } = useAuth();
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [takedowns, setTakedowns] = useState<TakedownSubmission[]>([]);
  const [auditLogs, setAuditLogs] = useState<ModAuditEntry[]>([]);
  const [fetching, setFetching] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isStaff = profile?.role === "moderator" || profile?.role === "admin";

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
        message="This workbench is restricted to accounts with role = 'moderator' or 'admin' in Firestore users/{uid}."
      />
    );
  }

  async function handleReportAction(report: ReportItem, quarantineTarget: boolean) {
    if (!profile || busyId) return;
    setBusyId(report.id);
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
        <h1 className="flex items-center gap-2 text-[20px] font-bold">
          <Shield className="h-5 w-5 text-[var(--accent-text)]" />
          Moderation &amp; Takedown Workbench ({reports.length} Reports &bull; {takedowns.length} Takedowns)
        </h1>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          Sorted by Severity 1 (Critical) &rarr; Severity 4. Every action commits atomically
          to <code className="font-mono-code">mod_audit_logs</code>.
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
          takedowns.map((td) => (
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
              </div>
              <p className="mb-1 break-all text-[14px] font-medium text-[var(--text-primary)]">
                Target: {td.targetUrl}
              </p>
              <p className="stealth-blur mb-3 rounded-lg bg-[var(--surface-elevated)] p-3 text-[13px] text-[var(--text-secondary)]">
                {td.notes}
              </p>
              <div className="flex flex-wrap gap-2">
                {td.status === "open" && (
                  <button
                    type="button"
                    disabled={busyId === td.caseCode}
                    onClick={() => handleTakedownAction(td.caseCode, "in_review")}
                    className="min-h-12 rounded-xl bg-[var(--surface-elevated)] px-4 text-[13px] font-semibold text-[var(--text-primary)] disabled:opacity-50"
                  >
                    Mark In Review
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === td.caseCode}
                  onClick={() => handleTakedownAction(td.caseCode, "purged")}
                  className="min-h-12 rounded-xl bg-[var(--semantic-danger)] px-4 text-[13px] font-semibold text-[var(--semantic-on-danger)] disabled:opacity-50"
                >
                  Mark Purged &amp; Resolved
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      {/* Member Reports Queue */}
      <section className="space-y-3">
        <h2 className="text-[16px] font-bold">Member Reports ({reports.length})</h2>
        {reports.length === 0 ? (
          <EmptyState
            title="Report Queue is clean!"
            description="No open member reports awaiting triage right now."
          />
        ) : (
          reports.map((report) => (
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
              </div>

              <p className="stealth-blur mb-2 text-[14px] font-medium text-[var(--text-primary)]">
                {report.targetPreview}
              </p>
              {report.notes && (
                <p className="stealth-blur mb-3 rounded-lg bg-[var(--surface-elevated)] p-3 text-[13px] text-[var(--text-secondary)]">
                  Reporter note: {report.notes}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyId === report.id}
                  onClick={() => handleReportAction(report, true)}
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--semantic-danger)] px-4 text-[13px] font-semibold text-[var(--semantic-on-danger)] disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                  Quarantine {report.targetType}
                </button>
                <button
                  type="button"
                  disabled={busyId === report.id}
                  onClick={() => handleReportAction(report, false)}
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--surface-elevated)] px-4 text-[13px] font-semibold text-[var(--text-primary)] disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  Dismiss Report
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      {/* Immutable Audit Log */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
        <h2 className="mb-3 text-[16px] font-bold">Immutable Audit Log (Latest 30)</h2>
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
