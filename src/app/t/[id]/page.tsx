import React from "react";
import { ThreadDetailView } from "@/components/thread/ThreadDetailView";

export default async function ThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ThreadDetailView threadId={id} />;
}
