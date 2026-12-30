import type { Usage } from "@/lib/types";
import type { CatalogModel } from "./catalog";

export interface ApiMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

/** Stima grossolana: circa 4 caratteri per token, 4 token di overhead per messaggio. */
export function estimateTokens(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return Math.max(1, Math.ceil(trimmed.length / 4));
}

export function estimatePromptTokens(messages: ApiMessage[]): number {
  return messages.reduce((sum, m) => sum + estimateTokens(m.content) + 4, 0);
}

const compact = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 0 });

export function formatTokens(count: number): string {
  const abs = Math.abs(count);
  if (abs >= 1_000_000) return `${compact.format(count / 1_000_000)}M`;
  if (abs >= 10_000) return `${compact.format(count / 1_000)}k`;
  return integer.format(count);
}

export function formatCost(usd: number | null): string {
  if (usd === null) return "n/d";
  if (usd === 0) return "$0";
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  if (usd < 1) return `$${usd.toFixed(3)}`;
  return `$${usd.toFixed(2)}`;
}

export function computeCost(usage: Usage, model: CatalogModel | null): number | null {
  if (!model || model.inputPricePerM === null || model.outputPricePerM === null) return null;
  if (usage.promptTokens === null || usage.completionTokens === null) return null;
  return (
    (usage.promptTokens / 1_000_000) * model.inputPricePerM +
    (usage.completionTokens / 1_000_000) * model.outputPricePerM
  );
}

export function emptyUsage(estimated = false): Usage {
  return { promptTokens: null, completionTokens: null, estimated };
}

export function addUsage(a: Usage | null, b: Usage | null): Usage {
  const prompt = (a?.promptTokens ?? 0) + (b?.promptTokens ?? 0);
  const completion = (a?.completionTokens ?? 0) + (b?.completionTokens ?? 0);
  return {
    promptTokens: prompt,
    completionTokens: completion,
    estimated: Boolean(a?.estimated || b?.estimated),
  };
}
