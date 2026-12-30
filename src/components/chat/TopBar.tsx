"use client";

import { Command, Menu } from "lucide-react";
import { useChatStore } from "@/features/chat/store";
import { IconButton } from "@/components/ui/Button";
import { ModelPicker } from "./ModelPicker";

export function TopBar({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  const title = useChatStore((s) => s.conversations.find((c) => c.id === s.activeId)?.title ?? "Nuova conversazione");
  const openPalette = useChatStore((s) => s.openPalette);

  return (
    <header className="z-20 flex shrink-0 items-center gap-1 border-b border-line bg-ink-950/80 px-2 pt-[calc(env(safe-area-inset-top)+6px)] pb-2 backdrop-blur sm:px-4">
      <IconButton label="Apri barra laterale" className="lg:hidden" onClick={onOpenSidebar}>
        <Menu className="h-5 w-5" />
      </IconButton>
      <div className="min-w-0 flex-1 px-1">
        <h1 className="truncate text-[14px] font-medium text-fog-50 sm:text-[15px]">{title}</h1>
      </div>
      <ModelPicker />
      <IconButton label="Comandi rapidi" onClick={openPalette}>
        <Command className="h-4 w-4" />
      </IconButton>
    </header>
  );
}
