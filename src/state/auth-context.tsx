"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, getClientAnalytics } from "@/infrastructure/firebase/client";
import {
  fetchOrSyncUserProfile,
  signOutAccount,
} from "@/infrastructure/firebase/auth.repo";
import { listUserWards } from "@/infrastructure/firebase/bookmarks.repo";
import { listBlockedUserIds } from "@/infrastructure/firebase/safety.repo";
import type { UserProfile, WardBookmark } from "@/domain/types";

interface AuthContextValue {
  profile: UserProfile | null;
  loading: boolean;
  wards: WardBookmark[];
  wardIds: Set<string>;
  blockedUserIds: Set<string>;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  refreshProfile: () => Promise<void>;
  refreshWards: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [wards, setWards] = useState<WardBookmark[]>([]);
  const [blockedUserIds, setBlockedUserIds] = useState<Set<string>>(new Set());
  const [authModalOpen, setAuthModalOpen] = useState(false);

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
      openAuthModal: () => setAuthModalOpen(true),
      closeAuthModal: () => setAuthModalOpen(false),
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
