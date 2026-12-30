#!/usr/bin/env node
/**
 * Provider finto compatibile con l'API OpenAI, per provare l'interfaccia senza chiavi API.
 * Avvio: npm run mock   (ascolta su http://localhost:3101/v1)
 * Nell'app scegli "Endpoint personalizzato", indirizzo http://localhost:3101/v1,
 * qualsiasi ID modello e qualsiasi chiave.
 */
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_PORT ?? 3101);
const REPLY =
  "Ecco una risposta di prova generata dal provider locale.\n\n" +
  "- Il testo arriva in **streaming**, frammento dopo frammento.\n" +
  "- La barra dei token si aggiorna con i valori riportati dal provider.\n" +
  "- Puoi interrompere, rigenerare o creare un ramo da questo messaggio.\n\n" +
  "```js\nconst saluto = 'Hello from mock';\nconsole.log(saluto);\n```";

function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "authorization, content-type");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
}

const server = createServer((req, res) => {
  cors(res);
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }
  if (req.url === "/v1/models" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ object: "list", data: [{ id: "mock-model", object: "model" }] }));
    return;
  }
  if (req.url === "/v1/chat/completions" && req.method === "POST") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      let wantsUsage = false;
      let prompt = "";
      try {
        const json = JSON.parse(body);
        wantsUsage = Boolean(json.stream_options?.include_usage);
        prompt = JSON.stringify(json.messages ?? "");
      } catch {
        wantsUsage = false;
      }
      const words = REPLY.match(/\S+|\s+/g) ?? [];
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
      let index = 0;
      const tick = () => {
        if (index < words.length) {
          const piece = words[index];
          index += 1;
          res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`);
          setTimeout(tick, 25);
        } else {
          if (wantsUsage) {
            res.write(
              `data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: Math.ceil(prompt.length / 4), completion_tokens: 48 } })}\n\n`,
            );
          }
          res.write("data: [DONE]\n\n");
          res.end();
        }
      };
      tick();
    });
    return;
  }
  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: { message: "Not found" } }));
});

server.listen(PORT, () => {
  console.log(`Provider finto attivo su http://localhost:${PORT}/v1`);
});
