import { describe, expect, it } from "vitest";
import { estimatePromptTokens, estimateTokens, formatCost, formatTokens, computeCost, addUsage } from "@/features/chat/tokens";

describe("token", () => {
  it("stima i token dal testo e aggiunge l'overhead per messaggio", () => {
    expect(estimateTokens("")).toBe(0);
    expect(estimateTokens("abcd")).toBe(1);
    expect(estimateTokens("a".repeat(400))).toBe(100);
    expect(estimatePromptTokens([{ role: "user", content: "a".repeat(40) }, { role: "assistant", content: "b".repeat(40) }])).toBe(28);
  });

  it("formatta i numeri in forma compatta", () => {
    expect(formatTokens(840)).toBe("840");
    expect(formatTokens(12_400)).toBe("12,4k");
    expect(formatTokens(1_500_000)).toBe("1,5M");
  });

  it("formatta i costi con la precisione adatta", () => {
    expect(formatCost(null)).toBe("n/d");
    expect(formatCost(0)).toBe("$0");
    expect(formatCost(0.00214)).toBe("$0.0021");
    expect(formatCost(0.4567)).toBe("$0.457");
    expect(formatCost(12.5)).toBe("$12.50");
  });

  it("calcola il costo dai prezzi per milione", () => {
    const model = { id: "x", label: "X", contextWindow: 1, inputPricePerM: 1, outputPricePerM: 2 };
    expect(computeCost({ promptTokens: 1_000_000, completionTokens: 500_000, estimated: false }, model)).toBeCloseTo(2);
    expect(computeCost({ promptTokens: 1_000_000, completionTokens: 500_000, estimated: false }, null)).toBeNull();
    expect(computeCost({ promptTokens: null, completionTokens: 1, estimated: true }, model)).toBeNull();
  });

  it("somma i utilizzi e conserva il flag di stima", () => {
    expect(addUsage({ promptTokens: 10, completionTokens: 5, estimated: false }, { promptTokens: 1, completionTokens: 1, estimated: true })).toEqual({
      promptTokens: 11,
      completionTokens: 6,
      estimated: true,
    });
    expect(addUsage(null, null)).toEqual({ promptTokens: 0, completionTokens: 0, estimated: false });
  });
});
