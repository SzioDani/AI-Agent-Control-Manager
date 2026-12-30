"use client";

import { Gauge } from "lucide-react";
import { useChatStore } from "@/features/chat/store";
import { CUSTOM_PROVIDER_ID, findModel, findProvider, resolveModelId } from "@/features/chat/catalog";
import { formatCost, formatTokens } from "@/features/chat/tokens";
import { cn } from "@/lib/utils";
import { Dialog } from "@/components/ui/Dialog";

/**
 * Barra di stato sempre visibile: token usati nella conversazione, contesto
 * residuo del modello attivo e costo stimato. Un tocco apre il dettaglio.
 */
export function TokenStatusBar() {
  const tokens = useChatStore((s) => s.tokens);
  const providerId = useChatStore((s) => s.providerId);
  const modelId = useChatStore((s) => s.modelId);
  const customModel = useChatStore((s) => s.customModel);
  const tokenOpen = useChatStore((s) => s.ui.tokenOpen);
  const toggleTokenPanel = useChatStore((s) => s.toggleTokenPanel);
  const closeDialogs = useChatStore((s) => s.closeDialogs);

  const resolvedModelId = resolveModelId(providerId, modelId, customModel.modelId);
  const model = findModel(providerId, modelId);
  const contextWindow = providerId === CUSTOM_PROVIDER_ID ? customModel.contextWindow : (model?.contextWindow ?? 0);
  const used = tokens.prompt + tokens.completion;
  const contextUsed = tokens.lastPrompt ?? 0;
  const residual = Math.max(0, contextWindow - contextUsed);
  const percent = contextWindow > 0 ? Math.min(100, Math.round((contextUsed / contextWindow) * 100)) : 0;
  const level = percent >= 90 ? "critical" : percent >= 70 ? "warning" : "normal";

  return (
    <>
      <button
        type="button"
        onClick={toggleTokenPanel}
        aria-haspopup="dialog"
        aria-expanded={tokenOpen}
        aria-label="Dettaglio token"
        className={cn(
          "press press-lg flex w-full shrink-0 items-center gap-3 border-t border-line bg-ink-900 px-3 py-1.5 text-left text-[12px] text-fog-400 hover:text-fog-50 sm:px-4",
        )}
      >
        <Gauge className="h-3.5 w-3.5 shrink-0 text-neon-cyan" aria-hidden />
        <span className="tabular-nums">
          Token <span className="text-fog-50">{formatTokens(used)}</span>
          {tokens.estimated && <span className="text-fog-500"> (stima)</span>}
        </span>
        <span className="hidden min-w-0 flex-1 items-center gap-2 sm:flex">
          <span className="h-1 flex-1 overflow-hidden rounded-full bg-ink-700" aria-hidden>
            <span
              className={cn(
                "block h-full rounded-full transition-[width] duration-300",
                level === "critical" && "bg-neon-rose",
                level === "warning" && "bg-neon-amber",
                level === "normal" && "bg-neon-cyan",
              )}
              style={{ width: `${Math.max(percent, contextUsed > 0 ? 2 : 0)}%` }}
            />
          </span>
          <span className="tabular-nums">
            Contesto {percent}% usato
          </span>
        </span>
        <span className="ml-auto shrink-0 tabular-nums sm:ml-0">
          {tokens.cost === null ? "Costo n/d" : `Costo ${formatCost(tokens.cost)}`}
        </span>
      </button>

      <Dialog
        open={tokenOpen}
        onClose={closeDialogs}
        title="Token e costi"
        description="Valori della conversazione corrente, aggiornati dopo ogni risposta."
        size="sm"
      >
        <dl className="divide-y divide-line text-[13px]">
          <Row label="Token inviati al modello" value={formatTokens(tokens.prompt)} />
          <Row label="Token generati" value={formatTokens(tokens.completion)} />
          <Row
            label="Totale conversazione"
            value={
              <span>
                {formatTokens(used)}
                {tokens.estimated && <span className="ml-1 text-fog-500">in parte stimato</span>}
              </span>
            }
          />
          <Row label="Modello attivo" value={resolvedModelId || "Nessuno"} mono />
          <Row label="Finestra di contesto" value={contextWindow ? formatTokens(contextWindow) : "n/d"} />
          <Row label="Contesto utilizzato" value={contextUsed ? `${formatTokens(contextUsed)} (${percent}%)` : "0"} />
          <Row label="Contesto residuo" value={contextWindow ? formatTokens(residual) : "n/d"} />
          <Row label="Costo stimato" value={formatCost(tokens.cost)} />
        </dl>
        <p className="mt-3 text-[12px] leading-5 text-fog-500">
          I token esatti sono quelli riportati dal provider; quando il provider non li fornisce, compare una stima
          calcolata localmente. Il costo usa i prezzi indicativi del catalogo.
        </p>
      </Dialog>
    </>
  );
}

function Row({ label, value, mono = false }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <dt className="text-fog-400">{label}</dt>
      <dd className={cn("text-right text-fog-50 tabular-nums", mono && "font-mono text-[12px]")}>{value}</dd>
    </div>
  );
}
