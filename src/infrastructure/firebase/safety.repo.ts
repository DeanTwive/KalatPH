import {
  collection,
  doc,
  addDoc,
  setDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  writeBatch,
  query,
  where,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "./client";
import {
  err,
  ok,
  type ModAuditEntry,
  type ReportCategory,
  type ReportItem,
  type Result,
  type TakedownSubmission,
  type UserProfile,
} from "@/domain/types";

function generateSecureCaseCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  }
  const suffix = Array.from(bytes)
    .map((b) => alphabet[b % alphabet.length])
    .join("");
  return `TD-${suffix}`;
}

export async function submitReport(opts: {
  reporterId: string;
  targetType: "thread" | "comment" | "user";
  targetId: string;
  targetPreview: string;
  category: ReportCategory;
  severity: 1 | 2 | 3 | 4;
  notes: string;
}): Promise<Result<string>> {
  try {
    const ref = await addDoc(collection(db, "reports"), {
      ...opts,
      notes: opts.notes.trim().slice(0, 1000),
      targetPreview: opts.targetPreview.slice(0, 140),
      status: "open",
      createdAt: Date.now(),
    });
    return ok(ref.id);
  } catch (e) {
    return err("UNKNOWN", (e as Error)?.message ?? "Could not submit report.");
  }
}

export async function submitPublicTakedown(opts: {
  claimType: TakedownSubmission["claimType"];
  targetUrl: string;
  claimantContact: string;
  notes: string;
}): Promise<Result<TakedownSubmission>> {
  try {
    const targetUrl = opts.targetUrl.trim().slice(0, 500);
    if (targetUrl.length < 3) {
      return err("VALIDATION_ERROR", "Please provide a valid thread URL or ID.");
    }
    const caseCode = generateSecureCaseCode();
    const payload: TakedownSubmission = {
      caseCode,
      claimType: opts.claimType,
      targetUrl,
      claimantContact: opts.claimantContact.trim().slice(0, 180),
      notes: opts.notes.trim().slice(0, 2000),
      status: "open",
      createdAt: Date.now(),
    };
    await setDoc(doc(db, "takedown_requests", caseCode), payload);
    return ok(payload);
  } catch (e) {
    return err("UNKNOWN", (e as Error)?.message ?? "Could not submit takedown request.");
  }
}

export async function listOpenReports(): Promise<Result<ReportItem[]>> {
  try {
    const q = query(
      collection(db, "reports"),
      where("status", "==", "open"),
      limit(50)
    );
    const snap = await getDocs(q);
    const items: ReportItem[] = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          reporterId: String(data.reporterId ?? ""),
          targetType: (data.targetType as ReportItem["targetType"]) ?? "thread",
          targetId: String(data.targetId ?? ""),
          targetPreview: String(data.targetPreview ?? ""),
          category: (data.category as ReportCategory) ?? "spam",
          severity: (Number(data.severity) as 1 | 2 | 3 | 4) || 3,
          notes: String(data.notes ?? ""),
          status: (data.status as ReportItem["status"]) ?? "open",
          createdAt: Number(data.createdAt ?? Date.now()),
        };
      })
      .sort((a, b) => a.severity - b.severity || a.createdAt - b.createdAt);

    return ok(items);
  } catch (e) {
    return err("PERMISSION_DENIED", (e as Error)?.message ?? "Moderator permission required.");
  }
}

export async function listOpenTakedowns(): Promise<Result<TakedownSubmission[]>> {
  try {
    const q = query(
      collection(db, "takedown_requests"),
      where("status", "in", ["open", "in_review"]),
      limit(50)
    );
    const snap = await getDocs(q);
    const items: TakedownSubmission[] = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          caseCode: String(data.caseCode ?? d.id),
          claimType: (data.claimType as TakedownSubmission["claimType"]) ?? "ncii",
          targetUrl: String(data.targetUrl ?? ""),
          claimantContact: String(data.claimantContact ?? ""),
          notes: String(data.notes ?? ""),
          status: (data.status as TakedownSubmission["status"]) ?? "open",
          createdAt: Number(data.createdAt ?? Date.now()),
        };
      })
      .sort((a, b) => a.createdAt - b.createdAt);

    return ok(items);
  } catch (e) {
    return err("PERMISSION_DENIED", (e as Error)?.message ?? "Could not load takedowns.");
  }
}

