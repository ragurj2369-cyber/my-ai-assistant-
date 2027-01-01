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
  { type: "function", function: { name: "calculator", description: "Safe arithmetic calculator. Expression like 600+250*2 or (1200-100)/2. Use for any sum/total calculation.", parameters: { type: "object", properties: { expression: { type: "string" } }, required: ["expression"] } } },
  { type: "function", function: { name: "unit_convert", description: "Convert units: inch<->mm/cm, feet<->meter, kg<->gram, litre<->ml, hp<->watt, sqmm wire note. Give value, from, to.", parameters: { type: "object", properties: { value: { type: "number" }, from: { type: "string" }, to: { type: "string" } }, required: ["value", "from", "to"] } } },
  { type: "function", function: { name: "date_time", description: "Current date and time in India (IST, Asia/Kolkata). Use when user asks time/date/day.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "add_expense", description: "Add expense/spend to phone Expense Tracker. Use when user says expense add / selavu / spent.", parameters: { type: "object", properties: { text: { type: "string" }, amount: { type: "number" } }, required: ["text", "amount"] } } },
  { type: "function", function: { name: "add_customer", description: "Add customer to phone Customer List (name, area, phone). Use when user says customer add/save.", parameters: { type: "object", properties: { name: { type: "string" }, area: { type: "string" }, phone: { type: "string" } }, required: ["name"] } } },
  { type: "function", function: { name: "bill_text", description: "Make clean printable bill text: customer, work, material, labour, visiting (default 100).", parameters: { type: "object", properties: { customer: { type: "string" }, work: { type: "string" }, material: { type: "number" }, labour: { type: "number" }, visiting: { type: "number" } }, required: ["work"] } } },
  { type: "function", function: { name: "whatsapp_link", description: "Make wa.me link to send a quote/message to a customer phone (10 digit India).", parameters: { type: "object", properties: { phone: { type: "string" }, message: { type: "string" } }, required: ["message"] } } },
  { type: "function", function: { name: "quote_calculator", description: "Calculate a job quote total.", parameters: { type: "object", properties: { items: { type: "array", items: { type: "object", properties: { name: { type: "string" }, qty: { type: "number" }, materialPrice: { type: "number" }, labour: { type: "number" } }, required: ["name"] } } }, required: ["items"] } } },
  { type: "function", function: { name: "browser_search_links", description: "Make browser search links (Google, YouTube, Maps) for a query. Links only, no live browsing.", parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } } },
  { type: "function", function: { name: "email_draft", description: "Draft an email and make a mailto link user taps to open mail app. Does NOT send email.", parameters: { type: "object", properties: { to: { type: "string" }, subject: { type: "string" }, body: { type: "string" } }, required: ["subject", "body"] } } },
  { type: "function", function: { name: "calendar_event", description: "Make Google Calendar link + .ics file content for an event. start like 2027-01-02 10:00 (IST) or ISO. durationMinutes default 60.", parameters: { type: "object", properties: { title: { type: "string" }, start: { type: "string" }, durationMinutes: { type: "number" }, details: { type: "string" }, location: { type: "string" } }, required: ["title", "start"] } } },
  { type: "function", function: { name: "schedule_reminder", description: "Schedule a phone reminder notification. Give text and either at (2027-01-02 10:00 IST / ISO) or minutesFromNow.", parameters: { type: "object", properties: { text: { type: "string" }, at: { type: "string" }, minutesFromNow: { type: "number" } }, required: ["text"] } } },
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

// Safe calculator: tokenise + shunting-yard, NO eval/Function.
function calculate(expr) {
  const src = String(expr || "").replace(/₹|,/g, "").replace(/x/gi, "*").trim();
  if (!src || src.length > 120 || !/^[0-9+\-*/(). %]+$/.test(src)) return { error: "expression puriyala, eg: 600+250*2" };
  const toks = src.match(/\d+(?:\.\d+)?|[+\-*/()%]/g) || [];
  if (toks.join("") !== src.replace(/\s/g, "")) return { error: "expression puriyala" };
  const prec = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2 };
  const out = [], ops = []; let prev = null;
  for (const t of toks) {
    if (/^\d/.test(t)) { out.push(Number(t)); prev = "num"; }
    else if (t === "(") { if (prev === "num") return { error: "expression thappu" }; ops.push(t); prev = "("; }
    else if (t === ")") { while (ops.length && ops[ops.length-1] !== "(") out.push(ops.pop()); if (!ops.length) return { error: "bracket thappu" }; ops.pop(); prev = "num"; }
    else { if (prev !== "num") { if (t === "-") { out.push(0); } else return { error: "expression thappu" }; }
      while (ops.length && prec[ops[ops.length-1]] >= prec[t]) out.push(ops.pop());
      ops.push(t); prev = "op"; }
  }
  while (ops.length) { const o = ops.pop(); if (o === "(") return { error: "bracket thappu" }; out.push(o); }
  const st = [];
  for (const t of out) {
    if (typeof t === "number") st.push(t);
    else { const b = st.pop(), a = st.pop(); if (a === undefined || b === undefined) return { error: "expression thappu" };
      if ((t === "/" || t === "%") && b === 0) return { error: "zero-vachu divide panna mudiyaadhu" };
      st.push(t === "+" ? a+b : t === "-" ? a-b : t === "*" ? a*b : t === "/" ? a/b : a%b); }
  }
  if (st.length !== 1 || !isFinite(st[0])) return { error: "expression thappu" };
  return { expression: src, result: Math.round(st[0] * 100) / 100 };
}
const UNITS = { // to base: mm, gram, ml, watt
  mm:["len",1], cm:["len",10], inch:["len",25.4], in:["len",25.4], feet:["len",304.8], ft:["len",304.8], meter:["len",1000], metre:["len",1000], m:["len",1000], km:["len",1e6],
  gram:["wt",1], g:["wt",1], kg:["wt",1000], litre:["vol",1000], liter:["vol",1000], l:["vol",1000], ml:["vol",1],
  watt:["pow",1], w:["pow",1], kw:["pow",1000], hp:["pow",745.7],
};
function unitConvert(value, from, to) {
  const v = Number(value), f = UNITS[String(from||"").toLowerCase().trim()], t = UNITS[String(to||"").toLowerCase().trim()];
  if (!isFinite(v) || !f || !t) return { error: "unit puriyala. inch, mm, cm, feet, meter, kg, gram, litre, ml, hp, watt use pannunga" };
  if (f[0] !== t[0]) return { error: "indha rendu unit-um convert panna mudiyaadhu" };
  return { value: v, from, to, result: Math.round((v * f[1] / t[1]) * 10000) / 10000 };
}
function dateTimeIST(now = new Date()) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).format(now) + " IST";
}
function billText(a) {
  const material = Math.max(0, Number(a.material) || 0), labour = Math.max(0, Number(a.labour) || 0);
  const visiting = a.visiting === undefined ? 100 : Math.max(0, Number(a.visiting) || 0);
  const total = material + labour + visiting;
  return ["Taj Electrical and Plumbing and CCTV Services", "Thoraipakkam · Phone/WhatsApp: 7200257369",
    "Date: " + dateTimeIST(), "Customer: " + String(a.customer || "-").slice(0,80),
    "Work: " + String(a.work || "-").slice(0,200),
    "Material: ₹" + material, "Labour: ₹" + labour, "Visiting: ₹" + visiting,
    "TOTAL: ₹" + total, "Payment: Cash / UPI. Thank you!"].join("\n");
}
function whatsappLink(phone, message) {
  const digits = String(phone || "").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
  const base = digits.length === 10 ? "https://wa.me/91" + digits : "https://wa.me/";
  return base + "?text=" + encodeURIComponent(String(message || "").slice(0, 1000));
}

