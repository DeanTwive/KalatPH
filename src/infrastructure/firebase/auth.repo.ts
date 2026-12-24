import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  updateProfile,
} from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "./client";
import { err, ok, type Result, type UserProfile } from "@/domain/types";

function todayDateKey(): string {
  // Use Asia/Manila (PHT) so daily active streak rolls over at midnight PH time
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function fetchOrSyncUserProfile(uid: string): Promise<UserProfile | null> {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;

  const d = snap.data();
  const today = todayDateKey();
  let activeDaysCount = Number(d.activeDaysCount ?? 1);

  // Track distinct active days for the transparent 3-Gate Established checklist
  if (d.lastActiveDate !== today) {
    activeDaysCount += 1;
    updateDoc(ref, { activeDaysCount, lastActiveDate: today }).catch(() => undefined);
  }

  return {
    uid,
    username: String(d.username ?? "member"),
    displayName: String(d.displayName ?? d.username ?? "Member"),
    trustTier: d.trustTier === 1 ? 1 : 0,
    role: d.role === "admin" || d.role === "moderator" ? d.role : "user",
    isVerifiedCreator: Boolean(d.isVerifiedCreator),
    activeDaysCount,
    netUpvotesCount: Number(d.netUpvotesCount ?? 0),
    meaningfulPostsCount: Number(d.meaningfulPostsCount ?? 0),
    stealthDefault: Boolean(d.stealthDefault),
    lastActiveDate: today,
    createdAt: Number(d.createdAt ?? Date.now()),
  };
}

export async function registerAliasAccount(opts: {
  username: string;
  email: string;
  password: string;
}): Promise<Result<UserProfile>> {
  try {
    const cleanHandle = opts.username.trim().replace(/^@/, "");
    if (!/^[a-zA-Z0-9_]{3,24}$/.test(cleanHandle)) {
      return err(
        "VALIDATION_ERROR",
        "Alias must be 3–24 characters using letters, numbers, or underscores only."
      );
    }

    const cred = await createUserWithEmailAndPassword(
      auth,
      opts.email.trim(),
      opts.password
    );
    await updateProfile(cred.user, { displayName: cleanHandle });

    const now = Date.now();
    const today = todayDateKey();

    // Public-safe profile (ZERO PII/email stored in users/{uid}!)
    const profile: UserProfile = {
      uid: cred.user.uid,
      username: cleanHandle,
      displayName: cleanHandle,
      trustTier: 0,
      role: "user",
      isVerifiedCreator: false,
      activeDaysCount: 1,
      netUpvotesCount: 0,
      meaningfulPostsCount: 0,
      stealthDefault: false,
      lastActiveDate: today,
      createdAt: now,
    };

    await Promise.all([
      setDoc(doc(db, "users", cred.user.uid), profile),
      setDoc(doc(db, "user_private", cred.user.uid), {
        email: opts.email.trim().toLowerCase(),
        ageConfirmedAt: now,
        createdAt: now,
      }),
    ]);

    return ok(profile);
  } catch (e) {
    const code = (e as { code?: string })?.code ?? "";
    if (code === "auth/email-already-in-use") {
      return err("VALIDATION_ERROR", "That email is already registered. Try signing in.");
    }
    if (code === "auth/weak-password") {
      return err("VALIDATION_ERROR", "Password must be at least 6 characters.");
    }
    if (code === "auth/operation-not-allowed") {
      return err(
        "PERMISSION_DENIED",
        "Enable Email/Password sign-in in Firebase Console → Authentication → Sign-in method."
      );
    }
    return err("UNKNOWN", (e as Error)?.message ?? "Sign-up failed.");
  }
}

export async function signInAliasAccount(opts: {
  email: string;
  password: string;
}): Promise<Result<UserProfile | null>> {
  try {
    const cred = await signInWithEmailAndPassword(
      auth,
      opts.email.trim(),
      opts.password
    );
    const profile = await fetchOrSyncUserProfile(cred.user.uid);
    return ok(profile);
  } catch (e) {
    const code = (e as { code?: string })?.code ?? "";
    if (
      code === "auth/invalid-credential" ||
      code === "auth/wrong-password" ||
      code === "auth/user-not-found"
    ) {
      return err("UNAUTHORIZED", "Invalid email or password.");
    }
    return err("UNKNOWN", (e as Error)?.message ?? "Sign-in failed.");
  }
}

export async function sendPasswordReset(email: string): Promise<Result<void>> {
  const cleaned = email.trim();
  if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
    return err("VALIDATION_ERROR", "Please enter a valid email address.");
  }

  try {
    await sendPasswordResetEmail(auth, cleaned);
    return ok(undefined);
  } catch (e) {
    const code = (e as { code?: string })?.code ?? "";
    if (process.env.NODE_ENV !== "production") {
      console.warn("[auth.repo] sendPasswordReset error:", code || "unknown", e);
    }
    if (code === "auth/invalid-email") {
      return err("VALIDATION_ERROR", "Please enter a valid email address.");
    }
    if (code === "auth/user-not-found") {
      // Return success to prevent account enumeration
      return ok(undefined);
    }
    if (code === "auth/too-many-requests") {
      return err(
        "RATE_LIMITED",
        "Too many reset attempts. Please wait a few minutes and try again."
      );
    }
    if (code === "auth/network-request-failed") {
      return err(
        "NETWORK_ERROR",
        "Unable to connect right now. Check your internet connection and try again."
      );
    }
    return err(
      "UNKNOWN",
      "Unable to send password reset email right now. Please try again in a moment."
    );
  }
}

export async function signOutAccount(): Promise<void> {
  await fbSignOut(auth);
}

export async function updateUserStealthDefault(
  uid: string,
  stealthDefault: boolean
): Promise<void> {
  await updateDoc(doc(db, "users", uid), { stealthDefault }).catch(() => undefined);
}
