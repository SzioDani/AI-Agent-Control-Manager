"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Square } from "lucide-react";
import { useChatStore } from "@/features/chat/store";
import { cn } from "@/lib/utils";
import { IconButton } from "@/components/ui/Button";
import { useComposerHeight } from "@/components/ui/Toast";

const MAX_HEIGHT_PX = 180;

/**
 * Area di inserimento pensata per l'uso con una mano e con la tastiera virtuale:
 * Invio invia, Maiusc+Invio va a capo, il pulsante cambia forma durante la generazione.
 */
export function Composer() {
  const status = useChatStore((s) => s.status);
  const send = useChatStore((s) => s.send);
  const stop = useChatStore((s) => s.stop);
  const session = useChatStore((s) => s.session);
  const openKeys = useChatStore((s) => s.openKeys);
  const [draft, setDraft] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const setComposerRef = useComposerHeight<HTMLDivElement>();

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, MAX_HEIGHT_PX)}px`;
  }, [draft]);

  const ready = session.status !== "pending" && session.status !== "error";
  const canSend = draft.trim().length > 0 && status === "idle" && ready;

  const submit = () => {
    if (!canSend) return;
    const text = draft;
    setDraft("");
    void send(text);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  return (
    <div
      ref={setComposerRef}
      className="shrink-0 border-t border-line bg-ink-950 px-3 pt-2 pb-[calc(env(safe-area-inset-bottom)+10px)] sm:px-4"
    >
      <div
        className={cn(
          "surface-raised flex items-end gap-2 rounded-2xl p-1.5 pl-4 transition-[border-color,box-shadow] duration-150",
          "focus-within:border-neon-cyan/60 focus-within:shadow-[0_0_0_3px_rgba(34,211,238,0.12)]",
        )}
      >
        <textarea
          ref={textareaRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          rows={1}
          enterKeyHint="send"
          autoCapitalize="sentences"
          aria-label="Messaggio"
          placeholder={ready ? "Scrivi un messaggio" : "Sessione non disponibile"}
          className="max-h-[180px] min-h-[40px] flex-1 resize-none bg-transparent py-2 text-[16px] leading-6 text-fog-50 placeholder:text-fog-500 focus:outline-none"
        />
        {status === "sending" ? (
          <IconButton
            label="Interrompi generazione"
            onClick={stop}
            className="h-11 w-11 shrink-0 border border-neon-rose/50 bg-neon-rose/10 text-neon-rose hover:bg-neon-rose/20 active:bg-neon-rose/30"
          >
            <Square className="h-4 w-4 fill-current" />
          </IconButton>
        ) : (
          <IconButton
            label="Invia messaggio"
            onClick={submit}
            aria-disabled={!canSend}
            className={cn(
              "h-11 w-11 shrink-0 bg-neon-cyan text-ink-950 hover:bg-[#3ddcf3] active:bg-[#67e9f8]",
              !canSend && "pointer-events-none opacity-35",
            )}
          >
            <ArrowUp className="h-5 w-5" />
          </IconButton>
        )}
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-3 px-1 text-[12px] text-fog-500">
        <span className="hidden sm:inline">Invio per inviare, Maiusc + Invio per andare a capo</span>
        <span className="sm:hidden">Invio per inviare</span>
        <button
          type="button"
          onClick={() => openKeys()}
          className="press rounded text-fog-500 hover:text-neon-cyan active:text-neon-cyan"
        >
          Chiavi API
        </button>
      </div>
    </div>
  );
}
