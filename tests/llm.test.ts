import { describe, expect, it } from "vitest";
import { describeLlmError, LlmError, readSseStream } from "@/features/chat/llm";
import { SYSTEM_PROMPT, toPromptMessage } from "@/features/chat/prompt";

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

describe("lettura dello stream SSE", () => {
  it("riunisce i frammenti spezzati su più chunk e legge i token esatti", async () => {
    const deltas: string[] = [];
    let usage: unknown = null;
    await readSseStream(
      streamOf([
        'data: {"choices":[{"delta":{"content":"Ciao"}}]}\n\n',
        'data: {"choices":[{"delta":{"con',
        'tent":" mondo"}}]}\n\ndata: {"choices":[],"usage":{"prompt_tokens":12,"completion_tokens":3}}\n\ndata: [DONE]\n\n',
      ]),
      undefined,
      (text) => deltas.push(text),
      (value) => {
        usage = value;
      },
    );
    expect(deltas.join("")).toBe("Ciao mondo");
    expect(usage).toEqual({ promptTokens: 12, completionTokens: 3, estimated: false });
  });

  it("interrompe la lettura quando il segnale è già annullato", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      readSseStream(streamOf(['data: {"choices":[{"delta":{"content":"x"}}]}']), controller.signal, () => undefined, () => undefined),
    ).rejects.toBeInstanceOf(LlmError);
  });

  it("converte un errore del provider in LlmError", async () => {
    await expect(
      readSseStream(streamOf(['data: {"error":{"message":"quota esaurita"}}']), undefined, () => undefined, () => undefined),
    ).rejects.toMatchObject({ kind: "provider", message: "quota esaurita" });
  });

  it("descrive gli errori sconosciuti senza interrompere l'applicazione", () => {
    expect(describeLlmError(new Error("x"))).toBe("x");
    expect(describeLlmError("boom")).toBe("Errore imprevisto durante la generazione.");
  });
});

describe("prompt di sistema", () => {
  it("è in testa al contesto e salta i messaggi vuoti", () => {
    const result = toPromptMessage([
      { role: "system", content: "ignora" },
      { role: "user", content: "  " },
      { role: "user", content: "ciao" },
    ]);
    expect(result[0]).toEqual({ role: "system", content: SYSTEM_PROMPT });
    expect(result).toHaveLength(2);
  });

  it("vieta le emoji nel tono del modello", () => {
    expect(SYSTEM_PROMPT).toContain("Non usare emoji");
  });
});
