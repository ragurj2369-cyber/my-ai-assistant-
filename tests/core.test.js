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

test("browser/email/calendar/schedule tools + auto open actions", async () => {
  const { browserSearchLinks, emailDraft, calendarEvent, scheduleReminder, parseWhen } = require("../api/_lib/tools");
  const b = browserSearchLinks("cctv camera price");
  assert.ok(b.google.includes("google.com/search?q=cctv%20camera%20price"));
  assert.ok(b.youtube.includes("youtube.com/results") && b.maps.includes("google.com/maps"));
  const bt = await executeTool("browser_search_links", { query: "fan price" }, {});
  assert.equal(bt.action.type, "open_url");
  const e = emailDraft({ to: "a@b.com", subject: "Quote ₹600", body: "Vanakkam" });
  assert.ok(e.mailto.startsWith("mailto:a%40b.com?subject="));
  assert.ok(emailDraft({ to: "bad", subject: "x", body: "y" }).error);
  const et = await executeTool("email_draft", { subject: "Hi", body: "Body" }, {});
  assert.equal(et.action.type, "open_url"); assert.ok(et.action.url.startsWith("mailto:"));
  const c = calendarEvent({ title: "CCTV velai", start: "2027-01-02 10:00", durationMinutes: 60, location: "Karapakkam" });
  assert.ok(c.googleCalendar.includes("calendar.google.com/calendar/render"));
  assert.ok(c.ics.includes("BEGIN:VEVENT") && c.ics.includes("DTSTART:20270102T043000Z")); // 10:00 IST = 04:30 UTC
  assert.ok(calendarEvent({ title: "x", start: "junk" }).error);
  const ct = await executeTool("calendar_event", { title: "Job", start: "2027-01-02 10:00" }, {});
  assert.equal(ct.action.type, "open_url"); assert.ok(ct.action.ics.includes("SUMMARY:Job"));
  const now = Date.parse("2027-01-01T00:00:00Z");
  assert.equal(scheduleReminder({ text: "pay", minutesFromNow: 30 }, now).at, now + 30 * 60000);
  assert.ok(scheduleReminder({ text: "pay", at: "2020-01-01 10:00" }, now).error);
  const st = await executeTool("schedule_reminder", { text: "Kumar payment", minutesFromNow: 60 }, {});
  assert.equal(st.action.type, "add_reminder"); assert.ok(st.action.at > Date.now());
  assert.equal(parseWhen("2027-01-02 10:00").toISOString(), "2027-01-02T04:30:00.000Z");
  const wa = await executeTool("whatsapp_link", { phone: "7200257369", message: "rate ₹600" }, {});
  assert.equal(wa.action.type, "open_url");
  assert.equal(routeSkill("email draft pannu"), "handtools");
  assert.equal(routeSkill("calendar event add pannu"), "handtools");
  assert.equal(routeSkill("code ezhudhu fan page"), "code");
  assert.equal(routeSkill("github upload pannu index.html"), "code");
  assert.equal(shouldCache("google search pannu fan"), false);
  assert.equal(shouldCache("code ezhudhu"), false);
});
test("photo vision input validation + frontend voice/browser/photo", () => {
  const { cleanImage } = require("../api/_lib/guardrails");
  assert.equal(cleanImage(null), null);
  assert.ok(cleanImage({ mime: "image/jpeg", data: "aGVsbG8=" }).data);
  assert.ok(cleanImage({ mime: "text/html", data: "aGVsbG8=" }).error);
  assert.ok(cleanImage({ mime: "image/png", data: "x".repeat(1600000) }).error);
  const fs = require("fs"), path = require("path");
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  for (const id of ["browserBtn","emailBtn","calendarBtn","scheduleBtn","localCommand","openUrlAction","checkDueReminders","toDataURL","open_url"]) assert.ok(html.includes(id), id);
  const chat = fs.readFileSync(path.join(__dirname, "..", "api", "chat.js"), "utf8");
  assert.ok(chat.includes("askGeminiVision") && chat.includes("cleanImage"));
});

