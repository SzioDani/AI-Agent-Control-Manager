"use client";

import { useCallback, useEffect, useRef } from "react";
import { CircleAlert, Info, Check, X } from "lucide-react";
import { useChatStore } from "@/features/chat/store";
import { cn } from "@/lib/utils";

export function ToastHost() {
  const notice = useChatStore((s) => s.notice);
  const dismiss = useChatStore((s) => s.dismissNotice);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!notice) return;
    const duration = notice.tone === "error" ? 9000 : 5000;
    timer.current = setTimeout(() => dismiss(notice.id), duration);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [notice, dismiss]);

  if (!notice) return null;

  const Icon = notice.tone === "error" ? CircleAlert : notice.tone === "success" ? Check : Info;

  return (
    <div
      key={notice.id}
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--composer-h,88px)+env(safe-area-inset-bottom)+12px)] z-40 flex animate-fade-up justify-center px-4"
    >
      <div
        className={cn(
          "surface-raised pointer-events-auto flex max-w-xl items-start gap-2 rounded-xl px-3.5 py-2.5 text-[13px] text-fog-50 shadow-panel",
          notice.tone === "error" && "border-neon-rose/40",
          notice.tone === "success" && "border-neon-green/40",
        )}
      >
        <Icon
          className={cn(
            "mt-0.5 h-4 w-4 shrink-0",
            notice.tone === "error" && "text-neon-rose",
            notice.tone === "success" && "text-neon-green",
            notice.tone === "info" && "text-neon-cyan",
          )}
        />
        <span className="min-w-0 break-words">{notice.text}</span>
        <button
          type="button"
          onClick={() => dismiss(notice.id)}
          className="press -mr-1 ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-fog-400 hover:bg-ink-700 hover:text-fog-50"
          aria-label="Chiudi avviso"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/**
 * Pubblica l'altezza del composer in una variabile CSS, così gli avvisi
 * compaiono sopra di esso anche quando la tastiera virtuale è aperta.
 */
export function useComposerHeight<T extends HTMLElement>() {
  const observer = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    return () => observer.current?.disconnect();
  }, []);

  return useCallback((node: T | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!node) return;
    const update = () => {
      document.documentElement.style.setProperty("--composer-h", `${node.offsetHeight}px`);
    };
    update();
    if (typeof ResizeObserver !== "undefined") {
      observer.current = new ResizeObserver(update);
      observer.current.observe(node);
    }
  }, []);
}
