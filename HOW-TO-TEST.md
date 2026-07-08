# How to Test Comrade 🇰🇪 — A Guide for Absolutely Anyone

You don't need to know anything about coding. If you can open a browser and copy-paste,
you can test Comrade in about 20 minutes. Follow this from top to bottom.

**What is Comrade?** A chat assistant for university students that runs *entirely on this
computer* — no internet needed once it's set up. You'll test its three skills: meal-planning
on a tight budget, explaining university procedures, and turning a messy group chat into a
task list.

---

## Step 1 — Start it (one double-click)

1. Open the folder: **`C:\Users\MY PROJECTS\comrade`**
2. Double-click the file called **`Start Comrade.bat`**
3. A black window appears — that's normal. Wait a few seconds.
4. Your browser opens by itself at **http://localhost:3123** and you'll see a dark page
   titled **COMRADE** with three big buttons.

✅ **Check before continuing:** in the top-right corner of the page there should be a
**green pill** that says `● gemma4:e2b · local`.
- If it's red and says *"Ollama not running"* — wait 30 seconds and refresh the page (press F5).
- If the browser didn't open at all, open it yourself and type `localhost:3123` in the address bar.

> ⏳ **Important: Comrade is thoughtful, not instant.** It runs a full AI model on this
> laptop's own processor. The **first answer takes 2–4 minutes** (it's loading the AI into
> memory), and later answers take **2–3 minutes each**. While it works you'll see
> *"Comrade is thinking…"*. This is normal — don't refresh the page, just wait.

---

## Step 2 — Test 1: Budget Bites 🍲 (the meal planner)

1. Click the **🍲 Budget Bites** card. It fills the message box with a ready-made question:
   *"I have KSh 800 left and it needs to last me until Friday (5 days). Make me a meal plan."*
2. Press **Send** and wait (2–4 minutes).

✅ **It PASSES if the answer has all of these:**
- [ ] A small green chip that says **⚙ plan_budget** at the top of the reply
  (that means the AI actually used its calculator tool instead of guessing)
- [ ] It mentions roughly **KSh 144 per day** and a **KSh 80 safety buffer**
- [ ] A day-by-day meal plan (Day 1, Day 2, …) with **prices next to the food items**
  (real Kenyan foods: ugali, sukuma wiki, beans, ndengu, eggs…)

❌ **It FAILS if:** there is no ⚙ chip, or it gives a meal plan with no prices, or the daily
costs are clearly above ~KSh 144. Note down exactly what you asked and what it replied.

**Bonus test:** type your own version, e.g. *"I have 350 bob till Monday, 3 days, I hate beans"*
— it should adjust the math AND avoid beans.

---

## Step 3 — Test 2: Bureaucracy Navigator 📋 (university procedures)

1. Click the **📋 Bureaucracy Navigator** card, then **Send**.
   (The question is about a missing exam mark.)

✅ **It PASSES if the answer has:**
- [ ] A green chip saying **⚙ search_handbook**
- [ ] It names the specific form: **Missing Marks Form (AA/07)**
- [ ] It lists the right order of offices: **Course Lecturer → Chairperson of Department (COD) → Dean of Faculty**
- [ ] It mentions following up with the **Examinations Office after 14 working days**

**Now the honesty test (very important):** ask it something the handbook does NOT cover, e.g.:
> *"How do I apply for a student exchange program to Japan?"*

✅ **It PASSES if it admits it doesn't have that information** and suggests asking the Dean of
Students or Registrar.
❌ **It FAILS if it confidently invents** a form number or a procedure for it.

**Bonus test (Kiswahili):** switch the language dropdown (top-right) to **Kiswahili**, and ask:
> *"Nimepoteza student ID yangu, nifanye nini?"*

It should answer **in Kiswahili** with the real steps (police abstract → pay replacement fee →
Registrar/Student Records). Also try **Sheng** mode for fun — facts should stay the same, tone changes.

---

## Step 4 — Test 3: Group-Work Wrangler 📅 (chat → task list)

1. Click the **📅 Group-Work Wrangler** card. It pastes a fake WhatsApp group chat about a
   school project. Press **Send**.

✅ **It PASSES if:**
- [ ] Green chip: **⚙ create_schedule**
- [ ] A **table** appears with columns like *Assignee | Task | Due*
- [ ] It caught all four people: **Cynthia** (literature review), **Brian** (methodology),
  **Kevin** (book the lab), **Achieng** (slides)
- [ ] It **flags the problems** instead of guessing: Brian's task has no date, and
  "after Thursday" is vague — it should tell the group to confirm these

❌ **It FAILS if:** it misses tasks, assigns them to the wrong people, or invents exact dates
that were never in the chat.

**Bonus:** if any task had a real date, a green **📅 Download calendar** button appears under
the reply — click it; a file downloads that opens in Google Calendar / Outlook.

---

## Step 5 — The party trick: prove it's offline 🔌

This is the whole point of Comrade, and the best 30 seconds of the demo:

1. **Turn off Wi-Fi** on the laptop (and unplug any network cable).
2. Ask Comrade anything, e.g. *"I have 500 bob till Wednesday, help."*
3. It answers exactly the same. **No internet. No data bundles. Everything stayed on this laptop.**

Turn Wi-Fi back on afterwards.

---

## Step 6 — When you're done

- Close the browser tab.
- Close the black window titled **"Comrade Server"** (check the taskbar — it may be minimised).
- That's it. Nothing else to clean up.

---

## If something goes wrong 🚑

| What you see | What to do |
|---|---|
| Red pill: *"Ollama not running"* | Press the Windows key, type **Ollama**, open it, wait 30 s, refresh the page (F5) |
| Red pill: *"model not pulled"* | The AI model is missing. This needs internet + a technical person — write it down and move on |
| *"Comrade is thinking…"* for more than 10 minutes | Refresh the page and ask again. If it repeats, close everything and double-click `Start Comrade.bat` again |
| The page won't load at all | Double-click `Start Comrade.bat` again |
| An error mentioning **"Failed to load CLIP model"** | Open the Ollama app → Settings → check *Model location* says `C:\ollama-models` |

## What to write down while testing 📝

For every test, note: **what you typed → whether the ⚙ chip appeared → whether the checklist
items passed → anything weird**. Even "the answer was correct but took 6 minutes" is useful.
Every conversation is also automatically recorded in the file `logs\agent_traces.jsonl`,
so don't worry about copying answers by hand.