test("tools folder modules + shim imports", () => {
  const shim = require("../api/_lib/tools");
  const idx = require("../api/_lib/tools/index");
  assert.equal(shim, idx);
  assert.ok(require("../api/_lib/tools/definitions").TOOLS.length >= 20);
  assert.equal(require("../api/_lib/tools/calc").calculate("2+3").result, 5);
  assert.ok(require("../api/_lib/tools/datetime").dateTimeIST().includes("IST"));
  assert.ok(require("../api/_lib/tools/business").billText({ work: "fan", labour: 600 }).includes("TOTAL: ₹700"));
  assert.ok(require("../api/_lib/tools/links").browserSearchLinks("fan").google.includes("google.com"));
  assert.equal(idx.toolRisk("calculator"), "safe");
  assert.equal(idx.toolRisk("whatsapp_link"), "send");
  assert.equal(idx.toolRisk("github_commit"), "confirm");
  assert.equal(idx.toolRisk("forget_memory"), "confirm");
});
test("agent loop: safe multi-step auto, duplicate skipped, trace", async () => {
  const { runAgentLoop } = require("../api/_lib/agent");
  const script = [
    { tool_calls: [{ id: "1", function: { name: "calculator", arguments: '{"expression":"600+100"}' } },
                   { id: "2", function: { name: "add_job", arguments: '{"text":"fan repair","amount":700}' } }] },
    { tool_calls: [{ id: "3", function: { name: "calculator", arguments: '{"expression":"600+100"}' } }] },
    { content: "Mudinjiduchu bro ₹700" },
  ];
  let i = 0; const done = [];
  const out = await runAgentLoop({ callModel: async () => script[i++],
    execute: async (n, a) => { done.push(n); return executeTool(n, a, {}); },
    tools: [], system: "s", chat: [{ role: "user", content: "fan velai rate + job add" }], ctx: {},
    userMessage: "fan velai rate + job add" });
  assert.deepEqual(done, ["calculator", "add_job"]); // duplicate not re-run
  assert.equal(out.actions[0].type, "add_job");
  assert.deepEqual(out.steps.map(x => x.status), ["done", "done", "skipped_duplicate"]);
  assert.ok(out.reply.includes("₹700"));
});
test("agent loop: risky/send/payment ask first, explicit/confirm runs", async () => {
  const { runAgentLoop, needsConfirm } = require("../api/_lib/agent");
  assert.equal(needsConfirm("whatsapp_link", { message: "rate ₹600" }, "rate ready pannu"), true);
  assert.equal(needsConfirm("whatsapp_link", { message: "rate ₹600" }, "customer ku whatsapp la anuppu"), false);
  assert.equal(needsConfirm("whatsapp_link", { message: "payment anuppu ₹600" }, "whatsapp la anuppu"), true); // payment ask once
  assert.equal(needsConfirm("whatsapp_link", { message: "payment anuppu ₹600" }, "Confirm pannu: WhatsApp"), false);
  assert.equal(needsConfirm("github_commit", { path: "x.js" }, "code ezhudhu"), true);
  assert.equal(needsConfirm("github_commit", { path: "x.js" }, "github upload pannu"), false);
  assert.equal(needsConfirm("calculator", {}, "anything"), false);
  const script = [
    { tool_calls: [{ id: "1", function: { name: "whatsapp_link", arguments: '{"phone":"7200257369","message":"rate ₹600"}' } }] },
    { content: "Rate ready, WhatsApp anuppa confirm venum" },
  ];
  let i = 0, executed = 0;
  const out = await runAgentLoop({ callModel: async () => script[i++],
    execute: async () => { executed++; return { result: "x" }; },
    tools: [], system: "s", chat: [], ctx: {}, userMessage: "rate ready pannu" });
  assert.equal(executed, 0); // not sent without confirm
  assert.equal(out.actions[0].type, "agent_confirm");
  assert.ok(out.actions[0].confirmText.includes("Confirm pannu"));
  assert.equal(out.steps[0].status, "needs_confirm");
});
test("agent loop: step limit gives honest summary, frontend confirm/steps", async () => {
  const { runAgentLoop } = require("../api/_lib/agent");
  let n = 0;
  const out = await runAgentLoop({
    callModel: async (msgs, tools) => tools
      ? { tool_calls: [{ id: String(n), function: { name: "calculator", arguments: JSON.stringify({ expression: n++ + "+1" }) } }] }
      : { content: "Partial mudinjiduchu, meedhi pending" },
    execute: (name, a) => executeTool(name, a, {}),
    tools: [], system: "s", chat: [], ctx: {}, userMessage: "velai seidu", maxSteps: 2 });
  assert.ok(out.reply.includes("pending"));
  assert.equal(out.steps.length, 2);
  const fs = require("fs"), path = require("path");
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.ok(html.includes("agent_confirm") && html.includes("agentSteps") && html.includes("Confirm pannu"));
  const chat = fs.readFileSync(path.join(__dirname, "..", "api", "chat.js"), "utf8");
  assert.ok(chat.includes("agent: true") && chat.includes("agentSteps"));
  assert.equal(shouldCache("confirm pannu whatsapp"), false);
});

