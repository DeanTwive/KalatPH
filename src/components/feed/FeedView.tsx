"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Clock, Flame, Lock, Plus, Search, Sparkles } from "lucide-react";
import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { SPACES, SPACE_MAP } from "@/domain/constants";
import type { FeedSort, SpaceSlug, Thread } from "@/domain/types";
import {
  getUserThreadVotes,
  listThreads,
  seedStarterThreads,
  toggleThreadUpvote,
} from "@/infrastructure/firebase/threads.repo";
import { toggleWardBookmark } from "@/infrastructure/firebase/bookmarks.repo";
import { useAuth } from "@/state/auth-context";
import { HeroBanner } from "./HeroBanner";
import { ThreadCard } from "./ThreadCard";
import { ComposeModal } from "./ComposeModal";
import { ReportModal } from "@/components/safety/ReportModal";
import { FeedSkeleton } from "@/components/ui/Skeletons";
import { EmptyState, ErrorState, OfflineBanner } from "@/components/ui/EmptyErrorStates";

function dedupeThreads(list: Thread[]): Thread[] {
  const seen = new Set<string>();
  const out: Thread[] = [];
  for (const item of list) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}

export function FeedView() {
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("space") as SpaceSlug | null;
  const validInitial: SpaceSlug | "all" =
    initialParam && initialParam in SPACE_MAP ? initialParam : "all";

  const { profile, wardIds, blockedUserIds, openAuthModal, refreshWards } = useAuth();
  const [activeSpace, setActiveSpace] = useState<SpaceSlug | "all">(validInitial);
  const [sort, setSort] = useState<FeedSort>("hot");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [threads, setThreads] = useState<Thread[]>([]);
  const [votedIds, setVotedIds] = useState<Set<string>>(new Set());
  const [localWardIds, setLocalWardIds] = useState<Set<string>>(new Set());
  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  const [composeOpen, setComposeOpen] = useState(false);
  const [reportingThread, setReportingThread] = useState<Thread | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Refs eliminate stale closures, pagination races, and rapid double-click desyncs
  const cursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const requestIdRef = useRef(0);
  const votedRef = useRef<Set<string>>(votedIds);
  const wardsRef = useRef<Set<string>>(localWardIds);
  const pendingVotesRef = useRef<Set<string>>(new Set());
  const pendingWardsRef = useRef<Set<string>>(new Set());

  votedRef.current = votedIds;
  wardsRef.current = localWardIds;

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3500);
  }, []);

  const canReadEstablished =
    (profile?.trustTier ?? 0) >= 1 ||
    profile?.role === "moderator" ||
    profile?.role === "admin";

  // Sync URL ?space= param changes cleanly (including resetting to "all" on Home click)
  useEffect(() => {
    const param = searchParams.get("space") as SpaceSlug | null;
    if (param && param in SPACE_MAP) {
      setActiveSpace(param);
    } else if (!param) {
      setActiveSpace("all");
    }
  }, [searchParams]);

  // Sync context wards unless a ward toggle is currently in flight
  useEffect(() => {
    if (pendingWardsRef.current.size === 0) {
      setLocalWardIds(new Set(wardIds));
    }
  }, [wardIds]);

  // Debounce search (300ms)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Track offline status
  useEffect(() => {
    const updateOnline = () => setIsOffline(!navigator.onLine);
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, []);

  const fetchFeed = useCallback(
    async (append = false) => {
      const reqId = ++requestIdRef.current;

      if (activeSpace === "r4r" && !canReadEstablished) {
        cursorRef.current = null;
        setHasMore(false);
        setLoading(false);
        setThreads([]);
        return;
      }

      if (append) {
        setLoadingMore(true);
      } else {
        cursorRef.current = null;
        setLoading(true);
        setErrorMsg(null);
      }

      const res = await listThreads({
        spaceSlug: activeSpace,
        sort,
        searchQuery: debouncedSearch,
        cursor: append ? cursorRef.current : null,
        blockedUserIds,
        canReadEstablished,
      });

      if (reqId !== requestIdRef.current) return;

      if (!res.ok) {
        setErrorMsg(res.error.message);
        setLoading(false);
        setLoadingMore(false);
        return;
      }

      cursorRef.current = res.data.nextCursor;
      setHasMore(res.data.hasMore);
      setThreads((prev) =>
        append ? dedupeThreads([...prev, ...res.data.items]) : res.data.items
      );

      if (profile && res.data.items.length > 0) {
        const fetchedVotes = await getUserThreadVotes(
          res.data.items.map((t) => t.id),
          profile.uid
        );
        if (reqId !== requestIdRef.current) return;
        setVotedIds((prev) =>
          append ? new Set([...prev, ...fetchedVotes]) : fetchedVotes
        );
      } else if (!profile) {
        setVotedIds(new Set());
      }

      setLoading(false);
      setLoadingMore(false);
    },
    [activeSpace, sort, debouncedSearch, blockedUserIds, canReadEstablished, profile]
  );

  useEffect(() => {
    fetchFeed(false);
  }, [fetchFeed]);

  const handleToggleUpvote = useCallback(
    async (thread: Thread) => {
      if (!profile) {
        openAuthModal();
        return;
      }
      if (pendingVotesRef.current.has(thread.id)) return;
      pendingVotesRef.current.add(thread.id);

      const already = votedRef.current.has(thread.id);
      const delta = already ? -1 : 1;

      setVotedIds((prev) => {
        const next = new Set(prev);
        if (already) next.delete(thread.id);
        else next.add(thread.id);
        return next;
      });
      setThreads((prev) =>
        prev.map((t) =>
          t.id === thread.id
            ? { ...t, upvotesCount: Math.max(0, t.upvotesCount + delta) }
            : t
        )
      );

      const res = await toggleThreadUpvote(thread.id, profile.uid);
      pendingVotesRef.current.delete(thread.id);

      if (res.ok) {
        // Reconcile authoritative server transaction result
        setVotedIds((prev) => {
          const next = new Set(prev);
          if (res.data.voted) next.add(thread.id);
          else next.delete(thread.id);
          return next;
        });
        setThreads((prev) =>
          prev.map((t) =>
            t.id === thread.id ? { ...t, upvotesCount: res.data.upvotesCount } : t
          )
        );
      } else {
        // Rollback cleanly and notify user
        setVotedIds((prev) => {
          const next = new Set(prev);
          if (already) next.add(thread.id);
          else next.delete(thread.id);
          return next;
        });
        setThreads((prev) =>
          prev.map((t) =>
            t.id === thread.id
              ? { ...t, upvotesCount: Math.max(0, t.upvotesCount - delta) }
              : t
          )
        );
        showToast("Could not update upvote. Please try again.");
      }
    },
    [profile, openAuthModal, showToast]
  );

  const handleToggleWard = useCallback(
    async (thread: Thread) => {
      if (!profile) {
        openAuthModal();
        return;
      }
      if (pendingWardsRef.current.has(thread.id)) return;
      pendingWardsRef.current.add(thread.id);

      const currentlySaved = wardsRef.current.has(thread.id);
      setLocalWardIds((prev) => {
        const next = new Set(prev);
        if (currentlySaved) next.delete(thread.id);
        else next.add(thread.id);
        return next;
      });

      const res = await toggleWardBookmark(profile.uid, thread);
      pendingWardsRef.current.delete(thread.id);

      if (res.ok) {
        setLocalWardIds((prev) => {
          const next = new Set(prev);
          if (res.data.saved) next.add(thread.id);
          else next.delete(thread.id);
          return next;
        });
        refreshWards().catch(() => undefined);
      } else {
        setLocalWardIds((prev) => {
          const next = new Set(prev);
          if (currentlySaved) next.add(thread.id);
          else next.delete(thread.id);
          return next;
        });
        showToast("Could not update Ward bookmark. Please try again.");
      }
    },
    [profile, openAuthModal, refreshWards, showToast]
  );

  async function handleSeedStarter() {
    if (!profile) {
      openAuthModal();
      return;
    }
    setSeeding(true);
    const res = await seedStarterThreads(profile);
    setSeeding(false);
    if (res.ok) {
      fetchFeed(false);
    } else {
      setErrorMsg(res.error.message);
    }
  }

  return (
    <div>
      <OfflineBanner isOffline={isOffline} />
      {toastMsg && (
        <div
          role="status"
          className="mb-3 rounded-xl border border-[var(--semantic-danger)]/40 bg-[var(--semantic-danger-tonal)] px-4 py-3 text-[13px] font-medium text-[var(--semantic-danger-text)]"
        >
          {toastMsg}
        </div>
      )}

      <HeroBanner onCompose={() => setComposeOpen(true)} />

      {/* 5 Flat Spaces Chip Bar (48px min height, tonal active state so only 1 primary CTA dominates) */}
      <div className="no-scrollbar mb-3 flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveSpace("all")}
          className={`min-h-12 shrink-0 rounded-full border px-4 text-[13px] font-semibold transition-colors ${
            activeSpace === "all"
              ? "border-[var(--accent-text)]/50 bg-[var(--accent-tonal)] text-[var(--accent-text)]"
              : "border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          All Spaces
        </button>
        {SPACES.map((space) => (
          <button
            key={space.slug}
            type="button"
            onClick={() => setActiveSpace(space.slug)}
            className={`inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full border px-4 text-[13px] font-semibold transition-colors ${
              activeSpace === space.slug
                ? "border-[var(--accent-text)]/50 bg-[var(--accent-tonal)] text-[var(--accent-text)]"
                : "border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {space.name}
            {space.minReadTier === 1 && <Lock className="h-3.5 w-3.5 opacity-80" />}
          </button>
        ))}
      </div>

      {/* Sort + Search + Compose Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1">
          <button
            type="button"
            onClick={() => setSort("hot")}
            className={`inline-flex min-h-12 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold transition-colors ${
              sort === "hot"
                ? "bg-[var(--surface-elevated)] text-[var(--accent-text)]"
                : "text-[var(--text-secondary)]"
            }`}
          >
            <Flame className="h-4 w-4" />
            Hot
          </button>
          <button
            type="button"
            onClick={() => setSort("new")}
            className={`inline-flex min-h-12 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold transition-colors ${
              sort === "new"
                ? "bg-[var(--surface-elevated)] text-[var(--accent-text)]"
                : "text-[var(--text-secondary)]"
            }`}
          >
            <Clock className="h-4 w-4" />
            New
          </button>
        </div>

        <div className="relative min-w-44 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search Taglish topics, flairs..."
            aria-label="Search threads"
            className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] pr-4 pl-10 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-text)]"
          />
        </div>

        <button
          type="button"
          aria-label="Create new thread"
          onClick={() => (profile ? setComposeOpen(true) : openAuthModal())}
          className="inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-[14px] font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Post</span>
        </button>
      </div>

      {/* Established Gate Notice for R4R */}
      {activeSpace === "r4r" && !canReadEstablished ? (
        <div className="rounded-xl border border-[var(--semantic-verified)]/40 bg-[var(--surface-card)] p-6 text-center">
          <Sparkles className="mx-auto mb-3 h-7 w-7 text-[var(--semantic-verified)]" />
          <h2 className="mb-2 text-[18px] font-bold text-[var(--text-primary)]">
            R4R &amp; Meetups Requires Established Rank
          </h2>
          <p className="mx-auto mb-4 max-w-md text-[14px] text-[var(--text-secondary)]">
            To keep scammers and hit-and-run bots out, R4R unlocks for Established members
            (7 days old, 5 active days, 15 net upvotes across 3 meaningful posts).
          </p>
          <button
            type="button"
            onClick={() => setActiveSpace("tambayan")}
            className="min-h-12 rounded-xl bg-[var(--surface-elevated)] px-5 text-[14px] font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
          >
            Explore Tambayan Instead
          </button>
        </div>
      ) : loading ? (
        <FeedSkeleton count={4} />
      ) : errorMsg ? (
        <ErrorState
          title="Could not load threads from Firestore"
          message={errorMsg}
          onRetry={() => fetchFeed(false)}
        />
      ) : threads.length === 0 ? (
        <EmptyState
          title="No threads here yet"
          description={
            debouncedSearch
              ? `No matches found for "${debouncedSearch}". Try clearing your search or starting a new discussion.`
              : "Your Firestore database is ready! Start the very first thread or load starter KalatPH threads to explore immediately."
          }
          actionLabel={profile ? "+ Start First Thread" : "Sign Up to Post"}
          onAction={() => (profile ? setComposeOpen(true) : openAuthModal())}
          secondaryLabel={seeding ? "Seeding..." : "Load Starter Threads"}
          onSecondary={handleSeedStarter}
        />
      ) : (
        <div className="space-y-3">
          {threads.map((thread) => (
            <ThreadCard
              key={thread.id}
              thread={thread}
              hasUpvoted={votedIds.has(thread.id)}
              isWarded={localWardIds.has(thread.id)}
              onToggleUpvote={handleToggleUpvote}
              onToggleWard={handleToggleWard}
              onReport={(t) => setReportingThread(t)}
            />
          ))}

          {hasMore && (
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => fetchFeed(true)}
              className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[14px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] disabled:opacity-50"
            >
              {loadingMore ? "Loading more..." : "Load More Threads"}
            </button>
          )}
        </div>
      )}

      <ComposeModal
        open={composeOpen}
        defaultSpace={activeSpace === "all" ? "tambayan" : activeSpace}
        onClose={() => setComposeOpen(false)}
        onCreated={(created) => {
          setThreads((prev) => dedupeThreads([created, ...prev]));
          if (!created.isAnonymous) {
            setVotedIds((prev) => new Set([...prev, created.id]));
          }
        }}
      />

      {reportingThread && (
        <ReportModal
          targetType="thread"
          targetId={reportingThread.id}
          targetPreview={reportingThread.title}
          onClose={() => setReportingThread(null)}
        />
      )}
    </div>
  );
}
