import { NextResponse } from "next/server";
import dns from "node:dns/promises";
import net from "node:net";
import { readSession } from "@/lib/session";
import type { Role } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 90;

/**
 * Relay di emergenza per gli ospiti.
 * Alcuni provider non consentono la chiamata diretta dal browser (CORS): in quel
 * caso la richiesta passa di qui. La chiave API viaggia solo nella singola
 * richiesta, non viene mai scritta su disco, nei log o nel database.
 */

interface RelayBody {
  op: "chat" | "models";
  baseUrl: string;
  apiKey: string;
  model?: string;
  messages: { role: Role; content: string }[];
  temperature?: number;
  maxTokens?: number;
  includeUsage?: boolean;
}

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 40;
const rateBuckets = new Map<string, { count: number; startedAt: number }>();

function allow(userId: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(userId);
  if (!bucket || now - bucket.startedAt > WINDOW_MS) {
    rateBuckets.set(userId, { count: 1, startedAt: now });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= MAX_REQUESTS_PER_WINDOW;
}

function isPrivateAddress(address: string): boolean {
  if (net.isIPv4(address)) {
    const [o1, o2] = address.split(".").map(Number);
    if (o1 === 10 || o1 === 127 || o1 === 0) return true;
    if (o1 === 169 && o2 === 254) return true;
    if (o1 === 172 && o2 >= 16 && o2 <= 31) return true;
    if (o1 === 192 && o2 === 168) return true;
    return false;
  }
  const lower = address.toLowerCase();
  if (lower === "::1" || lower === "::") return true;
  if (lower.startsWith("fe80") || lower.startsWith("fc") || lower.startsWith("fd")) return true;
  if (lower.startsWith("::ffff:")) return isPrivateAddress(lower.slice("::ffff:".length));
  return false;
}

async function assertSafeBaseUrl(raw: string): Promise<URL | { error: string }> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { error: "Indirizzo del provider non valido." };
  }
  if (url.protocol !== "https:") return { error: "Il relay accetta solo endpoint HTTPS." };
  if (url.username || url.password) return { error: "Endpoint non valido." };

  const host = url.hostname;
  const literal = net.isIP(host.replace(/^\[|\]$/g, ""));
  try {
    const addresses = literal ? [{ address: host.replace(/^\[|\]$/g, "") }] : await dns.lookup(host, { all: true });
    if (addresses.length === 0) return { error: "Dominio del provider non risolvibile." };
    for (const { address } of addresses) {
      if (isPrivateAddress(address)) return { error: "Endpoint non consentito." };
    }
  } catch {
    return { error: "Dominio del provider non risolvibile." };
  }
  url.pathname = "";
  url.search = "";
  url.hash = "";
  return url;
}

function cleanBody(value: unknown): RelayBody | null {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  if (typeof body.baseUrl !== "string" || typeof body.apiKey !== "string" || !body.apiKey) return null;
  if (body.op !== "chat" && body.op !== "models") return null;

  const messages = Array.isArray(body.messages)
    ? body.messages.filter(
        (m): m is { role: Role; content: string } =>
          Boolean(m) &&
          typeof (m as { role?: unknown }).role === "string" &&
          typeof (m as { content?: unknown }).content === "string",
      )
    : [];

  return {
    op: body.op,
    baseUrl: body.baseUrl,
    apiKey: body.apiKey,
    model: typeof body.model === "string" ? body.model : undefined,
    messages: messages.slice(-200),
    temperature: typeof body.temperature === "number" ? body.temperature : undefined,
    maxTokens: typeof body.maxTokens === "number" ? body.maxTokens : undefined,
    includeUsage: body.includeUsage === true,
  };
}

async function readError(response: Response): Promise<string> {
  try {
    const text = await response.text();
    return text.slice(0, 400);
  } catch {
    return "Nessun dettaglio dal provider.";
  }
}

export async function POST(req: Request) {
  const session = await readSession();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: 401 });
  if (!allow(session.ctx.userId)) {
    return NextResponse.json({ error: "Troppe richieste in un minuto. Riprova tra poco." }, { status: 429 });
  }

  let parsed: RelayBody | null = null;
  try {
    parsed = cleanBody(await req.json());
  } catch {
    parsed = null;
  }
  if (!parsed) return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 });

  const target = await assertSafeBaseUrl(parsed.baseUrl);
  if ("error" in target) return NextResponse.json({ error: target.error }, { status: 400 });

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${parsed.apiKey}`,
  };

  if (parsed.op === "models") {
    try {
      const upstream = await fetch(new URL("/models", target), { headers, cache: "no-store" });
      if (!upstream.ok) return NextResponse.json({ error: await readError(upstream) }, { status: upstream.status });
      const json = (await upstream.json()) as { data?: { id: string }[] };
      const ids = (json.data ?? []).map((m) => m.id).filter(Boolean).sort();
      return NextResponse.json({ models: ids });
    } catch {
      return NextResponse.json({ error: "Provider non raggiungibile dal relay." }, { status: 502 });
    }
  }

  if (!parsed.model || parsed.messages.length === 0) {
    return NextResponse.json({ error: "Modello o messaggi mancanti." }, { status: 400 });
  }

  const payload: Record<string, unknown> = {
    model: parsed.model,
    messages: parsed.messages,
    stream: true,
  };
  if (parsed.includeUsage) payload.stream_options = { include_usage: true };
  if (typeof parsed.temperature === "number") payload.temperature = parsed.temperature;
  if (typeof parsed.maxTokens === "number") payload.max_tokens = parsed.maxTokens;

  try {
    const upstream = await fetch(new URL("/chat/completions", target), {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: req.signal,
    });

    if (!upstream.ok || !upstream.body) {
      // L'errore del provider viene restituito senza dettagli interni; la chiave non compare mai.
      return NextResponse.json({ error: await readError(upstream) }, { status: 502 });
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": upstream.headers.get("content-type") ?? "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (error) {
    if (req.signal.aborted) return new Response(null, { status: 499 });
    return NextResponse.json({ error: "Provider non raggiungibile dal relay." }, { status: 502 });
  }
}
