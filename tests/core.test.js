// Concepts 23/28: test environment + tool unit tests (node:test, no deps)
const test = require("node:test");
const assert = require("node:assert");
const { passwordOk, validateInput, validateOutput, cleanHistory, killSwitchOn } = require("../api/_lib/guardrails");
const { routeSkill } = require("../api/_lib/skills");
const { executeTool, quoteCalculator } = require("../api/_lib/tools");
const { recall } = require("../api/_lib/memory");
const { shouldCache, cacheKey, getCached, setCached, clearCache } = require("../api/_lib/cache");
const { TIMEOUTS_MS } = require("../api/_lib/providers");
const { LIMITS } = require("../api/_lib/guardrails");

test("password check", () => {
  assert.equal(passwordOk("secret", "secret"), true);
  assert.equal(passwordOk("wrong", "secret"), false);
  assert.equal(passwordOk("", "secret"), false);
});
test("kill switch", () => {
  assert.equal(killSwitchOn({ ASSISTANT_KILL_SWITCH: "1" }), true);
  assert.equal(killSwitchOn({}), false);
});
test("input validation + cost limits", () => {
  assert.equal(validateInput({ message: "hi" }), null);
  assert.ok(validateInput({ message: "" }));
  assert.ok(validateInput({ message: "x".repeat(3000) }));
  assert.equal(cleanHistory(Array(20).fill({ role: "user", content: "a" })).length, 6);
});
test("output validation strips leaked keys", () => {
  assert.equal(validateOutput(""), null);
  assert.ok(!validateOutput("key is " + "gsk" + "_1234567890abcdef" + " ok").includes("gsk_"));
});
test("skill router", () => {
  assert.equal(routeSkill("fan maatha evvalavu charge?"), "quote");
  assert.equal(routeSkill("customer ku reply draft pannu"), "customer");
  assert.equal(routeSkill("innaiku shorts tip sollu"), "tip");
  assert.equal(routeSkill("hello"), "general");
});
test("quote calculator totals", () => {
  const q = quoteCalculator([
    { name: "tap", qty: 2, materialPrice: 300, labour: 600 },
    { name: "clamps", qty: 4, materialPrice: 50, labour: 0 },
  ]);
  assert.equal(q.materialTotal, 800);
  assert.equal(q.labourTotal, 600);
  assert.equal(q.grandTotal, 1400);
});
test("memory tools return phone actions", async () => {
  const save = await executeTool("save_memory", { text: "Shop in Thoraipakkam" }, { memory: [] });
  assert.equal(save.action.type, "save_memory");
  const forget = await executeTool("forget_memory", { query: "shop" }, { memory: [] });
  assert.equal(forget.action.needsConfirm, true);
  const notes = await executeTool("read_notes", {}, { memory: [] });
  assert.ok(notes.result.includes("Taj Electrical"));
});
test("recall finds matching memory", () => {
  const mem = [{ text: "Customer Kumar in Karapakkam" }, { text: "Fan price ₹600" }];
  assert.equal(recall(mem, "Kumar")[0].text, mem[0].text);
});
test("faster replies: tight caps + short provider timeouts", () => {
  assert.equal(LIMITS.maxHistoryItems, 6);
  assert.ok(LIMITS.maxOutputTokens <= 450);
  assert.ok(TIMEOUTS_MS.groq <= 4000 && TIMEOUTS_MS.gemini <= 5000 && TIMEOUTS_MS.openrouter <= 6000);
});
test("response cache: hit, context-sensitive, no actions, skip save/forget", () => {
  clearCache();
  const base = { skill: "general", message: "Fan charge evvalavu?", history: [], memory: [], preferences: {} };
  const key = cacheKey(base);
  assert.equal(getCached(key), null);
  setCached(key, { reply: "₹600", provider: "groq", actions: [] });
  assert.equal(getCached(key).reply, "₹600");
  // Same words, different memory context -> different key (no stale answer)
  assert.notEqual(cacheKey({ ...base, memory: [{ text: "Fan price ₹700" }] }), key);
  // Replies with tool actions are never cached
  const k2 = cacheKey({ ...base, message: "vera kelvi" });
  setCached(k2, { reply: "saved", provider: "groq", actions: [{ type: "save_memory", text: "x" }] });
  assert.equal(getCached(k2), null);
  assert.equal(shouldCache("idha save pannu"), false);
  assert.equal(shouldCache("fan charge evvalavu?"), true);
  clearCache();
});

