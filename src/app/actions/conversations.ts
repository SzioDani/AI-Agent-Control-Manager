"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { requireSession } from "@/lib/session";
import type {
  ActionResult,
  ChatMessage,
  ConversationDetail,
  ConversationSummary,
  Role,
  Usage,
} from "@/lib/types";

interface ConversationRow {
  id: string;
  title: string;
  provider: string;
  model: string;
  forked_from_id: string | null;
  created_at: string;
  updated_at: string;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  parent_id: string | null;
  role: Role;
  content: string;
  provider: string | null;
  model: string | null;
  usage: Usage | null;
  created_at: string;
}

const DEFAULT_TITLE = "Nuova conversazione";
const TITLE_MAX_LENGTH = 60;

function describe(error: PostgrestError | null, fallback: string): string {
  if (!error) return fallback;
  if (error.code === "42P01") {
    return "Tabelle del database non trovate: esegui le migrazioni SQL in supabase/migrations.";
  }
  return `${fallback} (${error.message})`;
}

function toSummary(row: ConversationRow): ConversationSummary {
  return {
    id: row.id,
    title: row.title,
    provider: row.provider,
    model: row.model,
    forkedFromId: row.forked_from_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toMessage(row: MessageRow): ChatMessage {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    parentId: row.parent_id,
    role: row.role,
    content: row.content,
    provider: row.provider,
    model: row.model,
    usage: row.usage,
    createdAt: row.created_at,
  };
}

function deriveTitle(content: string): string {
  const firstLine = content.trim().split("\n")[0] ?? "";
  return firstLine.length > TITLE_MAX_LENGTH ? `${firstLine.slice(0, TITLE_MAX_LENGTH)}...` : firstLine;
}

export async function ensureSessionAction(): Promise<ActionResult<{ userId: string }>> {
  const session = await requireSession();
  if (!session.ok) return session;
  return { ok: true, data: { userId: session.ctx.userId } };
}

export async function listConversations(): Promise<ActionResult<ConversationSummary[]>> {
  const session = await requireSession();
  if (!session.ok) return session;

  const { data, error } = await session.ctx.supabase
    .from("conversations")
    .select("id, title, provider, model, forked_from_id, created_at, updated_at")
    .order("updated_at", { ascending: false })
    .limit(200);

  if (error) return { ok: false, error: describe(error, "Impossibile caricare le conversazioni.") };
  return { ok: true, data: (data as ConversationRow[]).map(toSummary) };
}

export async function getConversation(id: string): Promise<ActionResult<ConversationDetail>> {
  const session = await requireSession();
  if (!session.ok) return session;

  const supabase = session.ctx.supabase;
  const [conversationResult, messagesResult] = await Promise.all([
    supabase
      .from("conversations")
      .select("id, title, provider, model, forked_from_id, created_at, updated_at")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("messages")
      .select("id, conversation_id, parent_id, role, content, provider, model, usage, created_at")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true })
      .limit(2000),
  ]);

  if (conversationResult.error) return { ok: false, error: describe(conversationResult.error, "Conversazione non trovata.") };
  if (!conversationResult.data) return { ok: false, error: "Conversazione non trovata." };
  if (messagesResult.error) return { ok: false, error: describe(messagesResult.error, "Impossibile caricare i messaggi.") };

  return {
    ok: true,
    data: {
      conversation: toSummary(conversationResult.data as ConversationRow),
      messages: (messagesResult.data as MessageRow[]).map(toMessage),
    },
  };
}

export async function createConversation(input: {
  provider: string;
  model: string;
  title?: string;
}): Promise<ActionResult<ConversationSummary>> {
  const session = await requireSession();
  if (!session.ok) return session;

  const { data, error } = await session.ctx.supabase
    .from("conversations")
    .insert({
      user_id: session.ctx.userId,
      provider: input.provider,
      model: input.model,
      title: input.title?.trim() || DEFAULT_TITLE,
    })
    .select("id, title, provider, model, forked_from_id, created_at, updated_at")
    .single();

  if (error) return { ok: false, error: describe(error, "Impossibile creare la conversazione.") };
  return { ok: true, data: toSummary(data as ConversationRow) };
}

