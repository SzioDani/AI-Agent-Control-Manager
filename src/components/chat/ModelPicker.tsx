"use client";

import { useState } from "react";
import { Check, ChevronDown, Cpu, TriangleAlert } from "lucide-react";
import { CUSTOM_PROVIDER_ID, PROVIDERS, findModel, findProvider, resolveModelId } from "@/features/chat/catalog";
import { useChatStore } from "@/features/chat/store";import { formatTokens } from "@/features/chat/tokens";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

/** Selettore del modello attivo: provider e modello, con endpoint personalizzato. */
export function ModelPicker() {
  const open = useChatStore((s) => s.ui.modelOpen);
  const openModelPicker = useChatStore((s) => s.openModelPicker);
  const closeDialogs = useChatStore((s) => s.closeDialogs);
  const providerId = useChatStore((s) => s.providerId);
  const modelId = useChatStore((s) => s.modelId);
  const customModel = useChatStore((s) => s.customModel);
  const selectModel = useChatStore((s) => s.selectModel);
  const setCustomModel = useChatStore((s) => s.setCustomModel);
  const [customDraft, setCustomDraft] = useState(customModel);

  const setOpen = (value: boolean) => {
    if (value) openModelPicker();
    else closeDialogs();
  };

  const provider = findProvider(providerId);
  const model = findModel(providerId, modelId);
  const resolvedId = resolveModelId(providerId, modelId, customModel.modelId);
  const label = providerId === CUSTOM_PROVIDER_ID ? resolvedId || "Endpoint personalizzato" : ((model?.label ?? resolvedId) || "Seleziona modello");

  const applyCustom = () => {
    setCustomModel({
      baseUrl: customDraft.baseUrl.trim(),
      modelId: customDraft.modelId.trim(),
      contextWindow: Math.max(1024, Number(customDraft.contextWindow) || 128_000),
    });
    setOpen(false);
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="max-w-[44vw] sm:max-w-xs"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setCustomDraft(customModel);
          setOpen(true);
        }}
      >
        <Cpu className="h-3.5 w-3.5 text-neon-cyan" />
        <span className="truncate">{label}</span>
        <ChevronDown className="h-3.5 w-3.5 text-fog-500" />
      </Button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Modello attivo"
        description="Il modello risponde alle tue domande. Puoi cambiarlo in qualsiasi momento."
        size="md"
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
                onClick={() => {
                  if (p.id !== CUSTOM_PROVIDER_ID) selectModel(p.id, p.id === providerId ? modelId : p.models[0]?.id ?? "");
                  else selectModel(p.id, "");
                }}
                className={cn(
                  "press shrink-0 rounded-full border px-3 py-1.5 text-[13px]",
                  active
                    ? "border-neon-cyan/60 bg-neon-cyan/10 text-fog-50"
                    : "border-line text-fog-300 hover:border-line-strong hover:text-fog-50",
                )}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {providerId === CUSTOM_PROVIDER_ID ? (
          <div className="space-y-3">
            <p className="text-[13px] text-fog-400">
              Qualsiasi endpoint compatibile con l&apos;API OpenAI (indirizzo che termina con /v1).
            </p>
            <label className="block">
              <span className="mb-1 block text-[13px] text-fog-300">Indirizzo base</span>
              <input
                className="field font-mono text-[13px]"
                value={customDraft.baseUrl}
                onChange={(e) => setCustomDraft({ ...customDraft, baseUrl: e.target.value })}
                placeholder="https://api.esempio.com/v1"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                inputMode="url"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[13px] text-fog-300">ID del modello</span>
              <input
                className="field font-mono text-[13px]"
                value={customDraft.modelId}
                onChange={(e) => setCustomDraft({ ...customDraft, modelId: e.target.value })}
                placeholder="nome-modello"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[13px] text-fog-300">Finestra di contesto (token)</span>
              <input
                className="field text-[13px]"
                type="number"
                inputMode="numeric"
                min={1024}
                step={1024}
                value={customDraft.contextWindow}
                onChange={(e) => setCustomDraft({ ...customDraft, contextWindow: Number(e.target.value) })}
              />
            </label>
            <Button variant="primary" className="w-full" onClick={applyCustom}>
              Usa questo endpoint
            </Button>
          </div>
        ) : provider.models.length === 0 ? (
          <div className="space-y-3">
            <p className="text-[13px] text-fog-400">
              Inserisci l&apos;identificatore del modello esattamente come compare nella documentazione del provider.
            </p>
            <label className="block">
              <span className="mb-1 block text-[13px] text-fog-300">ID del modello</span>
              <input
                className="field font-mono text-[13px]"
                defaultValue={modelId}
                key={`${providerId}-${modelId}`}
                onBlur={(e) => selectModel(providerId, e.target.value.trim())}
                placeholder="provider/nome-modello"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            </label>
            <Button variant="primary" className="w-full" onClick={() => setOpen(false)}>
              Fatto
            </Button>
          </div>
        ) : (
          <ul className="space-y-1" role="listbox" aria-label="Modelli">
            {provider.models.map((m) => {
              const active = m.id === modelId;
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      selectModel(providerId, m.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "press flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left",
                      active ? "border-neon-cyan/50 bg-neon-cyan/10" : "border-transparent hover:bg-ink-800 active:bg-ink-700",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] text-fog-50">{m.label}</span>
                      <span className="block truncate font-mono text-[12px] text-fog-500">{m.id}</span>
                    </span>
                    <span className="shrink-0 text-right text-[12px] text-fog-400">
                      <span className="block">Contesto {formatTokens(m.contextWindow)}</span>
                      <span className="block">
                        {m.inputPricePerM === null ? "Prezzo n/d" : `$${m.inputPricePerM} / $${m.outputPricePerM} per 1M`}
                      </span>
                    </span>
                    <Check className={cn("h-4 w-4 shrink-0", active ? "text-neon-cyan" : "opacity-0")} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <p className="mt-3 flex items-start gap-2 text-[12px] text-fog-500">
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neon-amber" />
          I prezzi sono indicativi e si riferiscono ai token inviati e generati. Il costo effettivo dipende dal provider.
        </p>
      </Dialog>
    </>
  );
}
