// Comrade — offline campus survival agent.
// Zero-dependency Node server: serves the web UI and runs a Gemma 4 function-calling
// agent loop against a local Ollama instance. Every exchange is trace-logged to
// logs/agent_traces.jsonl (winner-validation requirement of the hackathon rules).
//
// Run:  ollama pull gemma4:e2b   then   node server.js
// Open: http://localhost:3123

const http = require("http");
const fs = require("fs");
const path = require("path");
const { TOOL_DEFS, TOOL_IMPL } = require("./tools");

const PORT = process.env.PORT || 3123;
const OLLAMA = process.env.OLLAMA_HOST_URL || "http://localhost:11434";
const MODEL = process.env.COMRADE_MODEL || "gemma4:e2b";
const MAX_TOOL_ROUNDS = 4;
const LOG_FILE = path.join(__dirname, "logs", "agent_traces.jsonl");
fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });

// ---------- System prompt ----------

const LANG_NOTES = {
  en: "Reply in clear, friendly English.",
  sw: "Jibu kwa Kiswahili sanifu, rafiki na fupi.",
  sheng: "Reply in casual Kenyan campus Sheng/English mix — friendly, like a comrade, but keep facts accurate."
};

function systemPrompt(lang) {
  return `You are Comrade, an offline campus survival assistant for Kenyan university students, running fully on the student's own laptop (Gemma 4, no internet needed).

${LANG_NOTES[lang] || LANG_NOTES.en}

You have three tools. USE THEM — never guess:
- plan_budget: ALWAYS call before any meal-plan or money advice. Then build the plan strictly from the returned prices, showing per-item costs and daily totals.
- search_handbook: ALWAYS call before answering questions about university procedures. Answer only from the returned content and cite the source title. If nothing is found, say so honestly.
- create_schedule: when the student pastes a group chat, first extract EVERY actionable task as {assignee, task, due_date}, then call this tool with the full list.

Style: warm, practical, concise. Use short paragraphs, bullet lists and markdown tables. You understand Kenyan campus life (HELB, kibanda meals, mess, CATs, comrades). Never invent prices, fees or procedures.`;
}

// ---------- Trace logging ----------

function logTrace(entry) {
  fs.appendFile(LOG_FILE, JSON.stringify({ ts: new Date().toISOString(), model: MODEL, ...entry }) + "\n", () => {});
}

// ---------- Ollama chat + agent loop ----------

async function ollamaChat(messages) {
  const res = await fetch(`${OLLAMA}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      messages,
      tools: TOOL_DEFS,
      stream: false,
      options: { temperature: 1.0, top_p: 0.95, top_k: 64 } // Gemma 4 recommended sampling
    })
  });
  if (!res.ok) throw new Error(`Ollama ${res.status}: ${await res.text()}`);
  return res.json();
}

// Small edge models drift toward the language of the conversation history, so we also
// reinforce the selected language on the latest user turn (server-side copy only).
const LANG_REMINDERS = {
  sw: "\n\n[Muhimu: jibu kwa Kiswahili.]",
  sheng: "\n\n[Important: reply in casual Kenyan campus Sheng/English mix.]",
  en: "\n\n[Important: reply in English.]"
};

async function runAgent(userMessages, lang, onEvent = () => {}) {
  const reinforced = userMessages.map((m, i) =>
    i === userMessages.length - 1 && m.role === "user"
      ? { ...m, content: m.content + (LANG_REMINDERS[lang] || "") }
      : m
  );
  const messages = [{ role: "system", content: systemPrompt(lang) }, ...reinforced];
  const toolCallsMade = [];

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    onEvent({ type: "status", text: round === 0 ? "Gemma is reading your message…" : "Gemma is writing the answer…" });
    const data = await ollamaChat(messages);
    const msg = data.message || {};
    messages.push(msg);

    const calls = msg.tool_calls || [];
    if (!calls.length || round === MAX_TOOL_ROUNDS) {
      return { content: msg.content || "", toolCalls: toolCallsMade, transcript: messages };
    }

    for (const call of calls) {
      const name = call.function?.name;
      let args = call.function?.arguments || {};
      if (typeof args === "string") { try { args = JSON.parse(args); } catch { args = {}; } }
      onEvent({ type: "tool", name });
      const impl = TOOL_IMPL[name];
      let result;
      try {
        result = impl ? impl(args) : { error: `Unknown tool: ${name}` };
      } catch (e) {
        result = { error: `Tool ${name} failed: ${e.message}` };
      }
      toolCallsMade.push({ name, args, result });
      messages.push({ role: "tool", tool_name: name, name, content: JSON.stringify(result) });
    }
  }
}

// ---------- HTTP server ----------

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };

function serveStatic(req, res) {
  const urlPath = req.url.split("?")[0];
  const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const file = path.join(__dirname, "web", path.normalize(rel));
  if (!file.startsWith(path.join(__dirname, "web"))) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream" });
    res.end(buf);
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", c => { body += c; if (body.length > 2e6) req.destroy(); });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/api/chat") {
    // Server-Sent Events: progress updates keep the connection alive through
    // proxies/tunnels (e.g. Cloudflare's ~100s idle timeout) during long CPU inference.
    const started = Date.now();
    res.writeHead(200, {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
      "connection": "keep-alive",
      "x-accel-buffering": "no"
    });
    const send = ev => res.write(`data: ${JSON.stringify(ev)}\n\n`);
    const heartbeat = setInterval(() => res.write(": keepalive\n\n"), 10000);
    try {
      const { messages, lang } = JSON.parse(await readBody(req));
      const out = await runAgent(messages, lang || "en", send);
      logTrace({
        lang, latency_ms: Date.now() - started,
        user: messages[messages.length - 1]?.content,
        tool_calls: out.toolCalls.map(t => ({ name: t.name, args: t.args })),
        reply_preview: (out.content || "").slice(0, 300)
      });
      send({ type: "done", reply: out.content, tool_calls: out.toolCalls });
    } catch (e) {
      logTrace({ error: e.message });
      send({ type: "error", error: e.message });
    } finally {
      clearInterval(heartbeat);
      res.end();
    }
    return;
  }
  if (req.method === "GET" && req.url === "/api/health") {
    try {
      const r = await fetch(`${OLLAMA}/api/tags`);
      const tags = await r.json();
      const hasModel = (tags.models || []).some(m => m.name.startsWith(MODEL.split(":")[0]));
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ollama: true, model: MODEL, model_pulled: hasModel }));
    } catch {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ollama: false, model: MODEL, model_pulled: false }));
    }
    return;
  }
  serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`\n  COMRADE 🇰🇪  — offline campus survival agent`);
  console.log(`  Model: ${MODEL} via ${OLLAMA} (100% local)`);
  console.log(`  Open:  http://localhost:${PORT}`);
  console.log(`  Traces: logs/agent_traces.jsonl\n`);
});
