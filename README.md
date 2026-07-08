# COMRADE 🇰🇪 — Your Offline Campus Survival Agent

**Built for the "Build with Gemma: GDG Embu" hackathon · Edge / On-Device track**

University life in Kenya has a hidden tax: *data bundles*. Every cloud AI assistant dies the
moment your bundles run out — which is exactly when you're broke, hungry, and trying to figure
out which office handles your missing marks. **Comrade** is a campus survival agent powered by
**Gemma 4 E2B running 100% on your own laptop** via Ollama. No internet after setup. No
subscriptions. And your money problems and group chats **never leave your machine**.

![Comrade demo](demo/comrade-demo.gif)

## What it does

| Mission | What happens | Gemma 4 feature used |
|---|---|---|
| 🍲 **Budget Bites** | "Nina 800 bob till Friday" → day-by-day meal plan costed against real local market prices (ugali, sukuma, ndengu, kibanda meals) | Native **function calling** → `plan_budget` does the math; Gemma writes the plan |
| 📋 **Bureaucracy Navigator** | "My mark is missing, what do I do?" → the exact form, signatures, offices and deadlines, cited from the student handbook | Function calling → `search_handbook` retrieval; grounded, cited answers |
| 📅 **Group-Work Wrangler** | Paste a chaotic WhatsApp group chat → clean who-does-what-by-when table + downloadable **.ics calendar file** | Structured extraction → `create_schedule` validates and exports |

Works in **English, Kiswahili, and Sheng** (Gemma 4 is multilingual out of the box).

## Why on-device matters here
- **Offline**: campus Wi-Fi is flaky and bundles are precious. After the one-time model pull, Comrade needs zero internet.
- **Private**: your remaining KSh 340 and your group's messy chat are nobody's business. Nothing is ever uploaded.
- **Free forever**: no API keys, no billing. Gemma 4 E2B (2.3B effective params, 128K context) runs on an ordinary student laptop.

## Quick start (3 commands)

```bash
# 1. Get the model (one-time, ~7 GB) — needs Ollama installed: https://ollama.com
ollama pull gemma4:e2b

# 2. Clone and run (zero npm dependencies — plain Node 18+)
git clone <this-repo> && cd comrade
node server.js

# 3. Open http://localhost:3123 and say "Niaje!"
```

Optional env vars: `COMRADE_MODEL` (default `gemma4:e2b` — try `gemma4:e4b` if you have RAM to spare), `PORT`, `OLLAMA_HOST_URL`.

## Architecture

```
Browser UI ──► Node server (zero deps) ──► Ollama · Gemma 4 E2B (local, open weights)
                    │    agent loop: model decides → calls tool → sees result → answers
                    ├── plan_budget        deterministic math + data/market_prices.json
                    ├── search_handbook    keyword retrieval over data/handbook/*.md
                    └── create_schedule    task validation → .ics calendar export
                    └── every exchange appended to logs/agent_traces.jsonl
```

Design principle: **the LLM never does arithmetic or recalls procedures from memory.**
Tools return facts; Gemma turns facts into advice. That's what makes a 5B-class edge model
reliable enough to trust with your last 500 bob.

## Bring your own campus
The handbook knowledge base is just markdown files in `data/handbook/`. Any GDG chapter or
university can drop in their own student handbook and prices in `data/market_prices.json` —
**zero code changes**. Comrade ships with a curated sample covering the procedures Kenyan
students ask about most (missing marks, exam cards, special exams, deferment, HELB, fees,
ID replacement, hostels). Verify details against your own university's current rules.

## Agent traces (validation)
Every request — including each tool call Gemma makes and its arguments — is appended to
`logs/agent_traces.jsonl`, providing verifiable evidence that the open-weight Gemma 4 model
performed the work locally (per the hackathon's winner-validation requirement).

## Project layout
```
server.js            zero-dependency Node server + Gemma 4 agent loop
tools.js             the three tools + their function-calling schemas
web/                 chat UI (vanilla HTML/CSS/JS, markdown rendering, .ics export)
data/handbook/       drop-in university procedures knowledge base (markdown)
data/market_prices.json  editable local price table
notebook/            clonable Kaggle notebook demo
logs/                agent_traces.jsonl (created at runtime)
```

## Troubleshooting: "Failed to load CLIP model" on Windows
If your Windows username contains non-ASCII characters (emoji, accents, CJK), llama.cpp cannot
open model files under `C:\Users\<name>\.ollama\models` and Gemma fails to load. Fix: point
Ollama at an ASCII-only folder — open the Ollama app → **Settings → Model location** → e.g.
`C:\ollama-models` (or set the `OLLAMA_MODELS` environment variable if you run `ollama serve`
directly), then move the contents of `.ollama\models` there and restart Ollama.

## License
Apache 2.0 — same spirit as Gemma's open weights. See [LICENSE](LICENSE).
