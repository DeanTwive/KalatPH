import React, { Suspense } from "react";
import { FeedView } from "@/components/feed/FeedView";
import { FeedSkeleton } from "@/components/ui/Skeletons";

export default function HomePage() {
  return (
    <Suspense fallback={<FeedSkeleton count={4} />}>
      <FeedView />
    </Suspense>
  );
}
