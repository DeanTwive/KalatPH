"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, getClientAnalytics } from "@/infrastructure/firebase/client";
import {
  fetchOrSyncUserProfile,
  signOutAccount,
} from "@/infrastructure/firebase/auth.repo";
import { listUserWards } from "@/infrastructure/firebase/bookmarks.repo";
import {
  blockUser,
  listBlockedUserIds,
  unblockUser,
} from "@/infrastructure/firebase/safety.repo";
import { useStealth } from "@/state/stealth-context";
import type { UserProfile, WardBookmark } from "@/domain/types";

interface AuthContextValue {
  profile: UserProfile | null;
  loading: boolean;
  wards: WardBookmark[];
  wardIds: Set<string>;
  blockedUserIds: Set<string>;
  authModalOpen: boolean;
  authModalReason: string | null;
  openAuthModal: (reason?: string) => void;
  closeAuthModal: () => void;
  blockUserById: (blockedUid: string) => Promise<boolean>;
  unblockUserById: (blockedUid: string) => Promise<boolean>;
  refreshProfile: () => Promise<void>;
  refreshWards: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const STEALTH_SESSION_OVERRIDE_KEY = "kalat_stealth_override";

function hasExplicitStealthOverrideInSession(): boolean {
  try {
    return window.sessionStorage.getItem(STEALTH_SESSION_OVERRIDE_KEY) === "1";
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setStealth, hasSessionOverride } = useStealth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [wards, setWards] = useState<WardBookmark[]>([]);
  const [blockedUserIds, setBlockedUserIds] = useState<Set<string>>(new Set());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalReason, setAuthModalReason] = useState<string | null>(null);

  const blockedIdsRef = useRef<Set<string>>(blockedUserIds);
  blockedIdsRef.current = blockedUserIds;

  const stealthAutoAppliedUidRef = useRef<string | null>(null);

  const loadUserExtras = useCallback(async (uid: string) => {
    const [wardsRes, blocked] = await Promise.all([
      listUserWards(uid),
      listBlockedUserIds(uid),
    ]);
    if (wardsRes.ok) setWards(wardsRes.data);
    setBlockedUserIds(blocked);
  }, []);

  useEffect(() => {
    // Only initialize Analytics when NOT in Stealth Mode (privacy-first)
    try {
      if (window.localStorage.getItem("kalat_stealth") !== "1") {
        getClientAnalytics().catch(() => undefined);
      }
    } catch {
      // ignore storage errors
    }

    let requestSeq = 0;

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      const seq = ++requestSeq;
      if (!fbUser) {
        setProfile(null);
        setWards([]);
        setBlockedUserIds(new Set());
        setLoading(false);
        return;
      }

      try {
        const synced = await fetchOrSyncUserProfile(fbUser.uid);
        if (seq !== requestSeq) return;
        setProfile(synced);
        await loadUserExtras(fbUser.uid);
      } catch {
        if (seq !== requestSeq) return;
      } finally {
        if (seq === requestSeq) setLoading(false);
      }
    });

    return () => {
      requestSeq += 1;
      unsubscribe();
    };
  }, [loadUserExtras]);

  // Apply saved stealthDefault automatically once per signed-in session unless overridden
  useEffect(() => {
    if (!profile) {
      stealthAutoAppliedUidRef.current = null;
      return;
    }
    if (stealthAutoAppliedUidRef.current === profile.uid) return;
    stealthAutoAppliedUidRef.current = profile.uid;

    if (
      profile.stealthDefault &&
      !hasSessionOverride &&
      !hasExplicitStealthOverrideInSession()
    ) {
      setStealth(true, { markSessionOverride: false });
    }
  }, [profile, hasSessionOverride, setStealth]);

  const openAuthModal = useCallback((reason?: string) => {
    const cleaned =
      typeof reason === "string" && reason.trim().length > 0
        ? reason.trim()
        : null;
    setAuthModalReason(cleaned);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthModalReason(null);
  }, []);

  const blockUserById = useCallback(async (blockedUid: string): Promise<boolean> => {
    const uid = auth.currentUser?.uid;
    if (!uid || !blockedUid || blockedUid === uid) return false;

    const wasAlreadyBlocked = blockedIdsRef.current.has(blockedUid);
    if (!wasAlreadyBlocked) {
      setBlockedUserIds((prev) => {
        const next = new Set(prev);
        next.add(blockedUid);
        return next;
      });
    }

    const res = await blockUser(uid, blockedUid);
    if (!res.ok) {
      if (!wasAlreadyBlocked && auth.currentUser?.uid === uid) {
        setBlockedUserIds((prev) => {
          if (!prev.has(blockedUid)) return prev;
          const next = new Set(prev);
          next.delete(blockedUid);
          return next;
        });
      }
      return false;
    }
    return true;
  }, []);

  const unblockUserById = useCallback(async (blockedUid: string): Promise<boolean> => {
    const uid = auth.currentUser?.uid;
    if (!uid || !blockedUid) return false;

    const wasBlocked = blockedIdsRef.current.has(blockedUid);
    if (wasBlocked) {
      setBlockedUserIds((prev) => {
        const next = new Set(prev);
        next.delete(blockedUid);
        return next;
      });
    }

    const res = await unblockUser(uid, blockedUid);
    if (!res.ok) {
      if (wasBlocked && auth.currentUser?.uid === uid) {
        setBlockedUserIds((prev) => {
          if (prev.has(blockedUid)) return prev;
          const next = new Set(prev);
          next.add(blockedUid);
          return next;
        });
      }
      return false;
    }
    return true;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    const synced = await fetchOrSyncUserProfile(auth.currentUser.uid);
    setProfile(synced);
  }, []);

  const refreshWards = useCallback(async () => {
    if (!auth.currentUser) return;
    const res = await listUserWards(auth.currentUser.uid);
    if (res.ok) setWards(res.data);
  }, []);

  const signOut = useCallback(async () => {
    await signOutAccount();
    setProfile(null);
    setWards([]);
    setBlockedUserIds(new Set());
  }, []);

  const wardIds = useMemo(() => new Set(wards.map((w) => w.threadId)), [wards]);

  const value = useMemo(
    () => ({
      profile,
      loading,
      wards,
      wardIds,
      blockedUserIds,
      authModalOpen,
      authModalReason,
      openAuthModal,
      closeAuthModal,
      blockUserById,
      unblockUserById,
      refreshProfile,
      refreshWards,
      signOut,
    }),
    [
      profile,
      loading,
      wards,
      wardIds,
      blockedUserIds,
      authModalOpen,
      authModalReason,
      openAuthModal,
      closeAuthModal,
      blockUserById,
      unblockUserById,
      refreshProfile,
      refreshWards,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
