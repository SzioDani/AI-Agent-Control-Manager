import type { ChatMessage } from "@/lib/types";

/**
 * I messaggi di una conversazione formano un albero: ogni messaggio ha un genitore
 * (parent_id). Il "percorso attivo" è la catena dal primo messaggio fino alla foglia
 * selezionata. Rigenerare una risposta o modificare un messaggio crea un fratello,
 * cioè un ramo alternativo raggiungibile con le frecce.
 */

export function indexById(messages: ChatMessage[]): Map<string, ChatMessage> {
  return new Map(messages.map((m) => [m.id, m]));
}

/** Percorso dal primo messaggio fino a leafId compreso. */
export function buildPath(messages: ChatMessage[], leafId: string | null): ChatMessage[] {
  if (messages.length === 0) return [];
  const byId = indexById(messages);
  const leaf = leafId ? byId.get(leafId) : undefined;
  const target = leaf ?? latestLeaf(messages);
  if (!target) return [];

  const path: ChatMessage[] = [];
  const seen = new Set<string>();
  let cursor: ChatMessage | undefined = target;
  while (cursor && !seen.has(cursor.id)) {
    seen.add(cursor.id);
    path.push(cursor);
    cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
  }
  return path.reverse();
}

export function latestLeaf(messages: ChatMessage[]): ChatMessage | null {
  const parents = new Set(messages.map((m) => m.parentId).filter(Boolean));
  const leaves = messages.filter((m) => !parents.has(m.id));
  if (leaves.length === 0) return null;
  return leaves.reduce((a, b) => (a.createdAt > b.createdAt ? a : b));
}

export function siblingsOf(messages: ChatMessage[], messageId: string): ChatMessage[] {
  const byId = indexById(messages);
  const target = byId.get(messageId);
  if (!target) return [];
  return messages
    .filter((m) => m.parentId === target.parentId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Discendente più recente seguendo sempre l'ultimo figlio. */
export function deepestDescendant(messages: ChatMessage[], messageId: string): ChatMessage {
  const byId = indexById(messages);
  let current = byId.get(messageId);
  const seen = new Set<string>();
  while (current) {
    seen.add(current.id);
    const children = messages
      .filter((m) => m.parentId === current!.id && !seen.has(m.id))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    if (children.length === 0) return current;
    current = children[children.length - 1];
  }
  return byId.get(messageId) as ChatMessage;
}

export function siblingIndex(messages: ChatMessage[], messageId: string): { index: number; total: number } {
  const siblings = siblingsOf(messages, messageId);
  return { index: siblings.findIndex((m) => m.id === messageId), total: siblings.length };
}

/** Foglia alternativa per la freccia: il fratello adiacente e il suo discendente più profondo. */
export function adjacentLeaf(messages: ChatMessage[], messageId: string, direction: -1 | 1): ChatMessage | null {
  const siblings = siblingsOf(messages, messageId);
  const index = siblings.findIndex((m) => m.id === messageId);
  const next = siblings[index + direction];
  if (!next) return null;
  return deepestDescendant(messages, next.id);
}