test("providers: ChatGPT/Claude/Copilot-Azure optional, router, honest note", async () => {
  const P = require("../api/_lib/providers");
  const realFetch = global.fetch;
  const calls = [];
  const json = (obj) => ({ ok: true, status: 200, json: async () => obj });
  try {
    // ChatGPT only
    global.fetch = async (url, opt) => { calls.push({ url, opt });
      return json({ choices: [{ message: { role: "assistant", content: "ChatGPT reply ₹600" } }] }); };
    let out = await P.askBrain("sys", [{ role: "user", content: "hi" }], { userMessage: "hi" },
      { OPENAI_API_KEY: "test-openai" }, null, { agent: true });
    assert.equal(out.provider, "openai");
    assert.ok(calls[0].url.includes("api.openai.com"));
    assert.equal(calls[0].opt.headers.Authorization, "Bearer test-openai");
    assert.equal(JSON.parse(calls[0].opt.body).model, "gpt-4o-mini");

    // Claude only, with tool call through agent loop (approval gate path)
    calls.length = 0;
    let n = 0;
    global.fetch = async (url, opt) => { calls.push({ url, opt }); n++;
      return json(n === 1
        ? { content: [{ type: "tool_use", id: "t1", name: "calculator", input: { expression: "600+100" } }] }
        : { content: [{ type: "text", text: "Claude mudinjiduchu ₹700" }] }); };
    out = await P.askBrain("sys", [{ role: "user", content: "rate calculate" }],
      { userMessage: "rate calculate" }, { ANTHROPIC_API_KEY: "test-claude" }, null, { agent: true });
    assert.equal(out.provider, "claude");
    assert.ok(out.reply.includes("₹700"));
    assert.equal(out.steps[0].status, "done");
    assert.ok(calls[0].url.includes("api.anthropic.com"));
    assert.equal(calls[0].opt.headers["x-api-key"], "test-claude");
    const body2 = JSON.parse(calls[1].opt.body);
    assert.ok(JSON.stringify(body2.messages).includes("tool_result"));
    assert.ok(JSON.stringify(body2.messages).includes("700"));

    // Router: user names Claude -> Claude first even though Groq set
    calls.length = 0;
    global.fetch = async (url, opt) => { calls.push({ url, opt });
      return json({ content: [{ type: "text", text: "Claude first" }] }); };
    out = await P.askBrain("sys", [{ role: "user", content: "Claude-la kelu" }],
      { userMessage: "Claude-la kelu" },
      { GROQ_API_KEY: "g", ANTHROPIC_API_KEY: "test-claude" }, null, { agent: true });
    assert.equal(out.provider, "claude");
    assert.equal(calls.length, 1);
    assert.equal(P.preferredProvider({ userMessage: "ChatGPT use pannu" }, {}), "openai");
    assert.equal(P.preferredProvider({ userMessage: "Copilot use pannu" }, {}), "azure");
    assert.equal(P.preferredProvider({ userMessage: "hi" }, { AI_PROVIDER: "claude" }), "claude");

    // Copilot slot via Azure OpenAI
    calls.length = 0;
    global.fetch = async (url, opt) => { calls.push({ url, opt });
      return json({ choices: [{ message: { role: "assistant", content: "Azure reply" } }] }); };
    out = await P.askBrain("sys", [{ role: "user", content: "hi" }], { userMessage: "Copilot use pannu" },
      { AZURE_OPENAI_API_KEY: "test-azure", AZURE_OPENAI_ENDPOINT: "https://example.openai.azure.com/",
        AZURE_OPENAI_DEPLOYMENT: "gpt-dep" }, null, { agent: true });
    assert.equal(out.provider, "azure");
    assert.ok(calls[0].url.includes("/openai/deployments/gpt-dep/chat/completions?api-version="));
    assert.equal(calls[0].opt.headers["api-key"], "test-azure");
    assert.ok(!calls[0].opt.headers.Authorization);

    // Copilot alone: honest plain message, no fake provider
    await assert.rejects(
      P.askBrain("sys", [{ role: "user", content: "hi" }], {}, { COPILOT_API_KEY: "x" }),
      /public consumer API illa/);
    await assert.rejects(
      P.askBrain("sys", [{ role: "user", content: "hi" }], {},
        { AZURE_OPENAI_API_KEY: "x" }),
      /AZURE_OPENAI_ENDPOINT/);

    // Status: names only, no key values
    const st = P.providerStatus({ OPENAI_API_KEY: "secret-openai", ANTHROPIC_API_KEY: "secret-claude" });
    assert.equal(st.find((x) => x.name === "chatgpt").configured, true);
    assert.equal(st.find((x) => x.name === "claude").configured, true);
    assert.equal(st.find((x) => x.name === "copilot-azure").configured, false);
    assert.ok(!JSON.stringify(st).includes("secret-"));
    assert.ok(P.COPILOT_NOTE.includes("Azure OpenAI"));
  } finally { global.fetch = realFetch; }
});
