"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useChatStore } from "@/features/chat/store";
import { useVisualViewport } from "@/lib/useVisualViewport";
import { Sidebar } from "@/components/chat/Sidebar";
import { TopBar } from "@/components/chat/TopBar";
import { MessageList } from "@/components/chat/MessageList";
import { Composer } from "@/components/chat/Composer";
import { ApiKeyDialog } from "@/components/chat/ApiKeyDialog";
import { ConversationDialogs } from "@/components/chat/ConversationDialogs";
import { TokenStatusBar } from "@/components/token-bar/TokenStatusBar";
import { CommandPalette } from "@/components/command-palette/CommandPalette";
import { ToastHost } from "@/components/ui/Toast";

/**
 * Shell adattiva: barra laterale, area messaggi, barra dei token e composer.
 * Su smartphone la barra laterale diventa un cassetto e l'interfaccia si usa con una mano.
 */
export function App({ conversationId }: { conversationId?: string }) {
  const init = useChatStore((s) => s.init);
  const activeId = useChatStore((s) => s.activeId);
  const session = useChatStore((s) => s.session);
  const openConversation = useChatStore((s) => s.openConversation);
  const toggleSidebar = useChatStore((s) => s.toggleSidebar);
  const openPalette = useChatStore((s) => s.openPalette);
  const pathname = usePathname();

  useVisualViewport();

  useEffect(() => {
    void init();
  }, [init]);

  // Collegamento diretto a /c/<id>: apre la conversazione indicata dall'URL.
  useEffect(() => {
    if (conversationId && session.status !== "pending" && session.status !== "idle" && conversationId !== activeId) {
      void openConversation(conversationId);
    }
  }, [conversationId, session.status, activeId, openConversation]);

  // L'URL segue la conversazione attiva, senza ricaricare la pagina.
  useEffect(() => {
    if (conversationId) return;
    if (activeId && pathname === "/") {
      window.history.replaceState(null, "", `/c/${activeId}`);
    } else if (!activeId && pathname.startsWith("/c/")) {
      window.history.replaceState(null, "", "/");
    }
  }, [activeId, pathname, conversationId]);

  // Scorciatoia da tastiera: Ctrl+K o Cmd+K apre la Command Palette (facoltativa).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openPalette();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openPalette]);

  return (
    <div className="flex h-[var(--vvh,100dvh)] w-full overflow-hidden bg-ink-950 text-fog-50">
      <Sidebar />
      <main className="relative flex min-w-0 flex-1 flex-col">
        <TopBar onOpenSidebar={() => toggleSidebar(true)} />
        <MessageList />
        <TokenStatusBar />
        <Composer />
      </main>
      <CommandPalette />
      <ApiKeyDialog />
      <ConversationDialogs />
      <ToastHost />
    </div>
  );
}
