"use client";

import { useState } from "react";
import { Check, Eye, EyeOff, KeyRound, LoaderCircle, Trash2 } from "lucide-react";
import { CUSTOM_PROVIDER_ID, PROVIDERS } from "@/features/chat/catalog";
import { useChatStore } from "@/features/chat/store";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

/**
 * Gestione delle chiavi API in modalità ospite.
 * Le chiavi restano solo in memoria volatile (8 ore, fino alla chiusura della scheda):
 * non vengono mai scritte nel database, nei log o nel browser.
 */
export function ApiKeyDialog() {
  const open = useChatStore((s) => s.ui.keysOpen);
  const providerId = useChatStore((s) => s.ui.keysProvider);
  const apiKeys = useChatStore((s) => s.apiKeys);
  const setApiKey = useChatStore((s) => s.setApiKey);
  const clearApiKey = useChatStore((s) => s.clearApiKey);
  const closeDialogs = useChatStore((s) => s.closeDialogs);
  const openKeys = useChatStore((s) => s.openKeys);
  const [draft, setDraft] = useState("");
  const [visible, setVisible] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] = useState<{ ok: boolean; text: string } | null>(null);

  const provider = PROVIDERS.find((p) => p.id === providerId) ?? PROVIDERS[0];
  const existing = apiKeys[providerId];
  const baseUrl = providerId === CUSTOM_PROVIDER_ID ? "" : provider.baseUrl;

  const chooseProvider = (id: string) => {
    setDraft("");
    setVerification(null);
    openKeys(id);
  };

  const verify = async (key: string) => {
    const clean = key.trim();
    if (!clean) return;
    setVerifying(true);
    setVerification(null);
    try {
      if (!baseUrl.trim()) {
        setVerification({ ok: false, text: "Configura prima l'indirizzo dell'endpoint nel selettore del modello." });
        return;
      }
      const headers = { Authorization: `Bearer ${clean}` };
      let models: string[] | null = null;
      try {
        const direct = await fetch(`${baseUrl.replace(/\/+$/, "")}/models`, { headers });
        if (direct.ok) models = (((await direct.json()) as { data?: { id: string }[] }).data ?? []).map((m) => m.id);
      } catch {
        models = null;
      }
      if (models === null) {
        const relay = await fetch("/api/llm/relay", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ op: "models", baseUrl, apiKey: clean }),
        });
        const json = (await relay.json()) as { models?: string[]; error?: string };
        if (!relay.ok) throw new Error(json.error || "Verifica non riuscita.");
        models = json.models ?? [];
      }
      setVerification({ ok: true, text: `Chiave valida: ${models.length} modelli disponibili.` });
    } catch (error) {
      setVerification({ ok: false, text: error instanceof Error ? error.message : "Verifica non riuscita." });
    } finally {
      setVerifying(false);
    }
  };

  const save = () => {
    const clean = draft.trim();
    if (!clean) return;
    setApiKey(providerId, clean);
    setDraft("");
    setVisible(false);
    closeDialogs();
  };

  return (
    <Dialog
      open={open}
      onClose={closeDialogs}
      title="Chiavi API"
      description="In modalità ospite le chiavi restano solo nella memoria di questa scheda, per 8 ore. Non vengono mai salvate."
      size="md"
      footer={
        <>
          {existing && (
            <Button variant="danger" onClick={() => clearApiKey(providerId)}>
              <Trash2 className="h-4 w-4" />
              Rimuovi
            </Button>
          )}
          <Button variant="secondary" onClick={() => void verify(draft)} disabled={!draft.trim() || verifying}>
            {verifying ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Verifica
          </Button>
          <Button variant="primary" onClick={save} disabled={!draft.trim()}>
            Salva in memoria
          </Button>
        </>
      }
    >
      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-3" role="tablist" aria-label="Provider">
        {PROVIDERS.map((p) => {
          const active = p.id === providerId;
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => chooseProvider(p.id)}
              className={cn(
                "press flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px]",
                active ? "border-neon-cyan/60 bg-neon-cyan/10 text-fog-50" : "border-line text-fog-300 hover:border-line-strong hover:text-fog-50",
              )}
            >
              {apiKeys[p.id] && <span className="h-1.5 w-1.5 rounded-full bg-neon-green" aria-hidden />}
              {p.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-3">
        <div className="flex items-start gap-2 text-[13px] text-fog-400">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-fog-500" />
          <p>
            {existing
              ? `Chiave attiva per ${provider.label} (termina con ${existing.key.slice(-4)}).`
              : `Nessuna chiave per ${provider.label}.`}
            {provider.docsUrl && (
              <>
                {" "}
                Puoi crearla nella{" "}
                <a href={provider.docsUrl} target="_blank" rel="noopener noreferrer" className="text-neon-cyan underline underline-offset-2">
                  console del provider
                </a>
                .
              </>
            )}
          </p>
        </div>

        <label className="block">
          <span className="mb-1 block text-[13px] text-fog-300">Chiave API</span>
          <span className="relative block">
            <input
              className="field pr-11 font-mono text-[13px]"
              type={visible ? "text" : "password"}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setVerification(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") save();
              }}
              placeholder="sk-..."
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              aria-label={visible ? "Nascondi chiave" : "Mostra chiave"}
              className="press absolute inset-y-0 right-1 my-auto flex h-8 w-8 items-center justify-center rounded-md text-fog-400 hover:text-fog-50"
            >
              {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </span>
        </label>

        {verification && (
          <p className={cn("rounded-lg border px-3 py-2 text-[13px]", verification.ok ? "border-neon-green/40 text-neon-green" : "border-neon-rose/40 text-neon-rose")}>
            {verification.text}
          </p>
        )}
      </div>
    </Dialog>
  );
}
