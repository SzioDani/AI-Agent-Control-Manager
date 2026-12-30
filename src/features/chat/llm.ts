/**
 * Client di streaming per endpoint compatibili con l'API OpenAI (Server-Sent Events).
 * Gira nel browser per gli ospiti (chiamata diretta al provider) e, quando serve,
 * attraverso il relay della piattaforma. Il parsing è identico nei due casi.
 */
import type { Usage } from "@/lib/types";
import type { ApiMessage } from "./tokens";

export type LlmErrorKind = "http" | "network" | "aborted" | "provider" | "parse";

export class LlmError extends Error {
  kind: LlmErrorKind;
  status?: number;

  constructor(kind: LlmErrorKind, message: string, status?: number) {
    super(message);
    this.name = "LlmError";
    this.kind = kind;
    this.status = status;
  }
}

export interface StreamOptions {
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: ApiMessage[];
  includeUsage: boolean;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
  onDelta: (text: string) => void;
  onUsage: (usage: Usage) => void;
}

interface StreamChunk {
  choices?: { delta?: { content?: string | null } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number } | null;
  error?: { message?: string } | string;
}

/** Legge un corpo SSE OpenAI-compatible e chiama le callback per ogni frammento. */
export async function readSseStream(
  body: ReadableStream<Uint8Array>,
  signal: AbortSignal | undefined,
  onDelta: (text: string) => void,
  onUsage: (usage: Usage) => void,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;

  const handleLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) return;
    const payload = trimmed.slice(5).trim();
    if (!payload) return;
    if (payload === "[DONE]") {
      finished = true;
      return;
    }
    let chunk: StreamChunk;
    try {
      chunk = JSON.parse(payload) as StreamChunk;
    } catch {
      return;
    }
    if (chunk.error) {
      const message = typeof chunk.error === "string" ? chunk.error : chunk.error?.message ?? "Errore del provider.";
      throw new LlmError("provider", message);
    }
    const text = chunk.choices?.[0]?.delta?.content;
    if (typeof text === "string" && text.length > 0) onDelta(text);
    if (chunk.usage) {
      onUsage({
        promptTokens: chunk.usage.prompt_tokens ?? null,
        completionTokens: chunk.usage.completion_tokens ?? null,
        estimated: false,
      });
    }
  };

  try {
    while (!finished) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => undefined);
        throw new LlmError("aborted", "Generazione interrotta.");
      }
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        handleLine(line);
        if (finished) break;
      }
    }
    if (buffer.trim().startsWith("data:")) handleLine(buffer);
  } finally {
    reader.releaseLock();
  }
}

function buildPayload(options: StreamOptions, includeUsage: boolean): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    model: options.model,
    messages: options.messages,
    stream: true,
  };
  if (includeUsage) payload.stream_options = { include_usage: true };
  if (typeof options.temperature === "number") payload.temperature = options.temperature;
  if (typeof options.maxTokens === "number") payload.max_tokens = options.maxTokens;
  return payload;
}

async function readHttpError(response: Response): Promise<LlmError> {
  let detail = "";
  try {
    const text = await response.text();
    try {
      const json = JSON.parse(text) as { error?: { message?: string } | string };
      detail = typeof json.error === "string" ? json.error : json.error?.message ?? "";
    } catch {
      detail = text;
    }
  } catch {
    detail = "";
  }
  detail = detail.replace(/\s+/g, " ").trim().slice(0, 240);
  if (response.status === 401 || response.status === 403) {
    return new LlmError("http", "Chiave API non valida o senza permessi per questo modello.", response.status);
  }
  if (response.status === 429) {
    return new LlmError("http", "Il provider ha superato il limite di richieste. Attendi qualche istante.", response.status);
  }
  return new LlmError("http", detail || `Il provider ha risposto con errore ${response.status}.`, response.status);
}

/** Chiamata diretta dal browser al provider. */
export async function streamDirect(options: StreamOptions): Promise<void> {
  const url = `${options.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const run = async (includeUsage: boolean) =>
    fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${options.apiKey}`,
      },
      body: JSON.stringify(buildPayload(options, includeUsage)),
      signal: options.signal,
    });

  let response: Response;
  try {
    response = await run(options.includeUsage);
    // Alcuni endpoint rifiutano stream_options: si riprova senza.
    if (response.status === 400 && options.includeUsage) {
      const text = await response.text();
      if (text.includes("stream_options")) {
        response = await run(false);
      } else {
        throw await readHttpError(new Response(text, { status: 400 }));
      }
    }
  } catch (error) {
    if (error instanceof LlmError) throw error;
    if (options.signal?.aborted) throw new LlmError("aborted", "Generazione interrotta.");
    throw new LlmError("network", "Chiamata diretta al provider non riuscita.");
  }

  if (!response.ok) throw await readHttpError(response);
  if (!response.body) throw new LlmError("parse", "Risposta del provider vuota.");
  await readSseStream(response.body, options.signal, options.onDelta, options.onUsage);
}

/** Chiamata attraverso il relay della piattaforma (fallback CORS). */
export async function streamViaRelay(options: StreamOptions): Promise<void> {
  let response: Response;
  try {
    response = await fetch("/api/llm/relay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        op: "chat",
        baseUrl: options.baseUrl,
        apiKey: options.apiKey,
        model: options.model,
        messages: options.messages,
        temperature: options.temperature,
        maxTokens: options.maxTokens,
        includeUsage: options.includeUsage,
      }),
      signal: options.signal,
    });
  } catch (error) {
    if (options.signal?.aborted) throw new LlmError("aborted", "Generazione interrotta.");
    throw new LlmError("network", "Relay della piattaforma non raggiungibile.");
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok) {
    if (response.status === 401) throw new LlmError("http", "Sessione scaduta: ricarica la pagina.", 401);
    if (response.status === 429) throw new LlmError("http", "Troppe richieste. Attendi un minuto.", 429);
    throw new LlmError("http", "Il provider ha rifiutato la richiesta. Controlla modello e chiave API.", response.status);
  }
  if (!response.body || !contentType.includes("text/event-stream")) {
    throw new LlmError("parse", "Formato di risposta non riconosciuto.");
  }
  await readSseStream(response.body, options.signal, options.onDelta, options.onUsage);
}

export function describeLlmError(error: unknown): string {
  if (error instanceof LlmError) return error.message;
  if (error instanceof Error) return error.message;
  return "Errore imprevisto durante la generazione.";
}
