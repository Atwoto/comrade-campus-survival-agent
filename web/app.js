// Comrade web UI — talks only to the local server, which talks only to local Ollama.

const chatEl = document.getElementById("chat");
const inputEl = document.getElementById("input");
const sendBtn = document.getElementById("send");
const statusEl = document.getElementById("status");
const langEl = document.getElementById("lang");
const welcomeEl = document.getElementById("welcome");

let history = []; // {role, content} — user/assistant turns only

// ---------- Health check ----------
async function checkHealth() {
  try {
    const r = await fetch("/api/health").then(r => r.json());
    if (r.ollama && r.model_pulled) {
      statusEl.textContent = `● ${r.model} · local`;
      statusEl.className = "status online";
    } else if (r.ollama) {
      statusEl.textContent = `model not pulled — run: ollama pull ${r.model}`;
      statusEl.className = "status offline";
    } else {
      statusEl.textContent = "Ollama not running";
      statusEl.className = "status offline";
    }
  } catch {
    statusEl.textContent = "server unreachable";
    statusEl.className = "status offline";
  }
}
checkHealth();
setInterval(checkHealth, 15000);

// ---------- Tiny markdown renderer (headings, bold, italics, code, lists, tables) ----------
function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function inline(s) {
  return s
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}
function renderMarkdown(md) {
  const lines = escapeHtml(md).split("\n");
  let html = "", inUl = false, inOl = false, tableBuf = [];

  const flushLists = () => {
    if (inUl) { html += "</ul>"; inUl = false; }
    if (inOl) { html += "</ol>"; inOl = false; }
  };
  const flushTable = () => {
    if (!tableBuf.length) return;
    const rows = tableBuf.filter(r => !/^\s*\|[\s:|-]+\|\s*$/.test(r));
    html += "<table>";
    rows.forEach((row, i) => {
      const cells = row.trim().replace(/^\||\|$/g, "").split("|").map(c => inline(c.trim()));
      const tag = i === 0 ? "th" : "td";
      html += "<tr>" + cells.map(c => `<${tag}>${c}</${tag}>`).join("") + "</tr>";
    });
    html += "</table>";
    tableBuf = [];
  };

  for (const line of lines) {
    if (/^\s*\|.*\|\s*$/.test(line)) { flushLists(); tableBuf.push(line); continue; }
    flushTable();
    const h = line.match(/^(#{1,3})\s+(.*)/);
    if (h) { flushLists(); html += `<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`; continue; }
    if (/^\s*[-*]\s+/.test(line)) {
      if (!inUl) { flushLists(); html += "<ul>"; inUl = true; }
      html += `<li>${inline(line.replace(/^\s*[-*]\s+/, ""))}</li>`; continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      if (!inOl) { flushLists(); html += "<ol>"; inOl = true; }
      html += `<li>${inline(line.replace(/^\s*\d+[.)]\s+/, ""))}</li>`; continue;
    }
    flushLists();
    if (line.trim()) html += `<p>${inline(line)}</p>`;
  }
  flushLists(); flushTable();
  return html;
}

// ---------- .ics generation from create_schedule tool results ----------
function toIcs(schedule) {
  const pad = n => String(n).padStart(2, "0");
  const stamp = d => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
  let ics = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Comrade//Gemma4//EN\r\n";
  for (const t of schedule.tasks) {
    const d = new Date(t.due_date);
    if (isNaN(d.getTime())) continue;
    d.setHours(9, 0, 0);
    ics += "BEGIN:VEVENT\r\n";
    ics += `UID:${Math.random().toString(36).slice(2)}@comrade\r\n`;
    ics += `DTSTAMP:${stamp(new Date())}\r\n`;
    ics += `DTSTART:${stamp(d)}\r\n`;
    ics += `SUMMARY:${(t.assignee !== "UNASSIGNED" ? t.assignee + ": " : "") + t.task}\r\n`;
    ics += `DESCRIPTION:${schedule.group_name} — extracted by Comrade (Gemma 4, offline)\r\n`;
    ics += "END:VEVENT\r\n";
  }
  ics += "END:VCALENDAR\r\n";
  return ics;
}

function addIcsButton(container, schedule) {
  const datedTasks = schedule.tasks.filter(t => !isNaN(new Date(t.due_date).getTime()));
  if (!datedTasks.length) return;
  const btn = document.createElement("button");
  btn.className = "ics-btn";
  btn.textContent = `📅 Download calendar (${datedTasks.length} deadline${datedTasks.length > 1 ? "s" : ""})`;
  btn.onclick = () => {
    const blob = new Blob([toIcs(schedule)], { type: "text/calendar" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "comrade-group-plan.ics";
    a.click();
  };
  container.appendChild(btn);
}

// ---------- Chat flow ----------
function addMsg(role, html, cls = "") {
  const div = document.createElement("div");
  div.className = `msg ${role} ${cls}`.trim();
  if (role === "user") div.textContent = html; else div.innerHTML = html;
  chatEl.appendChild(div);
  div.scrollIntoView({ behavior: "smooth", block: "end" });
  return div;
}

const THINKING = ["Comrade is thinking…", "Consulting the tools…", "Crunching it locally — no bundles used…"];

async function send(text) {
  if (!text.trim()) return;
  welcomeEl.style.display = "none";
  addMsg("user", text);
  history.push({ role: "user", content: text });
  inputEl.value = "";
  sendBtn.disabled = true;
  const thinkingEl = addMsg("bot", THINKING[Math.floor(Math.random() * THINKING.length)], "thinking");

  try {
    const resp = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages: history, lang: langEl.value })
    });

    // Read the SSE stream: status/tool events update the thinking bubble live,
    // the final "done" event carries the reply.
    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buf = "", r = null;
    const toolsSeen = [];
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf("\n\n")) >= 0) {
        const chunk = buf.slice(0, idx); buf = buf.slice(idx + 2);
        const line = chunk.split("\n").find(l => l.startsWith("data: "));
        if (!line) continue;
        const ev = JSON.parse(line.slice(6));
        if (ev.type === "status") thinkingEl.textContent = ev.text + (toolsSeen.length ? ` (used: ${toolsSeen.join(", ")})` : "");
        if (ev.type === "tool") { toolsSeen.push(ev.name); thinkingEl.textContent = `⚙ Using tool: ${ev.name}…`; }
        if (ev.type === "done" || ev.type === "error") r = ev;
      }
    }

    thinkingEl.remove();
    if (!r || r.type === "error") {
      addMsg("bot", `<p>⚠️ ${escapeHtml(r?.error || "The connection dropped before the answer finished.")}</p><p>Is Ollama running? Try <code>ollama serve</code> and <code>ollama pull gemma4:e2b</code>.</p>`);
      return;
    }

    let chips = (r.tool_calls || []).map(t => `<span class="toolchip">⚙ ${t.name}</span>`).join("");
    const div = addMsg("bot", chips + renderMarkdown(r.reply || "(empty reply)"));
    history.push({ role: "assistant", content: r.reply });

    const sched = (r.tool_calls || []).find(t => t.name === "create_schedule" && t.result && t.result.tasks);
    if (sched) addIcsButton(div, sched.result);
  } catch (e) {
    thinkingEl.remove();
    addMsg("bot", `<p>⚠️ Could not reach the local server: ${escapeHtml(e.message)}</p>`);
  } finally {
    sendBtn.disabled = false;
    inputEl.focus();
  }
}

