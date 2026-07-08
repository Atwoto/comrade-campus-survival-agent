# COMRADE — Hackathon Battle Plan
### Build with Gemma: GDG Embu · "The Campus Survival Guide"

## The One-Liner
**Comrade** is an offline-first campus survival agent for Kenyan university students, powered by
Gemma 4 E2B running **100% on-device** via Ollama — no cloud, no data bundles, no privacy leaks.

## Why This Wins (rubric-mapped)

| Rubric | Weight | How Comrade scores it |
|---|---|---|
| **Gemma Integration** | 30% | Gemma 4 E2B is the *entire* brain: native function calling drives a real agent loop over 3 tools; native system-role support; runs as open weights locally. Every request is trace-logged (`logs/agent_traces.jsonl`) — the exact validation artifact Rule 2.8.4 demands from winners. |
| **Innovation & Impact** | 30% | The local insight: students run out of *data bundles* mid-month. Cloud AI dies; Comrade doesn't. Solves all 3 "idea sparks" from the brief (budget meals, bureaucracy, group-work chaos) in one coherent product, in English / Kiswahili / Sheng. |
| **Functionality** | 20% | Zero-dependency Node server + static web UI. Clone → `ollama pull gemma4:e2b` → `node server.js` → works. Judges can reproduce in 3 commands. |
| **Presentation** | 20% | Tight writeup (<1,500 words), architecture diagram, demo GIF, honest "challenges" section (E2B quirks, tool-call reliability at 5B scale). |

## Track Selection
- **Primary track: Edge / On-Device ($400)** — first prize is the biggest, and "offline, privacy-first inference" is our core identity.
- The writeup deliberately *demonstrates* the other two tracks' themes (function-calling agent, local language & culture) so judges see maximum Gemma-4 surface area.

## Architecture

```
┌──────────────────────────── Laptop (offline) ────────────────────────────┐
│                                                                          │
│  Browser UI (web/)  ──POST /api/chat──►  Node server (server.js)         │
│   · chat + mode chips                     · agent loop (max 4 rounds)    │
│   · EN / SW / Sheng toggle                · trace logger → logs/*.jsonl  │
│   · .ics download                         │                              │
│                                           ▼                              │
│                              Ollama (localhost:11434)                    │
│                              Gemma 4 E2B — open weights, tools,          │
│                              128K ctx, runs on a student laptop          │
│                                           │                              │
│              ┌────────────────────────────┼───────────────────────┐      │
│              ▼                            ▼                       ▼      │
│      plan_budget()               search_handbook()        create_schedule()
│      deterministic math          keyword retrieval over   validates tasks,
│      + market_prices.json        data/handbook/*.md       emits .ics     │
└──────────────────────────────────────────────────────────────────────────┘
```

## The Three Tools (all Gemma 4 native function calling)
1. **`plan_budget`** — "Nina 800 bob hadi Friday" → tool does the per-day math against a
   real Kenyan market price table (`data/market_prices.json`), Gemma writes the meal plan
   (ugali, sukuma, githeri, ndengu…). LLM never does arithmetic — the tool does.
2. **`search_handbook`** — retrieval over a drop-in markdown knowledge base of university
   procedures (missing marks, exam card, deferment, HELB, fee clearance, ID replacement).
   Answers cite the source document. **Any university can replace the folder with their own
   handbook — zero code changes.**
3. **`create_schedule`** — paste a chaotic WhatsApp group-chat export → Gemma extracts
   who-does-what-by-when as structured JSON → tool validates and the UI renders a task
   table + downloadable `.ics` calendar file.

## Submission Checklist (from the competition rules)
- [ ] **Kaggle Writeup** (≤1,500 words, select **Edge / On-Device** track) — `WRITEUP.md` is the draft; paste into Kaggle "New Writeup"
- [ ] **Public code repo** — push this folder to GitHub, public, Apache-2.0 (`LICENSE` included; open-source is mandatory for winners)
- [ ] **Live demo** — attach: (a) the clonable Kaggle notebook (`notebook/comrade-kaggle-demo.ipynb`), and (b) a screen-recording GIF of the local app in `demo/`
- [ ] Attach repo + demo links under Writeup → Attachments → Project Links
- [ ] Team ≤ 5 people, ONE submission per team; submit before the deadline (drafts don't count!)
- [ ] Keep `logs/agent_traces.jsonl` from your demo runs — winners must produce execution logs proving open-weight Gemma ran (Rule 2.8.4)

## Timeline (sprint)
1. **Hour 0–1**: scaffold, pull `gemma4:e2b` (7.2 GB — start immediately) ✅
2. **Hour 1–3**: server + agent loop + tools + handbook data ✅
3. **Hour 3–4**: web UI, language toggle, .ics export ✅
4. **Hour 4–5**: end-to-end testing against live model, fix tool-call quirks
5. **Hour 5–6**: record demo GIF, screenshots, Kaggle notebook, polish writeup, push to GitHub, SUBMIT

## Risks & Mitigations
- **E2B tool-calling reliability** (it's a 5B-class model): few-shot examples in system prompt + strict JSON schema + server-side validation & one retry.
- **Slow on CPU-only laptops**: keep answers short via system prompt; non-streaming tool rounds, streaming final answer optional.
- **Judges can't run locally**: Kaggle notebook clone-and-run path + demo GIF cover them.
