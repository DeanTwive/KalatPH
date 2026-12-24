"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Info,
  Lock,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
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
import { EmptyState, ErrorState } from "@/components/ui/EmptyErrorStates";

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
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("space") as SpaceSlug | null;
  const validInitial: SpaceSlug | "all" =
    initialParam && initialParam in SPACE_MAP ? initialParam : "all";

  const {
    profile,
    loading: authLoading,
    wardIds,
    blockedUserIds,
    openAuthModal,
    refreshWards,
  } = useAuth();
  const [activeSpace, setActiveSpace] = useState<SpaceSlug | "all">(validInitial);
  const [sort, setSort] = useState<FeedSort>("hot");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [rulesExpanded, setRulesExpanded] = useState(false);

  const [threads, setThreads] = useState<Thread[]>([]);
  const [votedIds, setVotedIds] = useState<Set<string>>(new Set());
  const [localWardIds, setLocalWardIds] = useState<Set<string>>(new Set());
  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [composeOpen, setComposeOpen] = useState(false);
  const [reportingThread, setReportingThread] = useState<Thread | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Refs eliminate stale closures, pagination races, and rapid double-click desyncs
  const cursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const requestIdRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const votedRef = useRef<Set<string>>(votedIds);
  const wardsRef = useRef<Set<string>>(localWardIds);
  const pendingVotesRef = useRef<Set<string>>(new Set());
  const pendingWardsRef = useRef<Set<string>>(new Set());

  votedRef.current = votedIds;
  wardsRef.current = localWardIds;

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const canReadEstablished =
    (profile?.trustTier ?? 0) >= 1 ||
    profile?.role === "moderator" ||
    profile?.role === "admin";

  const canSeedStarter =
    profile?.role === "admin" ||
    profile?.role === "moderator" ||
    process.env.NODE_ENV === "development";

  const selectSpace = useCallback(
    (space: SpaceSlug | "all") => {
      setActiveSpace(space);
      setRulesExpanded(false);
      router.replace(space === "all" ? "/" : `/?space=${space}`, {
        scroll: false,
      });
    },
    [router]
  );

  // Sync URL ?space= param changes cleanly (including resetting to "all" on Home click)
  useEffect(() => {
    const param = searchParams.get("space") as SpaceSlug | null;
    if (param && param in SPACE_MAP) {
      setActiveSpace(param);
    } else if (!param) {
      setActiveSpace("all");
    }
    setRulesExpanded(false);
  }, [searchParams]);

  // Support ?compose=1 query param (triggered by mobile bottom nav "+ Post")
  useEffect(() => {
    if (authLoading) return;
    if (searchParams.get("compose") !== "1") return;

    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("compose");
    const qs = nextParams.toString();
    router.replace(qs ? `/?${qs}` : "/", { scroll: false });

    if (profile) {
      setComposeOpen(true);
    } else {
      openAuthModal("Sign in with an alias to start a new thread.");
    }
  }, [searchParams, authLoading, profile, openAuthModal, router]);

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
        openAuthModal("Sign in with an alias to upvote threads.");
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
        openAuthModal("Sign in with an alias to save threads to your Wards.");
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
        showToast("Could not update saved thread. Please try again.");
      }
    },
    [profile, openAuthModal, refreshWards, showToast]
  );

  async function handleSeedStarter() {
    if (!profile) {
      openAuthModal("Sign in with an alias to load starter threads.");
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

  const selectedSpaceDef =
    activeSpace !== "all" ? SPACE_MAP[activeSpace] : null;
  const isFilteringLoaded = debouncedSearch.trim().length > 0;

  return (
    <div>
      {toastMsg && (
        <div
          role="status"
          className="mb-3 rounded-xl border border-[var(--semantic-danger)]/40 bg-[var(--semantic-danger-tonal)] px-4 py-3 text-[13px] font-medium text-[var(--semantic-danger-text)]"
        >
          {toastMsg}
        </div>
      )}

      <HeroBanner onCompose={() => setComposeOpen(true)} />

      {/* 5 Flat Spaces Chip Bar (48px min height, synced to URL ?space=) */}
      <div className="no-scrollbar mb-3 flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => selectSpace("all")}
          aria-pressed={activeSpace === "all"}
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
            onClick={() => selectSpace(space.slug)}
            aria-pressed={activeSpace === space.slug}
            className={`inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full border px-4 text-[13px] font-semibold transition-colors ${
              activeSpace === space.slug
                ? "border-[var(--accent-text)]/50 bg-[var(--accent-tonal)] text-[var(--accent-text)]"
                : "border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <span>{space.name}</span>
            {space.minReadTier === 1 && <Lock className="h-3.5 w-3.5 opacity-80" />}
          </button>
        ))}
      </div>

      {/* Compact Space Info Header when a specific Space is active */}
      {selectedSpaceDef && (
        <section
          aria-label={`${selectedSpaceDef.name} information`}
          className={`mb-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 ${
            selectedSpaceDef.isNsfwDefault ? "stealth-hide" : ""
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[16px] font-bold text-[var(--text-primary)]">
                  {selectedSpaceDef.name}
                </h2>
                {selectedSpaceDef.minPostTier === 1 && (
                  <span className="rounded-md bg-[var(--semantic-verified-tonal)] px-2 py-0.5 text-[11px] font-semibold text-[var(--semantic-verified)]">
                    Established+ Posting
                  </span>
                )}
                {selectedSpaceDef.allowAnonymous && (
                  <span className="rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                    Throwaway Alias Enabled
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] leading-[20px] text-[var(--text-secondary)]">
                {selectedSpaceDef.description}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setRulesExpanded((r) => !r)}
              aria-expanded={rulesExpanded}
              className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-[12px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
            >
              <span>Rules</span>
              {rulesExpanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          </div>

          {rulesExpanded && (
            <ul className="mt-3 list-disc space-y-1.5 border-t border-[var(--border-subtle)] pt-3 pl-5 text-[13px] leading-[19px] text-[var(--text-secondary)]">
              {selectedSpaceDef.rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Sort + Search + Compose Toolbar */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1">
          <button
            type="button"
            onClick={() => setSort("hot")}
            aria-pressed={sort === "hot"}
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
            aria-pressed={sort === "new"}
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
            placeholder="Filter loaded threads by keyword or flair..."
            aria-label="Filter loaded threads by keyword or flair"
            className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] pr-4 pl-10 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-text)]"
          />
        </div>

        <button
          type="button"
          aria-label="Create new thread"
          onClick={() =>
            profile
              ? setComposeOpen(true)
              : openAuthModal("Sign in with an alias to start a new thread.")
          }
          className="inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-[14px] font-semibold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Post</span>
        </button>
      </div>

      {/* Honest filter hint when filtering while older pages exist */}
      {isFilteringLoaded && hasMore && !loading && (
        <div
          role="status"
          className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2 text-[12px] text-[var(--text-secondary)]"
        >
          <span className="flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 shrink-0 text-[var(--semantic-verified)]" />
            Filtering loaded threads only &mdash; load more below to check older
            discussions.
          </span>
          <button
            type="button"
            onClick={() => setSearchInput("")}
            className="font-semibold text-[var(--semantic-verified)] hover:underline"
          >
            Clear filter
          </button>
        </div>
      )}

      {/* Established Gate Notice for R4R */}
      {activeSpace === "r4r" && !canReadEstablished ? (
        <div className="rounded-xl border border-[var(--semantic-verified)]/40 bg-[var(--surface-card)] p-6 text-center">
          <Sparkles className="mx-auto mb-3 h-7 w-7 text-[var(--semantic-verified)]" />
          <h2 className="mb-2 text-[18px] font-bold text-[var(--text-primary)]">
            R4R &amp; Meetups Requires Established Rank
          </h2>
          <p className="mx-auto mb-4 max-w-md text-[14px] text-[var(--text-secondary)]">
            To keep scammers and hit-and-run bots out, R4R unlocks for
            Established members (7 days old, 5 active days, 15 net upvotes
            across 3 meaningful posts).
          </p>
          <button
            type="button"
            onClick={() => selectSpace("tambayan")}
            className="min-h-12 rounded-xl bg-[var(--surface-elevated)] px-5 text-[14px] font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
          >
            Explore Tambayan Instead
          </button>
        </div>
      ) : loading ? (
        <FeedSkeleton count={4} />
      ) : errorMsg ? (
        <ErrorState
          title="Could not load threads"
          message={errorMsg}
          onRetry={() => fetchFeed(false)}
        />
      ) : threads.length === 0 ? (
        <EmptyState
          title={
            isFilteringLoaded
              ? "No loaded threads match your filter"
              : "No discussions here yet"
          }
          description={
            isFilteringLoaded
              ? `No loaded threads matched "${debouncedSearch}". Try clearing your filter or starting a new thread.`
              : "No discussions here yet. Start the first thread!"
          }
          actionLabel={
            isFilteringLoaded
              ? "Clear Filter"
              : profile
              ? "+ Start First Thread"
              : "Sign Up to Post"
          }
          onAction={() => {
            if (isFilteringLoaded) {
              setSearchInput("");
            } else if (profile) {
              setComposeOpen(true);
            } else {
              openAuthModal("Sign in with an alias to start the first thread.");
            }
          }}
          secondaryLabel={
            canSeedStarter && !isFilteringLoaded
              ? seeding
                ? "Loading..."
                : "Load Starter Threads"
              : undefined
          }
          onSecondary={
            canSeedStarter && !isFilteringLoaded ? handleSeedStarter : undefined
          }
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