function browserSearchLinks(query) {
  const q = String(query || "").trim().slice(0, 200);
  if (!q) return { error: "query missing" };
  const e = encodeURIComponent(q);
  return { query: q, google: "https://www.google.com/search?q=" + e,
    youtube: "https://www.youtube.com/results?search_query=" + e,
    maps: "https://www.google.com/maps/search/" + e,
    note: "Links mattum dhaan, live browsing illa. Tap panni paarunga." };
}
function emailDraft(a) {
  const to = String(a.to || "").trim().slice(0, 120);
  if (to && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { error: "email address sari illa" };
  const subject = String(a.subject || "").trim().slice(0, 150);
  const body = String(a.body || "").trim().slice(0, 1500);
  if (!subject || !body) return { error: "subject + body venum" };
  const mailto = "mailto:" + encodeURIComponent(to) + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
  return { to, subject, body, mailto, note: "Email draft ready. Link tap panna mail app open aagum, neenga dhaan Send pannanum." };
}
// Parse "2027-01-02 10:00" / "2027-01-02T10:00" as IST, or full ISO with tz.
function parseWhen(s) {
  const raw = String(s || "").trim();
  if (!raw) return null;
  let d;
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(raw)) d = new Date(raw.replace(" ", "T") + "+05:30");
  else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) d = new Date(raw + "T09:00:00+05:30");
  else d = new Date(raw);
  return isNaN(d) ? null : d;
}
const icsStamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsEsc = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n").slice(0, 500);
function calendarEvent(a) {
  const title = String(a.title || "").trim().slice(0, 120);
  const start = parseWhen(a.start);
  if (!title || !start) return { error: "title + start date/time venum, eg: 2027-01-02 10:00" };
  const mins = Math.min(24 * 60, Math.max(5, Number(a.durationMinutes) || 60));
  const end = new Date(start.getTime() + mins * 60000);
  const details = String(a.details || "").slice(0, 500), location = String(a.location || "").slice(0, 200);
  const google = "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(title) +
    "&dates=" + icsStamp(start) + "/" + icsStamp(end) +
    (details ? "&details=" + encodeURIComponent(details) : "") +
    (location ? "&location=" + encodeURIComponent(location) : "");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Taj Jarvis//EN", "BEGIN:VEVENT",
    "UID:" + start.getTime() + "@taj-jarvis", "DTSTAMP:" + icsStamp(new Date()),
    "DTSTART:" + icsStamp(start), "DTEND:" + icsStamp(end),
    "SUMMARY:" + icsEsc(title),
    ...(details ? ["DESCRIPTION:" + icsEsc(details)] : []),
    ...(location ? ["LOCATION:" + icsEsc(location)] : []),
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  return { title, startIST: dateTimeIST(start), googleCalendar: google, ics,
    note: "Google Calendar link tap pannunga, illa .ics file download panni open pannunga." };
}
function scheduleReminder(a, now = Date.now()) {
  const text = String(a.text || "").trim().slice(0, 300);
  if (!text) return { error: "reminder text venum" };
  let at = null;
  if (a.minutesFromNow) at = now + Math.max(1, Number(a.minutesFromNow)) * 60000;
  else { const d = parseWhen(a.at); if (d) at = d.getTime(); }
  if (!at || at <= now) return { error: "future time venum, eg: 2027-01-02 10:00 illa minutesFromNow" };
  return { text, at, whenIST: dateTimeIST(new Date(at)) };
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

module.exports = { TOOLS, executeTool, quoteCalculator, calculate, unitConvert, dateTimeIST, billText, whatsappLink, browserSearchLinks, emailDraft, calendarEvent, scheduleReminder, parseWhen };
