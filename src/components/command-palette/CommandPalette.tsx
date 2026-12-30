"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CircleAlert,
  Copy,
  Cpu,
  GitBranch,
  KeyRound,
  MessageSquarePlus,
  PanelLeftOpen,
  Pencil,
  Search,
  Square,
  Trash2,
} from "lucide-react";
import { useChatStore } from "@/features/chat/store";
import { buildPath } from "@/features/chat/tree";
import { cn } from "@/lib/utils";
import { Dialog } from "@/components/ui/Dialog";

interface Command {
  id: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
}

/**
 * Command Palette: raggiunge ogni funzione in un tocco.
 * Apribile con il pulsante "Comandi rapidi" oppure Ctrl/Cmd+K.
 */
export function CommandPalette() {
  const open = useChatStore((s) => s.ui.paletteOpen);
  const closeDialogs = useChatStore((s) => s.closeDialogs);
  const newChat = useChatStore((s) => s.newChat);
  const openKeys = useChatStore((s) => s.openKeys);
  const openModelPicker = useChatStore((s) => s.openModelPicker);
  const toggleSidebar = useChatStore((s) => s.toggleSidebar);
  const askDelete = useChatStore((s) => s.askDelete);
  const startRename = useChatStore((s) => s.startRename);
  const stop = useChatStore((s) => s.stop);
  const fork = useChatStore((s) => s.fork);
  const activeId = useChatStore((s) => s.activeId);
  const status = useChatStore((s) => s.status);
  const messages = useChatStore((s) => s.messages);
  const leafId = useChatStore((s) => s.leafId);

  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const path = buildPath(messages, leafId);
  const lastMessageId = path[path.length - 1]?.id ?? null;
  const lastAssistant = [...path].reverse().find((m) => m.role === "assistant");

  const commands = useMemo<Command[]>(() => {
    const list: Command[] = [
      {
        id: "new",
        label: "Nuova chat",
        icon: <MessageSquarePlus className="h-4 w-4" />,
        run: () => {
          closeDialogs();
          newChat();
        },
      },
      {
        id: "model",
        label: "Cambia modello",
        hint: "Provider e modello attivo",
        icon: <Cpu className="h-4 w-4" />,
        run: openModelPicker,
      },
      {
        id: "keys",
        label: "Configura chiavi API",
        hint: "Solo in memoria",
        icon: <KeyRound className="h-4 w-4" />,
        run: () => openKeys(),
      },
      {
        id: "sidebar",
        label: "Apri barra laterale",
        icon: <PanelLeftOpen className="h-4 w-4" />,
        run: () => toggleSidebar(true),
      },
    ];
    if (activeId) {
      list.push(
        {
          id: "rename",
          label: "Rinomina conversazione",
          icon: <Pencil className="h-4 w-4" />,
          run: () => startRename(activeId),
        },
        {
          id: "delete",
          label: "Elimina conversazione",
          icon: <Trash2 className="h-4 w-4" />,
          run: () => askDelete(activeId),
        },
      );
    }
    if (lastMessageId) {
      list.push({
        id: "fork",
        label: "Crea ramo dall'ultimo messaggio",
        icon: <GitBranch className="h-4 w-4" />,
        run: () => {
          closeDialogs();
          void fork(lastMessageId);
        },
      });
    }
    if (lastAssistant) {
      list.push({
        id: "copy",
        label: "Copia ultima risposta",
        icon: <Copy className="h-4 w-4" />,
        run: () => {
          void navigator.clipboard?.writeText(lastAssistant.content).catch(() => undefined);
          closeDialogs();
        },
      });
    }
    if (status === "sending") {
      list.push({
        id: "stop",
        label: "Interrompi generazione",
        icon: <Square className="h-4 w-4" />,
        run: () => {
          stop();
          closeDialogs();
        },
      });
    }
    return list;
  }, [
    activeId,
    askDelete,
    closeDialogs,
    fork,
    lastAssistant,
    lastMessageId,
    newChat,
    openKeys,
    openModelPicker,
    startRename,
    status,
    stop,
    toggleSidebar,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => c.label.toLowerCase().includes(q) || c.hint?.toLowerCase().includes(q));
  }, [commands, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setHighlight(0);
    const timer = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => setHighlight(0), [query]);

  if (!open) return null;

  const runAt = (index: number) => {
    const command = filtered[index];
    command?.run();
  };

  return (
    <Dialog open={open} onClose={closeDialogs} title="Comandi rapidi" size="md">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fog-500" aria-hidden />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setHighlight((h) => Math.min(h + 1, filtered.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setHighlight((h) => Math.max(h - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              runAt(highlight);
            }
          }}
          className="field pl-9 text-[15px]"
          placeholder="Cerca un comando"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          role="combobox"
          aria-expanded
          aria-controls="command-list"
          aria-activedescendant={filtered[highlight] ? `command-${filtered[highlight].id}` : undefined}
        />
      </div>

      <ul id="command-list" role="listbox" className="mt-2 space-y-0.5">
        {filtered.length === 0 && (
          <li className="flex items-center gap-2 px-3 py-3 text-[13px] text-fog-500">
            <CircleAlert className="h-4 w-4" />
            Nessun comando corrisponde.
          </li>
        )}
        {filtered.map((command, index) => (
          <li
            key={command.id}
            id={`command-${command.id}`}
            role="option"
            aria-selected={index === highlight}
          >
            <button
              type="button"
              onMouseEnter={() => setHighlight(index)}
              onClick={() => runAt(index)}
              className={cn(
                "press flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[14px]",
                index === highlight ? "bg-neon-cyan/10 text-fog-50" : "text-fog-300 hover:bg-ink-800",
              )}
            >
              <span className={cn("shrink-0", index === highlight ? "text-neon-cyan" : "text-fog-500")}>{command.icon}</span>
              <span className="min-w-0 flex-1 truncate">{command.label}</span>
              {command.hint && <span className="shrink-0 text-[12px] text-fog-500">{command.hint}</span>}
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
