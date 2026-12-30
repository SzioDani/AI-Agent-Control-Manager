"use client";

import { useEffect, useState } from "react";
import { useChatStore } from "@/features/chat/store";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

/** Finestre di conferma per eliminazione e rinomina di una conversazione. */
export function ConversationDialogs() {
  const confirmDeleteId = useChatStore((s) => s.ui.confirmDeleteId);
  const renameId = useChatStore((s) => s.ui.renameId);
  const conversations = useChatStore((s) => s.conversations);
  const commitRemove = useChatStore((s) => s.commitRemove);
  const commitRename = useChatStore((s) => s.commitRename);
  const closeDialogs = useChatStore((s) => s.closeDialogs);
  const [title, setTitle] = useState("");

  const renameTarget = conversations.find((c) => c.id === renameId);

  useEffect(() => {
    if (renameTarget) setTitle(renameTarget.title);
  }, [renameTarget]);

  return (
    <>
      <Dialog
        open={Boolean(confirmDeleteId)}
        onClose={closeDialogs}
        title="Eliminare la conversazione?"
        description="I messaggi e i rami collegati verranno rimossi in modo definitivo."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={closeDialogs}>
              Annulla
            </Button>
            <Button variant="primary" className="bg-neon-rose text-ink-950 hover:bg-[#ff8a9c] active:bg-[#ffa3b1]" onClick={() => void commitRemove()}>
              Elimina
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-fog-400">Questa azione non può essere annullata.</p>
      </Dialog>

      <Dialog
        open={Boolean(renameId)}
        onClose={closeDialogs}
        title="Rinomina conversazione"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={closeDialogs}>
              Annulla
            </Button>
            <Button variant="primary" disabled={!title.trim()} onClick={() => void commitRename(title)}>
              Salva
            </Button>
          </>
        }
      >
        <input
          className="field text-[15px]"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && title.trim()) void commitRename(title);
          }}
          maxLength={60}
          aria-label="Titolo della conversazione"
          autoFocus
        />
      </Dialog>
    </>
  );
}
