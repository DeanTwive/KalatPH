import {
  collection,
  doc,
  getDocs,
  updateDoc,
  runTransaction,
} from "firebase/firestore";
import { db } from "./client";
import { err, ok, type Result, type Thread, type WardBookmark } from "@/domain/types";

export async function listUserWards(uid: string): Promise<Result<WardBookmark[]>> {
  try {
    const snap = await getDocs(collection(db, "users", uid, "wards"));
    const items: WardBookmark[] = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          threadId: d.id,
          threadTitle: String(data.threadTitle ?? ""),
          spaceSlug: data.spaceSlug ?? "tambayan",
          flair: String(data.flair ?? "Usap"),
          notifyOnOpPost: Boolean(data.notifyOnOpPost),
          savedAt: Number(data.savedAt ?? Date.now()),
        };
      })
      .sort((a, b) => b.savedAt - a.savedAt);

    return ok(items);
  } catch (e) {
    return err("UNKNOWN", (e as Error)?.message ?? "Failed to load Wards.");
  }
}

/**
 * Atomic transaction toggle for 1-Tap Wards (prevents double-click counter drift
 * and avoids hitting ward update rules on concurrent creates).
 */
export async function toggleWardBookmark(
  uid: string,
  thread: Pick<Thread, "id" | "title" | "spaceSlug" | "flair">
): Promise<Result<{ saved: boolean }>> {
  try {
    const wardRef = doc(db, "users", uid, "wards", thread.id);
    const threadRef = doc(db, "threads", thread.id);

    const saved = await runTransaction(db, async (tx) => {
      const [wardSnap, threadSnap] = await Promise.all([
        tx.get(wardRef),
        tx.get(threadRef),
      ]);

      const currentCount = threadSnap.exists()
        ? Number(threadSnap.data().bookmarksCount ?? 0)
        : 0;

      if (wardSnap.exists()) {
        tx.delete(wardRef);
        if (threadSnap.exists()) {
          tx.update(threadRef, { bookmarksCount: Math.max(0, currentCount - 1) });
        }
        return false;
      } else {
        tx.set(wardRef, {
          threadId: thread.id,
          threadTitle: thread.title,
          spaceSlug: thread.spaceSlug,
          flair: thread.flair,
          notifyOnOpPost: true,
          savedAt: Date.now(),
        });
        if (threadSnap.exists()) {
          tx.update(threadRef, { bookmarksCount: currentCount + 1 });
        }
        return true;
      }
    });

    return ok({ saved });
  } catch (e) {
    return err("UNKNOWN", (e as Error)?.message ?? "Could not update Ward.");
  }
}

export async function toggleWardOpNotify(
  uid: string,
  threadId: string,
  notifyOnOpPost: boolean
): Promise<Result<void>> {
  try {
    await updateDoc(doc(db, "users", uid, "wards", threadId), {
      notifyOnOpPost,
    });
    return ok(undefined);
  } catch (e) {
    return err("UNKNOWN", (e as Error)?.message ?? "Could not update OP alert.");
  }
}
