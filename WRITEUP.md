# Comrade 🇰🇪 — The Campus Survival Agent That Works When Your Bundles Don't

**Subtitle:** Gemma 4 E2B running 100% on-device, turning your last KSh 800, your missing marks, and your chaotic group chat into a plan — offline, private, and free forever.

**Track:** Edge / On-Device

---

## The Problem Nobody Builds For

Every AI assistant pitched at students shares one fatal assumption: *that the student has internet.*

In a Kenyan university, that assumption breaks exactly when help is needed most. Data bundles run out mid-month — the same week your allowance does. Campus Wi-Fi dies during exam season. And the questions students actually need answered are precisely the ones they'd never send to a cloud server anyway: *"I have 340 bob left until Friday"* and *"here's my group's messy WhatsApp chat."*

Half of university is figuring out how university works. The other half is surviving until the next disbursement. **Comrade** handles both — with zero internet, zero subscriptions, and zero data leaving the laptop.

## What Comrade Does

Comrade is a chat agent with three missions, each one lifted straight from real campus pain:

1. **🍲 Budget Bites** — *"Nina 800 bob hadi Friday."* Comrade computes a safe daily budget (with a 10% emergency buffer), then builds a day-by-day meal plan costed line-by-line against a local market price table — ugali na sukuma from the kibanda, ndengu you cook yourself, eggs at 15 bob. Every day totals within budget, because a tool did the arithmetic, not the LLM.

2. **📋 Bureaucracy Navigator** — *"My mark is missing on the portal. What do I do?"* Comrade retrieves the answer from a student-handbook knowledge base and replies with the exact form (Missing Marks Form AA/07), the exact signature chain (Lecturer → COD → Dean), the office to visit, and the deadline — citing its source. If the handbook doesn't cover it, Comrade says so instead of hallucinating a procedure.

3. **📅 Group-Work Wrangler** — paste a chaotic group chat and Comrade extracts every actionable task as structured `{assignee, task, due_date}` data, flags unassigned work and vague deadlines ("after Thursday" gets flagged, not guessed), renders a clean task table, and generates a downloadable **.ics calendar file** your whole group can import.

All three work in **English, Kiswahili, and Sheng** — because Gemma 4 is multilingual out of the box, and because "niaje comrade" lands differently than "Hello, user."

## How We Used Gemma 4

Gemma 4 isn't a feature of Comrade — it *is* Comrade. We built specifically on three Gemma 4 capabilities:

**1. Native function calling as the agent core.** Every conversation runs through an agent loop: Gemma decides *whether* and *which* of the three tools to call, receives the JSON result, and grounds its answer in it. The system prompt enforces a hard rule — *never answer money or procedure questions without calling the tool first.* Watching E2B autonomously chain "read chat → extract 6 tasks → call `create_schedule` → present validated table" is the demo's best moment.

**2. The E2B edge variant as a deliberate design constraint.** E2B (2.3B effective / 5.1B total parameters, 128K context) fits and runs on an ordinary student laptop via Ollama. We treated its size honestly: a 5B-class model shouldn't be trusted to do arithmetic on someone's last shillings or recall university regulations from pretraining. So the architecture splits the work — **deterministic tools own the facts; Gemma owns the reasoning, judgment, and language.** `plan_budget` does the division and applies the safety buffer; `search_handbook` retrieves the actual procedure text; Gemma turns those facts into warm, specific advice. This is what makes an edge model *reliable*, not just *runnable*.

**3. Native system-role support** for clean persona and language control (English/Kiswahili/Sheng switching is a one-line system prompt change), with Gemma 4's recommended sampling (temp 1.0, top_p 0.95, top_k 64).

## Architecture

```
Browser UI ──► Node server (ZERO npm dependencies) ──► Ollama · gemma4:e2b (local)
                 │  agent loop, max 4 tool rounds
                 ├─ plan_budget       → deterministic math + market_prices.json
                 ├─ search_handbook   → keyword retrieval over handbook/*.md
                 ├─ create_schedule   → task validation → .ics export (client-side)
                 └─ every exchange → logs/agent_traces.jsonl
```

Judges can reproduce in three commands: `ollama pull gemma4:e2b` → `node server.js` → open localhost:3123. No API keys, no npm install, no build step.

Two decisions we'd defend as the *right* technical choices:

- **Zero dependencies.** The entire server is plain Node stdlib. In a 1-day sprint, every dependency is a way to lose an hour; in a student context, it's also the difference between "works on my machine" and "works on every machine in the lab."
- **Bring-your-own-campus design.** The handbook is just markdown files in a folder; prices are one editable JSON file. Any GDG chapter can fork Comrade for their university in ten minutes with zero code changes. The prototype is a foundation, not a demo-day dead end.

**Transparency by default:** every request — including each tool call and its arguments — is appended to `logs/agent_traces.jsonl`. That satisfies the competition's winner-validation requirement (execution logs proving the open-weight Gemma model ran) as a *built-in feature*, not an afterthought.

## Challenges in the Sprint

- **Tool-call reliability at 5B scale.** E2B occasionally answered from memory instead of calling a tool. Fixes: aggressive "ALWAYS call X before Y" language in both the system prompt *and* each tool description, plus server-side validation that repairs malformed arguments rather than crashing the loop.
- **Vague deadlines in real chats.** "I'll do slides after Thursday" isn't a date. Instead of forcing the model to guess, `create_schedule` keeps vague dates as text and *flags them for the group to confirm* — honest beats confident.
- **Keeping it fast on CPU-only laptops.** Non-streaming tool rounds with a capped loop (4 rounds), concise-answer style enforced in the system prompt, and E2B rather than a bigger variant.

## Impact

Comrade's user isn't hypothetical — it's the comrade whose HELB is late, whose bundles died on the 19th, and who just discovered a missing mark the week before graduation clearance. Every design choice (offline, private, free, Sheng-speaking, handbook-swappable) follows from taking that user seriously.

Frontier intelligence used to require a data center. Gemma 4 E2B puts it on a second-hand laptop in a hostel room in Embu — Comrade is what it looks like when that intelligence actually shows up for the student who needs it.

## Links

- **Public code repository:** [GitHub link — attach under Project Links]
- **Clonable demo notebook:** [Kaggle notebook link — attach under Project Links]
- **Demo video/GIF:** in the repo `demo/` folder
- **License:** Apache 2.0 (matching Gemma's open-weight philosophy)

*Word count: ~1,050 — under the 1,500 limit.*
