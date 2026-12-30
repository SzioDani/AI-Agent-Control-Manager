"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, KeyRound } from "lucide-react";
import { useChatStore } from "@/features/chat/store";
import { buildPath } from "@/features/chat/tree";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { MessageItem } from "./MessageItem";

/** Elenco scorrevole dei messaggi del percorso attivo, con scorrimento automatico. */
export function MessageList() {
  const messages = useChatStore((s) => s.messages);
  const leafId = useChatStore((s) => s.leafId);
  const streaming = useChatStore((s) => s.streaming);
  const session = useChatStore((s) => s.session);
  const status = useChatStore((s) => s.status);
  const openKeys = useChatStore((s) => s.openKeys);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [pinnedToBottom, setPinnedToBottom] = useState(true);
  const [showJump, setShowJump] = useState(false);

  const path = buildPath(messages, leafId);
  const streamText = streaming?.text ?? "";
  const lastPathId = path[path.length - 1]?.id ?? null;
  const lastAssistantId = [...path].reverse().find((m) => m.role === "assistant")?.id ?? null;

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const onScroll = () => {
      const distance = node.scrollHeight - node.scrollTop - node.clientHeight;
      const near = distance < 80;
      setPinnedToBottom(near);
      setShowJump(!near);
    };
    onScroll();
    node.addEventListener("scroll", onScroll, { passive: true });
    return () => node.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node || !pinnedToBottom) return;
    node.scrollTo({ top: node.scrollHeight });
  }, [path.length, streamText, pinnedToBottom, leafId]);

  if (path.length === 0 && !streaming) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-ink-900 shadow-[0_0_0_1px_rgba(34,211,238,0.15),0_10px_40px_rgba(34,211,238,0.08)]">
          <span className="block h-5 w-5 rounded-sm border-2 border-neon-cyan" aria-hidden />
        </div>
        <h2 className="text-[18px] font-semibold text-fog-50 sm:text-[20px]">Inizia una conversazione</h2>
        <p className="mt-2 max-w-md text-[14px] leading-6 text-fog-400">
          Scrivi qui sotto per parlare con il modello selezionato. Le conversazioni restano private nella tua sessione e
          puoi creare un ramo da qualsiasi messaggio per esplorare alternative.
        </p>
        {session.status === "error" && (
          <p className="mt-4 max-w-md rounded-lg border border-neon-rose/40 px-3 py-2 text-[13px] text-neon-rose">{session.error}</p>
        )}
        {session.status === "local" && (
          <p className="mt-4 max-w-md rounded-lg border border-neon-amber/40 px-3 py-2 text-[13px] text-neon-amber">
            Modalità locale senza database: la chat funziona, ma i messaggi non vengono salvati alla chiusura della pagina.
          </p>
        )}
        <Button variant="secondary" className="mt-5" onClick={() => openKeys()}>
          <KeyRound className="h-4 w-4" />
          Configura la chiave API
        </Button>
      </div>
    );
  }

  return (
    <div className="relative min-h-0 flex-1">
      <div ref={scrollRef} className="h-full overflow-y-auto px-4 py-4 sm:px-6" aria-live="polite">
        <div className="mx-auto flex max-w-3xl flex-col gap-5">
          {path.map((message) => (
            <MessageItem
              key={message.id}
              message={message}
              isLastAssistant={message.id === lastAssistantId && !streaming}
            />
          ))}
          {streaming && (
            <div className="animate-fade-up">
              {streamText ? (
                <MessageItem
                  message={{
                    id: "streaming",
                    conversationId: "",
                    parentId: streaming.parentId,
                    role: "assistant",
                    content: streamText,
                    provider: null,
                    model: null,
                    usage: null,
                    createdAt: "",
                  }}
                  streaming
                  isLastAssistant={false}
                />
              ) : (
                <div className="flex items-center gap-2 text-[13px] text-fog-500" role="status">
                  <span className="h-2 w-2 animate-pulse-soft rounded-full bg-neon-cyan" aria-hidden />
                  Il modello sta rispondendo
                </div>
              )}
            </div>
          )}
          {status === "idle" && lastPathId && path.length > 0 && <div className="h-2" />}
        </div>
      </div>

      {showJump && (
        <button
          type="button"
          onClick={() => {
            scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
          }}
          className={cn(
            "press absolute bottom-3 left-1/2 flex h-9 -translate-x-1/2 items-center gap-1.5 rounded-full border border-line-strong bg-ink-800 px-3 text-[12px] text-fog-300 shadow-panel hover:text-fog-50",
          )}
        >
          <ArrowDown className="h-3.5 w-3.5" />
          Scorri in basso
        </button>
      )}
    </div>
  );
}