export async function appendMessage(input: {
  conversationId: string;
  parentId: string | null;
  role: Role;
  content: string;
  provider?: string | null;
  model?: string | null;
  usage?: Usage | null;
}): Promise<ActionResult<ChatMessage>> {
  const session = await requireSession();
  if (!session.ok) return session;

  const supabase = session.ctx.supabase;
  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: input.conversationId,
      user_id: session.ctx.userId,
      parent_id: input.parentId,
      role: input.role,
      content: input.content,
      provider: input.provider ?? null,
      model: input.model ?? null,
      usage: input.usage ?? null,
    })
    .select("id, conversation_id, parent_id, role, content, provider, model, usage, created_at")
    .single();

  if (error) return { ok: false, error: describe(error, "Impossibile salvare il messaggio.") };

  // Il primo messaggio dell'utente dà il titolo alla conversazione; ogni messaggio aggiorna l'ordinamento.
  const patch: { title?: string; updated_at: string } = { updated_at: new Date().toISOString() };
  if (input.role === "user") {
    const current = await supabase.from("conversations").select("title").eq("id", input.conversationId).single();
    if (current.data && current.data.title === DEFAULT_TITLE) {
      patch.title = deriveTitle(input.content) || DEFAULT_TITLE;
    }
  }
  await supabase.from("conversations").update(patch).eq("id", input.conversationId);

  return { ok: true, data: toMessage(data as MessageRow) };
}

/** Percorso dal primo messaggio fino a `messageId` compreso. */
function pathUpTo(messages: MessageRow[], messageId: string): MessageRow[] | null {
  const byId = new Map(messages.map((m) => [m.id, m]));
  const target = byId.get(messageId);
  if (!target) return null;

  const path: MessageRow[] = [];
  let cursor: MessageRow | undefined = target;
  while (cursor) {
    path.push(cursor);
    cursor = cursor.parent_id ? byId.get(cursor.parent_id) : undefined;
  }
  return path.reverse();
}

export async function forkConversation(conversationId: string, messageId: string): Promise<ActionResult<ConversationSummary>> {
  const session = await requireSession();
  if (!session.ok) return session;

  const supabase = session.ctx.supabase;
  const source = await getConversation(conversationId);
  if (!source.ok) return source;

  const rows: MessageRow[] = source.data.messages.map((m) => ({
    id: m.id,
    conversation_id: m.conversationId,
    parent_id: m.parentId,
    role: m.role,
    content: m.content,
    provider: m.provider,
    model: m.model,
    usage: m.usage,
    created_at: m.createdAt,
  }));

  const path = pathUpTo(rows, messageId);
  if (!path) return { ok: false, error: "Messaggio di origine non trovato." };

  const conversation = await supabase
    .from("conversations")
    .insert({
      user_id: session.ctx.userId,
      provider: source.data.conversation.provider,
      model: source.data.conversation.model,
      title: `${source.data.conversation.title} (ramo)`,
      forked_from_id: conversationId,
    })
    .select("id, title, provider, model, forked_from_id, created_at, updated_at")
    .single();
  if (conversation.error) return { ok: false, error: describe(conversation.error, "Impossibile creare il ramo.") };

  // Nuovi ID per i messaggi copiati, mantenendo la catena dei genitori.
  const idMap = new Map<string, string>();
  const copied = path.map((row) => {
    const id = crypto.randomUUID();
    idMap.set(row.id, id);
    return { ...row, id };
  });
  const insertRows = copied.map((row) => ({
    conversation_id: conversation.data.id,
    user_id: session.ctx.userId,
    parent_id: row.parent_id ? idMap.get(row.parent_id) ?? null : null,
    role: row.role,
    content: row.content,
    provider: row.provider,
    model: row.model,
    usage: row.usage,
    created_at: row.created_at,
  }));

  const inserted = await supabase.from("messages").insert(insertRows);
  if (inserted.error) {
    await supabase.from("conversations").delete().eq("id", conversation.data.id);
    return { ok: false, error: describe(inserted.error, "Impossibile copiare i messaggi nel ramo.") };
  }

  return { ok: true, data: toSummary(conversation.data as ConversationRow) };
}

export async function renameConversation(id: string, title: string): Promise<ActionResult<ConversationSummary>> {
  const session = await requireSession();
  if (!session.ok) return session;

  const clean = title.trim().slice(0, TITLE_MAX_LENGTH) || DEFAULT_TITLE;
  const { data, error } = await session.ctx.supabase
    .from("conversations")
    .update({ title: clean })
    .eq("id", id)
    .select("id, title, provider, model, forked_from_id, created_at, updated_at")
    .single();

  if (error) return { ok: false, error: describe(error, "Impossibile rinominare la conversazione.") };
  return { ok: true, data: toSummary(data as ConversationRow) };
}

export async function deleteConversation(id: string): Promise<ActionResult<{ id: string }>> {
  const session = await requireSession();
  if (!session.ok) return session;

  const { error } = await session.ctx.supabase.from("conversations").delete().eq("id", id);
  if (error) return { ok: false, error: describe(error, "Impossibile eliminare la conversazione.") };
  return { ok: true, data: { id } };
}
