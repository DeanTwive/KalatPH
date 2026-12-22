export function FeedSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading threads">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4"
        >
          <div className="mb-3 flex items-center gap-2">
            <div className="skeleton-pulse h-5 w-20 rounded-full" />
            <div className="skeleton-pulse h-4 w-24 rounded" />
            <div className="skeleton-pulse h-4 w-12 rounded" />
          </div>
          <div className="skeleton-pulse mb-2 h-5 w-4/5 rounded" />
          <div className="skeleton-pulse mb-1.5 h-4 w-full rounded" />
          <div className="skeleton-pulse mb-4 h-4 w-2/3 rounded" />
          <div className="flex items-center gap-3">
            <div className="skeleton-pulse h-10 w-20 rounded-lg" />
            <div className="skeleton-pulse h-10 w-20 rounded-lg" />
            <div className="skeleton-pulse h-10 w-24 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ThreadDetailSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading thread">
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6">
        <div className="mb-4 flex gap-2">
          <div className="skeleton-pulse h-6 w-24 rounded-full" />
          <div className="skeleton-pulse h-6 w-20 rounded-full" />
        </div>
        <div className="skeleton-pulse mb-4 h-7 w-3/4 rounded" />
        <div className="space-y-2">
          <div className="skeleton-pulse h-4 w-full rounded" />
          <div className="skeleton-pulse h-4 w-11/12 rounded" />
          <div className="skeleton-pulse h-4 w-4/5 rounded" />
        </div>
      </div>
      <FeedSkeleton count={2} />
    </div>
  );
}
