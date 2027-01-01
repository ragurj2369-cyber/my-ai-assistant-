// Concept 12: tools. Save/forget/preference tools return an "action" that
// the phone applies to localStorage (see memory.js for why).
// Concept 14: human collaboration — forget_memory needs user confirmation
// on the phone before it is applied.
const { readNotes, recall } = require("./memory");
const { githubCommit } = require("./github");

const TOOLS = [
  { type: "function", function: { name: "read_notes", description: "Read saved business notes file.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "recall_memory", description: "Search saved memories.", parameters: { type: "object", properties: { query: { type: "string" } } } } },
  { type: "function", function: { name: "save_memory", description: "Save a lasting fact to remember.", parameters: { type: "object", properties: { text: { type: "string" } }, required: ["text"] } } },
  { type: "function", function: { name: "forget_memory", description: "Forget memories matching text. User must confirm on phone.", parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } } },
  { type: "function", function: { name: "save_preference", description: "Save a user preference, e.g. reply style.", parameters: { type: "object", properties: { key: { type: "string" }, value: { type: "string" } }, required: ["key", "value"] } } },
  { type: "function", function: { name: "github_commit", description: "Write/commit a code or text file to the user's GitHub repo. ONLY when user explicitly asks to upload/commit/save code to GitHub. Give full file content.", parameters: { type: "object", properties: { path: { type: "string" }, content: { type: "string" }, message: { type: "string" } }, required: ["path", "content"] } } },
  { type: "function", function: { name: "add_job", description: "Add a customer job to the phone Jobs Tracker. Use when user says job add / new velai / customer work pending.", parameters: { type: "object", properties: { text: { type: "string" }, amount: { type: "number" } }, required: ["text"] } } },
  { type: "function", function: { name: "add_reminder", description: "Add a reminder to the phone Reminders list. Use when user says remind me / reminder add / nyabaga paduthu.", parameters: { type: "object", properties: { text: { type: "string" }, when: { type: "string" } }, required: ["text"] } } },
  { type: "function", function: { name: "daily_briefing", description: "Get pending jobs, reminders and memory for today's business briefing.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "task_plan", description: "Make a step-by-step agent plan for a goal. Returns ordered steps with next action.", parameters: { type: "object", properties: { goal: { type: "string" }, steps: { type: "array", items: { type: "string" } } }, required: ["goal", "steps"] } } },
  { type: "function", function: { name: "web_search_link", description: "Make a Google search link for a query the user wants to look up. No live browsing; give the link.", parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } } },
  { type: "function", function: { name: "quote_calculator", description: "Calculate a job quote total.", parameters: { type: "object", properties: { items: { type: "array", items: { type: "object", properties: { name: { type: "string" }, qty: { type: "number" }, materialPrice: { type: "number" }, labour: { type: "number" } }, required: ["name"] } } }, required: ["items"] } } },
];

function quoteCalculator(items) {
  if (!Array.isArray(items) || !items.length) return { error: "no items" };
  let materialTotal = 0, labourTotal = 0;
  const lines = items.slice(0, 30).map((it) => {
    const qty = Math.max(0, Number(it.qty) || 1);
    const material = Math.max(0, Number(it.materialPrice) || 0) * qty;
    const labour = Math.max(0, Number(it.labour) || 0);
    materialTotal += material; labourTotal += labour;
    return { name: String(it.name || "job").slice(0, 80), qty, material, labour, subtotal: material + labour };
  });
  return { lines, materialTotal, labourTotal, grandTotal: materialTotal + labourTotal, currency: "INR" };
}

// Returns { result: string for the model, action?: object for the phone }
async function executeTool(name, args, ctx) {
  args = args || {};
  switch (name) {
    case "read_notes":
      return { result: readNotes() };
    case "recall_memory": {
      const hits = recall(ctx.memory || [], args.query);
      return { result: hits.length ? hits.map((m) => "- " + m.text).join("\n") : "no saved memory" };
    }
    case "save_memory": {
      const text = String(args.text || "").trim().slice(0, 500);
      if (!text) return { result: "nothing to save" };
      return { result: "saved: " + text, action: { type: "save_memory", text } };
    }
    case "forget_memory": {
      const query = String(args.query || "").trim().slice(0, 200);
      if (!query) return { result: "nothing to forget" };
      return { result: "waiting for user confirmation to forget: " + query,
               action: { type: "forget_memory", query, needsConfirm: true } };
    }
    case "save_preference": {
      const key = String(args.key || "").trim().slice(0, 60);
      const value = String(args.value || "").trim().slice(0, 200);
      if (!key || !value) return { result: "preference incomplete" };
      return { result: `preference saved: ${key} = ${value}`,
               action: { type: "save_preference", key, value } };
    }
    case "github_commit": {
      const out = await githubCommit(args);
      return { result: out.ok ? `GitHub commit done: ${out.path} (${out.commit}) ${out.url || ""}` : "GitHub commit failed: " + out.error };
    }
    case "add_job": {
      const text = String(args.text || "").trim().slice(0, 300);
      if (!text) return { result: "job text missing" };
      const amount = Math.max(0, Number(args.amount) || 0);
      return { result: "job added: " + text + (amount ? " ₹" + amount : ""), action: { type: "add_job", text, amount: amount || "" } };
    }
    case "add_reminder": {
      const text = String(args.text || "").trim().slice(0, 300);
      if (!text) return { result: "reminder text missing" };
      const when = String(args.when || "").trim().slice(0, 80);
      return { result: "reminder added: " + text + (when ? " (" + when + ")" : ""), action: { type: "add_reminder", text, when } };
    }
    case "daily_briefing": {
      const jobs = (ctx.jobs || []).filter(j => j && j.text && !j.done).slice(0, 10);
      const rem = (ctx.reminders || []).filter(r => r && r.text && !r.done).slice(0, 10);
      const mem = (ctx.memory || []).slice(-5);
      return { result: JSON.stringify({ pendingJobs: jobs, reminders: rem, recentMemory: mem.map(m => m.text) }) };
    }
    case "task_plan": {
      const goal = String(args.goal || "").trim().slice(0, 200);
      const steps = (Array.isArray(args.steps) ? args.steps : []).slice(0, 10).map(x => String(x).slice(0, 200)).filter(Boolean);
      if (!goal || !steps.length) return { result: "plan incomplete" };
      return { result: "GOAL: " + goal + "\n" + steps.map((x, i) => (i + 1) + ". " + x).join("\n") + "\nNEXT: " + steps[0] };
    }
    case "web_search_link": {
      const q = String(args.query || "").trim().slice(0, 200);
      if (!q) return { result: "query missing" };
      return { result: "Google search link: https://www.google.com/search?q=" + encodeURIComponent(q) };
    }
    case "quote_calculator":
      return { result: JSON.stringify(quoteCalculator(args.items)) };
    default:
      return { result: "unknown tool" };
  }
}

module.exports = { TOOLS, executeTool, quoteCalculator };