document.getElementById("composer").addEventListener("submit", e => {
  e.preventDefault();
  send(inputEl.value);
});
inputEl.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(inputEl.value); }
});
inputEl.addEventListener("input", () => {
  inputEl.style.height = "auto";
  inputEl.style.height = Math.min(inputEl.scrollHeight, 180) + "px";
});
// Language toggle: instant visual confirmation + translated composer placeholder.
const LANG_UI = {
  en: { notice: "🌐 Language switched to <strong>English</strong>. My next answers will be in English.", placeholder: "Ask anything… (Shift+Enter for a new line)" },
  sw: { notice: "🌐 Sawa! Tumebadilisha lugha — <strong>Kiswahili</strong>. Majibu yangu yajayo yatakuwa kwa Kiswahili.", placeholder: "Uliza chochote… (Shift+Enter kwa mstari mpya)" },
  sheng: { notice: "🌐 Poa! Sasa tunabonga <strong>Sheng</strong>, comrade. Next answers zitakuwa za mtaa. 😎", placeholder: "Bonga na Comrade… (Shift+Enter kwa line mpya)" }
};
langEl.addEventListener("change", () => {
  const ui = LANG_UI[langEl.value] || LANG_UI.en;
  inputEl.placeholder = ui.placeholder;
  welcomeEl.style.display = "none";
  addMsg("bot", `<p>${ui.notice}</p>`);
});

document.querySelectorAll(".mode").forEach(btn => {
  btn.addEventListener("click", () => {
    inputEl.value = btn.dataset.fill;
    inputEl.style.height = "auto";
    inputEl.style.height = Math.min(inputEl.scrollHeight, 180) + "px";
    inputEl.focus();
  });
});
