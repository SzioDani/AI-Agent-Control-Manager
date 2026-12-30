"use client";

import { useEffect } from "react";
import { GitBranch, KeyRound, MessageSquarePlus, PanelLeftClose, Trash2, Pencil } from "lucide-react";
import { useChatStore } from "@/features/chat/store";
import { cn } from "@/lib/utils";
import { Button, IconButton } from "@/components/ui/Button";

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return "ora";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.round(hours / 24);
  return `${days} g`;
}

/**
 * Barra laterale adattiva: pannello fisso da 1024px in su, cassetto a scomparsa
 * su schermi inferiori (si apre dal menu in alto a sinistra).
 */
export function Sidebar() {
  const conversations = useChatStore((s) => s.conversations);
  const activeId = useChatStore((s) => s.activeId);
  const open = useChatStore((s) => s.ui.sidebarOpen);
  const session = useChatStore((s) => s.session);
  const toggleSidebar = useChatStore((s) => s.toggleSidebar);
  const newChat = useChatStore((s) => s.newChat);
  const openConversation = useChatStore((s) => s.openConversation);
  const askDelete = useChatStore((s) => s.askDelete);
  const startRename = useChatStore((s) => s.startRename);
  const openKeys = useChatStore((s) => s.openKeys);

  // Esc chiude il cassetto, utile con la tastiera fisica.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") toggleSidebar(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, toggleSidebar]);

  const sessionLabel =
    session.status === "local" ? "Modalità locale: dati non salvati" : session.status === "ready" ? "Sessione ospite privata" : null;

  const content = (
    <div className="flex h-full flex-col bg-ink-900 border-r border-line">
      <div className="flex items-center justify-between gap-2 px-3 pt-[calc(env(safe-area-inset-top)+12px)] pb-3">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold tracking-wide text-fog-50">AI Agent Control Manager</p>
          <p className="truncate text-[12px] text-fog-500">Fase 1 - Chat diretta</p>
        </div>
        <IconButton label="Chiudi barra laterale" className="lg:hidden" onClick={() => toggleSidebar(false)}>
          <PanelLeftClose className="h-4 w-4" />
        </IconButton>
      </div>

      <div className="px-3 pb-2">
        <Button
          variant="secondary"
          size="lg"
          className="w-full justify-start border-neon-cyan/40 text-fog-50 hover:border-neon-cyan/70 hover:text-neon-cyan active:text-neon-cyan"
          onClick={newChat}
        >
          <MessageSquarePlus className="h-4 w-4 text-neon-cyan" />
          Nuova chat
        </Button>
      </div>

      <nav aria-label="Conversazioni" className="min-h-0 flex-1 overflow-y-auto px-2 py-1">
        {conversations.length === 0 ? (
          <p className="px-2 py-3 text-[13px] text-fog-500">
            Nessuna conversazione. Scrivi un messaggio per iniziare.
          </p>
        ) : (
          <ul className="space-y-0.5">
            {conversations.map((conversation) => {
              const active = conversation.id === activeId;
              return (
                <li key={conversation.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => {
                      void openConversation(conversation.id);
                      toggleSidebar(false);
                    }}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "press press-lg flex w-full items-center gap-2 rounded-lg px-2.5 py-2.5 text-left text-[13px] text-fog-300 hover:bg-ink-800 hover:text-fog-50",
                      active && "bg-ink-800 text-fog-50 shadow-[inset_2px_0_0_0_var(--color-neon-cyan)]",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{conversation.title}</span>
                      <span className="block truncate text-[12px] text-fog-500">
                        {conversation.forkedFromId && <GitBranch className="mr-1 inline h-3 w-3 text-neon-violet" />}
                        {relativeTime(conversation.updatedAt)}
                      </span>
                    </span>
                  </button>
                  <span className="absolute right-1 top-1/2 flex -translate-y-1/2 items-center opacity-100 transition-opacity lg:opacity-0 lg:group-hover:opacity-100">
                    <IconButton
                      label="Rinomina conversazione"
                      size="icon-sm"
                      onClick={(event) => {
                        event.stopPropagation();
                        startRename(conversation.id);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton
                      label="Elimina conversazione"
                      size="icon-sm"
                      className="hover:text-neon-rose"
                      onClick={(event) => {
                        event.stopPropagation();
                        askDelete(conversation.id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </IconButton>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </nav>

      <div className="border-t border-line px-3 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
        <Button variant="secondary" size="md" className="w-full justify-start" onClick={() => openKeys()}>
          <KeyRound className="h-4 w-4" />
          Chiavi API e modelli
        </Button>
        {sessionLabel && <p className="mt-2 text-[12px] text-fog-500">{sessionLabel}</p>}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-[280px] shrink-0 lg:block">{content}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="presentation">
          <button
            type="button"
            aria-hidden="true"
            tabIndex={-1}
            className="absolute inset-0 h-full w-full cursor-default bg-ink-950/70 animate-fade-in"
            onClick={() => toggleSidebar(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-[min(86vw,320px)] shadow-panel animate-sheet-left">{content}</aside>
        </div>
      )}
    </>
  );
}
