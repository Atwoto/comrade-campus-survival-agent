// Comrade agent tools — executed locally, called by Gemma 4 via native function calling.
// Design rule: the LLM never does arithmetic or retrieval itself; tools return facts,
// Gemma turns facts into advice.

const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "data");
const HANDBOOK_DIR = path.join(DATA_DIR, "handbook");
const PRICES = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "market_prices.json"), "utf8"));

// ---------- Handbook retrieval (tiny keyword scorer, no deps) ----------

const STOPWORDS = new Set(("a an and are as at be by for from has how i in is it of on or that the to was what when where which who will with you your do does my me can").split(" "));

function tokenize(text) {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(w => w && !STOPWORDS.has(w));
}

function loadHandbook() {
  return fs.readdirSync(HANDBOOK_DIR)
    .filter(f => f.endsWith(".md"))
    .map(f => {
      const text = fs.readFileSync(path.join(HANDBOOK_DIR, f), "utf8");
      const title = (text.match(/^#\s*(.+)$/m) || [null, f])[1].trim();
      return { file: f, title, text, tokens: tokenize(text) };
    });
}

const HANDBOOK = loadHandbook();

function searchHandbook({ query }) {
  const qTokens = tokenize(String(query || ""));
  if (!qTokens.length) return { results: [], note: "Empty query." };
  const scored = HANDBOOK.map(doc => {
    let score = 0;
    for (const q of qTokens) {
      for (const t of doc.tokens) {
        if (t === q) score += 3;
        else if (t.startsWith(q) || q.startsWith(t)) score += 1;
      }
      if (doc.title.toLowerCase().includes(q)) score += 10;
    }
    return { doc, score };
  }).filter(s => s.score > 0).sort((a, b) => b.score - a.score).slice(0, 2);

  if (!scored.length) {
    return {
      results: [],
      note: "No handbook document matched. Tell the student honestly that this procedure is not in the knowledge base and suggest they ask the Dean of Students or Academic Registrar."
    };
  }
  return {
    results: scored.map(s => ({ source: s.doc.file, title: s.doc.title, content: s.doc.text })),
    note: "Answer ONLY from this content and cite the source title."
  };
}

// ---------- Budget planner (deterministic math) ----------

function planBudget({ amount_ksh, days, preferences }) {
  const amount = Math.max(0, Number(amount_ksh) || 0);
  const nDays = Math.min(31, Math.max(1, Math.round(Number(days) || 7)));
  if (amount <= 0) return { error: "amount_ksh must be a positive number of Kenya Shillings." };

  const perDay = Math.floor(amount / nDays);
  // Reserve ~10% as a safety buffer, never plan 100% of the money.
  const buffer = Math.round(amount * 0.1);
  const plannable = amount - buffer;
  const perDayPlannable = Math.floor(plannable / nDays);

  return {
    amount_ksh: amount,
    days: nDays,
    per_day_raw: perDay,
    safety_buffer_ksh: buffer,
    per_day_to_plan_with: perDayPlannable,
    preferences: preferences || "none stated",
    market_prices: PRICES,
    tier: perDayPlannable < 100 ? "survival" : perDayPlannable < 250 ? "standard" : "comfortable",
    instructions: "Build a realistic day-by-day meal plan using ONLY these prices. Show the cost of every item, keep each day at or under per_day_to_plan_with, mention the safety buffer, and total each day. Prefer cooking (unga, beans, ndengu, sukuma) over ready meals when the tier is 'survival'."
  };
}

// ---------- Schedule extractor / validator ----------

function createSchedule({ tasks, group_name }) {
  if (!Array.isArray(tasks) || !tasks.length) {
    return { error: "tasks must be a non-empty array of {assignee, task, due_date} objects." };
  }
  const clean = [];
  const problems = [];
  for (const [i, t] of tasks.entries()) {
    const assignee = String(t.assignee || "").trim();
    const task = String(t.task || "").trim();
    let due = String(t.due_date || "").trim();
    if (!task) { problems.push(`Task #${i + 1} has no description — skipped.`); continue; }
    // Normalize to YYYY-MM-DD if parseable; otherwise keep the raw text and flag it.
    const parsed = new Date(due);
    if (due && !isNaN(parsed.getTime())) {
      due = parsed.toISOString().slice(0, 10);
    } else if (due) {
      problems.push(`Task "${task}": due date "${due}" is vague — kept as text, ask the group to confirm.`);
    } else {
      problems.push(`Task "${task}": no due date found in the chat.`);
    }
    clean.push({ assignee: assignee || "UNASSIGNED", task, due_date: due || "TBC" });
  }
  return {
    group_name: group_name || "Group Project",
    tasks: clean,
    problems,
    unassigned_count: clean.filter(t => t.assignee === "UNASSIGNED").length,
    instructions: "Present the tasks as a markdown table (Assignee | Task | Due). List the problems so the group can fix gaps. Remind them the .ics calendar download button appears under this message."
  };
}

// ---------- Tool registry (Ollama/OpenAI function-calling schema) ----------

const TOOL_DEFS = [
  {
    type: "function",
    function: {
      name: "plan_budget",
      description: "Compute a safe daily food budget from a student's remaining money, with current local Kenyan market prices. ALWAYS call this before giving any meal plan or budget advice.",
      parameters: {
        type: "object",
        properties: {
          amount_ksh: { type: "number", description: "Money remaining, in Kenya Shillings" },
          days: { type: "number", description: "Number of days the money must last" },
          preferences: { type: "string", description: "Dietary preferences or dislikes, if any" }
        },
        required: ["amount_ksh", "days"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "search_handbook",
      description: "Search the university student-handbook knowledge base for official procedures (missing marks, exam card, special exams, deferment, HELB, fees, ID replacement, hostels). ALWAYS call this before answering any question about university rules or procedures.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Keywords describing the procedure, e.g. 'missing marks form'" }
        },
        required: ["query"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "create_schedule",
      description: "Validate a list of group-work tasks extracted from a chat and prepare them for a calendar export. Call this AFTER you have read a pasted group chat and extracted every task as {assignee, task, due_date}.",
      parameters: {
        type: "object",
        properties: {
          group_name: { type: "string", description: "Name of the group or project if mentioned" },
          tasks: {
            type: "array",
            description: "Every actionable task found in the chat",
            items: {
              type: "object",
              properties: {
                assignee: { type: "string", description: "Person responsible (empty string if unclear)" },
                task: { type: "string", description: "What must be done" },
                due_date: { type: "string", description: "Deadline as YYYY-MM-DD if stated, else the raw phrase like 'Friday'" }
              },
              required: ["task"]
            }
          }
        },
        required: ["tasks"]
      }
    }
  }
];

const TOOL_IMPL = {
  plan_budget: planBudget,
  search_handbook: searchHandbook,
  create_schedule: createSchedule
};

module.exports = { TOOL_DEFS, TOOL_IMPL };
