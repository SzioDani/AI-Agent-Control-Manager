import { describe, expect, it } from "vitest";
import { adjacentLeaf, buildPath, deepestDescendant, latestLeaf, siblingIndex, siblingsOf } from "@/features/chat/tree";
import type { ChatMessage } from "@/lib/types";

let counter = 0;
function message(parentId: string | null, content = "", role: ChatMessage["role"] = "user"): ChatMessage {
  counter += 1;
  return {
    id: `m${counter}`,
    conversationId: "c1",
    parentId,
    role,
    content,
    provider: null,
    model: null,
    usage: null,
    createdAt: new Date(2026, 0, 1, 0, 0, counter).toISOString(),
  };
}

describe("albero dei messaggi", () => {
  it("restituisce il percorso dalla radice alla foglia", () => {
    const root = message(null, "a");
    const reply = message(root.id, "b", "assistant");
    const followUp = message(reply.id, "c");
    const list = [followUp, root, reply];

    expect(buildPath(list, followUp.id).map((m) => m.id)).toEqual([root.id, reply.id, followUp.id]);
  });

  it("senza foglia indicata sceglie la foglia più recente", () => {
    const root = message(null, "a");
    const first = message(root.id, "1", "assistant");
    const second = message(root.id, "2", "assistant");
    expect(latestLeaf([root, first, second])?.id).toBe(second.id);
    expect(buildPath([root, first, second], null).map((m) => m.id)).toEqual([root.id, second.id]);
  });

  it("riconosce i fratelli e la loro posizione", () => {
    const root = message(null);
    const a = message(root.id, "a", "assistant");
    const b = message(root.id, "b", "assistant");
    expect(siblingsOf([root, a, b], a.id).map((m) => m.id)).toEqual([a.id, b.id]);
    expect(siblingIndex([root, a, b], b.id)).toEqual({ index: 1, total: 2 });
  });

  it("le frecce portano al fratello adiacente e al suo discendente più profondo", () => {
    const root = message(null);
    const first = message(root.id, "prima", "assistant");
    const second = message(root.id, "seconda", "assistant");
    const child = message(second.id, "approfondimento", "user");
    const list = [root, first, second, child];

    expect(adjacentLeaf(list, first.id, 1)?.id).toBe(child.id);
    expect(adjacentLeaf(list, second.id, -1)?.id).toBe(first.id);
    expect(adjacentLeaf(list, first.id, -1)).toBeNull();
    expect(deepestDescendant(list, second.id).id).toBe(child.id);
  });

  it("interrompe un ciclo corrotto senza bloccarsi", () => {
    const a = message(null);
    const b = message(a.id);
    a.parentId = b.id;
    const path = buildPath([a, b], a.id);
    expect(path.length).toBe(2);
  });
});