test("github hand: path safety + no-token error", async () => {
  const { safePath, githubCommit } = require("../api/_lib/github");
  assert.equal(safePath("../etc/passwd"), null);
  assert.equal(safePath(".env"), null);
  assert.equal(safePath("api/test.js"), "api/test.js");
  const out = await githubCommit({ path: "x.js", content: "hi" }, {});
  assert.equal(out.ok, false);
});

test("agent tools: job, reminder, briefing, plan, search link", async () => {
  const job = await executeTool("add_job", { text: "Karapakkam fan repair", amount: 600 }, {});
  assert.equal(job.action.type, "add_job"); assert.equal(job.action.amount, 600);
  const rem = await executeTool("add_reminder", { text: "Kumar payment", when: "naalaiku" }, {});
  assert.equal(rem.action.type, "add_reminder");
  const brief = await executeTool("daily_briefing", {}, { jobs: [{ text: "fan", done: false }], reminders: [], memory: [{ text: "shop" }] });
  assert.ok(brief.result.includes("fan"));
  const plan = await executeTool("task_plan", { goal: "CCTV velai", steps: ["photo kelu", "rate sollu"] }, {});
  assert.ok(plan.result.includes("NEXT: photo kelu"));
  const link = await executeTool("web_search_link", { query: "cctv camera price" }, {});
  assert.ok(link.result.includes("google.com/search?q=cctv%20camera%20price"));
  assert.equal(routeSkill("agent plan ready pannu"), "planner");
  assert.equal(routeSkill("daily briefing sollu"), "briefing");
  assert.equal(routeSkill("job add pannu fan repair"), "jobtracker");
  assert.equal(shouldCache("job add pannu"), false);
});

test("hand tools: calculator, convert, date, expense, customer, bill, whatsapp", async () => {
  const { calculate, unitConvert, dateTimeIST, billText, whatsappLink } = require("../api/_lib/tools");
  assert.equal(calculate("600+250*2").result, 1100);
  assert.equal(calculate("(1200-100)/2").result, 550);
  assert.ok(calculate("1/0").error);
  assert.ok(calculate("process.exit()").error); // no eval
  assert.equal(unitConvert(1, "inch", "mm").result, 25.4);
  assert.equal(unitConvert(1, "hp", "watt").result, 745.7);
  assert.ok(unitConvert(1, "kg", "mm").error);
  assert.ok(dateTimeIST().includes("IST"));
  const exp = await executeTool("add_expense", { text: "petrol", amount: 300 }, {});
  assert.equal(exp.action.type, "add_expense"); assert.equal(exp.action.amount, 300);
  const cust = await executeTool("add_customer", { name: "Kumar", area: "Karapakkam", phone: "+91 98765 43210" }, {});
  assert.equal(cust.action.type, "add_customer"); assert.equal(cust.action.phone, "9876543210");
  assert.ok(billText({ customer: "Kumar", work: "fan repair", material: 200, labour: 600 }).includes("TOTAL: ₹900"));
  assert.ok(whatsappLink("7200257369", "rate ₹600").startsWith("https://wa.me/917200257369?text="));
  assert.equal(routeSkill("selavu expense add petrol 300"), "handtools");
  assert.equal(routeSkill("2 inch convert pannu"), "handtools");
  assert.equal(shouldCache("innaiku date enna"), false);
  assert.equal(shouldCache("expense add petrol"), false);
});
test("hand tools frontend present + bugs fixed", () => {
  const fs = require("fs"), path = require("path");
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  for (const id of ["calcBtn","convertBtn","billPrintBtn","quoteWaBtn","notesBtn","notifyRemBtn","addExpBtn","addCustBtn","jarvis_expenses","jarvis_customers"]) assert.ok(html.includes(id), id);
  assert.ok(!html.includes("preferences=[]")); // clear-data bug fixed
  assert.ok(html.includes("add_expense") && html.includes("add_customer"));
});
