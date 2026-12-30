export type Role = "user" | "assistant" | "system";

/** Token rilevati dal provider. `estimated` è vero quando sono stimati localmente. */
export interface Usage {
  promptTokens: number | null;
  completionTokens: number | null;
  estimated: boolean;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  parentId: string | null;
  role: Role;
  content: string;
  provider: string | null;
  model: string | null;
  usage: Usage | null;
  createdAt: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  provider: string;
  model: string;
  forkedFromId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationDetail {
  conversation: ConversationSummary;
  messages: ChatMessage[];
}

/** Forma standard restituita da tutte le Server Action. */
export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };
