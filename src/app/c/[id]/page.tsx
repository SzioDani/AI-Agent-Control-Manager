"use client";

import { useParams } from "next/navigation";
import { App } from "@/components/App";

export default function ConversationPage() {
  const params = useParams<{ id: string }>();
  return <App conversationId={params?.id} />;
}
