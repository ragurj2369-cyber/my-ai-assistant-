// Tools folder index: dispatch + risk levels + re-exports.
// Safe tools run automatically in the agent loop. "confirm" tools
// (delete/commit) and "send" tools (WhatsApp/email draft open) need the
// user to have explicitly asked, or a confirm tap — see ../agent.js.
const { readNotes, recall } = require("../memory");
const { githubCommit } = require("../github");
const { TOOLS } = require("./definitions");
const { quoteCalculator, calculate, unitConvert } = require("./calc");
const { dateTimeIST, parseWhen, calendarEvent, scheduleReminder } = require("./datetime");
const { billText, whatsappLink } = require("./business");
const { browserSearchLinks, emailDraft } = require("./links");

const TOOL_RISK = {
  forget_memory: "confirm",   // deletes saved memory
  github_commit: "confirm",   // writes to user's GitHub repo
  whatsapp_link: "send",      // opens WhatsApp to send to a customer
  email_draft: "send",        // opens mail app to send email
};
const toolRisk = (name) => TOOL_RISK[name] || "safe";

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
      const exp = (ctx.expenses || []).slice(0, 10), cust = (ctx.customers || []).slice(0, 10);
      return { result: JSON.stringify({ pendingJobs: jobs, reminders: rem, recentMemory: mem.map(m => m.text), recentExpenses: exp, expenseTotal: exp.reduce((a,e)=>a+(Number(e.amount)||0),0), customers: cust }) };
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
      const url = "https://www.google.com/search?q=" + encodeURIComponent(q);
      return { result: "Google search open aagum: " + url, action: { type: "open_url", url, label: "Google search: " + q } };
    }
    case "calculator": return { result: JSON.stringify(calculate(args.expression)) };
    case "unit_convert": return { result: JSON.stringify(unitConvert(args.value, args.from, args.to)) };
    case "date_time": return { result: dateTimeIST() };
    case "add_expense": {
      const text = String(args.text || "").trim().slice(0, 200), amount = Math.max(0, Number(args.amount) || 0);
      if (!text || !amount) return { result: "expense text + amount venum" };
      return { result: "expense added: " + text + " ₹" + amount, action: { type: "add_expense", text, amount } };
    }
    case "add_customer": {
      const name = String(args.name || "").trim().slice(0, 80);
      if (!name) return { result: "customer name venum" };
      const area = String(args.area || "").trim().slice(0, 80);
      const phone = String(args.phone || "").replace(/\D/g, "").slice(-10);
      return { result: "customer added: " + name, action: { type: "add_customer", name, area, phone } };
    }
    case "bill_text": return { result: billText(args) };
    case "whatsapp_link": {
      const url = whatsappLink(args.phone, args.message);
      return { result: "WhatsApp open aagum: " + url, action: { type: "open_url", url, label: "WhatsApp open pannu" } };
    }
    case "browser_search_links": {
      const out = browserSearchLinks(args.query);
      if (out.error) return { result: out.error };
      return { result: JSON.stringify(out), action: { type: "open_url", url: out.google, label: "Google search: " + out.query } };
    }
    case "email_draft": {
      const out = emailDraft(args);
      if (out.error) return { result: out.error };
      return { result: JSON.stringify(out), action: { type: "open_url", url: out.mailto, label: "Email app open pannu" } };
    }
    case "calendar_event": {
      const out = calendarEvent(args);
      if (out.error) return { result: out.error };
      return { result: JSON.stringify(out), action: { type: "open_url", url: out.googleCalendar, label: "Calendar-la add pannu", ics: out.ics, filename: "jarvis-event.ics" } };
    }
    case "schedule_reminder": {
      const out = scheduleReminder(args);
      if (out.error) return { result: out.error };
      return { result: "reminder schedule aachu: " + out.text + " · " + out.whenIST,
        action: { type: "add_reminder", text: out.text, when: out.whenIST, at: out.at } };
    }
    case "quote_calculator":
      return { result: JSON.stringify(quoteCalculator(args.items)) };
    default:
      return { result: "unknown tool" };
  }
}

module.exports = { TOOLS, executeTool, TOOL_RISK, toolRisk, quoteCalculator, calculate, unitConvert, dateTimeIST, billText, whatsappLink, browserSearchLinks, emailDraft, calendarEvent, scheduleReminder, parseWhen };