export async function updateTakedownStatus(opts: {
  caseCode: string;
  nextStatus: "in_review" | "purged";
  actor: UserProfile;
}): Promise<Result<void>> {
  try {
    const now = Date.now();
    const batch = writeBatch(db);
    batch.update(doc(db, "takedown_requests", opts.caseCode), {
      status: opts.nextStatus,
    });
    const auditRef = doc(collection(db, "mod_audit_logs"));
    batch.set(auditRef, {
      actorId: opts.actor.uid,
      actorHandle: opts.actor.username,
      action: `takedown_${opts.nextStatus}`,
      targetType: "report",
      targetId: opts.caseCode,
      reasonCode: `takedown_${opts.nextStatus}`,
      createdAt: now,
    });
    await batch.commit();
    return ok(undefined);
  } catch (e) {
    return err("UNKNOWN", (e as Error)?.message ?? "Failed to update takedown status.");
  }
}

export async function resolveReportWithAudit(opts: {
  report: ReportItem;
  resolution: "actioned" | "dismissed";
  quarantineTarget: boolean;
  actor: UserProfile;
  reasonCode: string;
}): Promise<Result<void>> {
  try {
    const now = Date.now();
    const batch = writeBatch(db);

    batch.update(doc(db, "reports", opts.report.id), {
      status: opts.resolution,
      resolvedAt: now,
      resolvedById: opts.actor.uid,
    });

    const auditRef = doc(collection(db, "mod_audit_logs"));
    batch.set(auditRef, {
      actorId: opts.actor.uid,
      actorHandle: opts.actor.username,
      action: opts.quarantineTarget ? "quarantine_and_resolve" : `report_${opts.resolution}`,
      targetType: opts.report.targetType,
      targetId: opts.report.targetId,
      reasonCode: opts.reasonCode,
      createdAt: now,
    });

    if (opts.quarantineTarget && opts.report.targetType === "thread") {
      batch.update(doc(db, "threads", opts.report.targetId), {
        status: "quarantined",
        updatedAt: now,
      });
    } else if (opts.quarantineTarget && opts.report.targetType === "comment") {
      batch.update(doc(db, "comments", opts.report.targetId), {
        status: "quarantined",
      });
    }

    await batch.commit();
    return ok(undefined);
  } catch (e) {
    return err("UNKNOWN", (e as Error)?.message ?? "Failed to resolve report.");
  }
}

export async function listModAuditLogs(): Promise<Result<ModAuditEntry[]>> {
  try {
    const q = query(
      collection(db, "mod_audit_logs"),
      orderBy("createdAt", "desc"),
      limit(30)
    );
    const snap = await getDocs(q);
    return ok(
      snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          actorId: String(data.actorId ?? ""),
          actorHandle: String(data.actorHandle ?? "mod"),
          action: String(data.action ?? ""),
          targetType: (data.targetType as ModAuditEntry["targetType"]) ?? "thread",
          targetId: String(data.targetId ?? ""),
          reasonCode: String(data.reasonCode ?? ""),
          createdAt: Number(data.createdAt ?? Date.now()),
        };
      })
    );
  } catch (e) {
    return err("PERMISSION_DENIED", (e as Error)?.message ?? "Could not load audit logs.");
  }
}

export async function listBlockedUserIds(uid: string): Promise<Set<string>> {
  try {
    const snap = await getDocs(collection(db, "users", uid, "blocks"));
    return new Set(snap.docs.map((d) => d.id));
  } catch {
    return new Set();
  }
}

export async function blockUser(uid: string, blockedUid: string): Promise<Result<void>> {
  try {
    await setDoc(doc(db, "users", uid, "blocks", blockedUid), {
      blockedUid,
      createdAt: Date.now(),
    });
    return ok(undefined);
  } catch (e) {
    return err("UNKNOWN", (e as Error)?.message ?? "Failed to block user.");
  }
}

export async function unblockUser(uid: string, blockedUid: string): Promise<Result<void>> {
  try {
    await deleteDoc(doc(db, "users", uid, "blocks", blockedUid));
    return ok(undefined);
  } catch (e) {
    return err("UNKNOWN", (e as Error)?.message ?? "Failed to unblock user.");
  }
}
