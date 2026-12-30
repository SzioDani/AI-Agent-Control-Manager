"use client";

import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, GitBranch, RefreshCw } from "lucide-react";
import { useChatStore } from "@/features/chat/store";
import { formatTokens } from "@/features/chat/tokens";
import { siblingIndex } from "@/features/chat/tree";
import type { ChatMessage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Markdown } from "./Markdown";

function copyText(text: string, onDone: () => void) {
  void navigator.clipboard?.writeText(text).then(onDone).catch(() => undefined);
}

interface MessageItemProps {
  message: ChatMessage;
  streaming?: boolean;
  isLastAssistant: boolean;
}

/** Un messaggio del percorso attivo, con le azioni di copia, rigenerazione e ramo. */
export function MessageItem({ message, streaming = false, isLastAssistant }: MessageItemProps) {
  const messages = useChatStore((s) => s.messages);
  const status = useChatStore((s) => s.status);
  const regenerate = useChatStore((s) => s.regenerate);
  const fork = useChatStore((s) => s.fork);
  const switchSibling = useChatStore((s) => s.switchSibling);
  const [copied, setCopied] = useState(false);

  const { index, total } = siblingIndex(messages, message.id);
  const hasSiblings = total > 1;

  if (message.role === "user") {
    return (
      <div className="flex animate-fade-up justify-end">
        <div className="max-w-[92%] sm:max-w-[80%]">
          <div className="rounded-2xl rounded-br-md bg-ink-800 px-4 py-2.5 text-[15px] leading-6 text-fog-50 whitespace-pre-wrap break-words border border-line">
            {message.content}
          </div>
          <div className="mt-1 flex items-center justify-end gap-1 text-[12px] text-fog-500">
            {hasSiblings && (
              <span className="inline-flex items-center gap-0.5">
                <button
                  type="button"
                  aria-label="Variante precedente"
                  className="press h-7 w-7 rounded-md hover:bg-ink-800 hover:text-fog-50 disabled:opacity-30"
                  disabled={index <= 0}
                  onClick={() => switchSibling(message.id, -1)}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="tabular-nums">
                  {index + 1}/{total}
                </span>
                <button
                  type="button"
                  aria-label="Variante successiva"
                  className="press h-7 w-7 rounded-md hover:bg-ink-800 hover:text-fog-50 disabled:opacity-30"
                  disabled={index >= total - 1}
                  onClick={() => switchSibling(message.id, 1)}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={() => void fork(message.id)}
              className="press inline-flex h-7 items-center gap-1 rounded-md px-1.5 hover:bg-ink-800 hover:text-neon-violet active:text-neon-violet"
            >
              <GitBranch className="h-3.5 w-3.5" />
              Crea ramo
            </button>
          </div>
        </div>
      </div>
    );
  }

  const usageText = message.usage
    ? `${formatTokens((message.usage.promptTokens ?? 0) + (message.usage.completionTokens ?? 0))} token${message.usage.estimated ? " (stima)" : ""}`
    : null;

  return (
    <div className={cn("group animate-fade-up", streaming && "streaming-caret")}>
      <div className="mb-1 flex items-center gap-2 text-[12px] text-fog-500">
        {message.model && <span className="truncate font-mono text-[12px]">{message.model}</span>}
        {hasSiblings && (
          <span className="inline-flex items-center gap-0.5">
            <button
              type="button"
              aria-label="Variante precedente"
              className="press h-7 w-7 rounded-md hover:bg-ink-800 hover:text-fog-50 disabled:opacity-30"
              disabled={index <= 0}
              onClick={() => switchSibling(message.id, -1)}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="tabular-nums">
              {index + 1}/{total}
            </span>
            <button
              type="button"
              aria-label="Variante successiva"
              className="press h-7 w-7 rounded-md hover:bg-ink-800 hover:text-fog-50 disabled:opacity-30"
              disabled={index >= total - 1}
              onClick={() => switchSibling(message.id, 1)}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </span>
        )}
      </div>
      <Markdown content={message.content} />
      {!streaming && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[12px] text-fog-500">
          <button
            type="button"
            className="press inline-flex h-8 items-center gap-1 rounded-md px-2 hover:bg-ink-800 hover:text-fog-50 active:text-neon-cyan"
            onClick={() => copyText(message.content, () => setCopied(true))}
            onMouseLeave={() => setCopied(false)}
          >
            {copied ? <Check className="h-3.5 w-3.5 text-neon-green" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copiato" : "Copia"}
          </button>
          {isLastAssistant && (
            <button
              type="button"
              disabled={status === "sending"}
              className="press inline-flex h-8 items-center gap-1 rounded-md px-2 hover:bg-ink-800 hover:text-fog-50 active:text-neon-cyan disabled:opacity-40"
              onClick={() => void regenerate(message.id)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Rigenera
            </button>
          )}
          <button
            type="button"
            className="press inline-flex h-8 items-center gap-1 rounded-md px-2 hover:bg-ink-800 hover:text-neon-violet active:text-neon-violet"
            onClick={() => void fork(message.id)}
          >
            <GitBranch className="h-3.5 w-3.5" />
            Crea ramo
          </button>
          {usageText && <span className="ml-auto tabular-nums">{usageText}</span>}
        </div>
      )}
    </div>
  );
}
