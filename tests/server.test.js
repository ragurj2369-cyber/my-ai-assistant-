// Server bot tests: config, store/approvals/ledger, scheduler dedupe,
// workers draft-only (mock AI), kill switch, status honesty.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { loadConfig, istParts, validTime } = require("../server/config");
const { Store } = require("../server/store");
const { dueSlots } = require("../server/scheduler");
const { runStream, status } = require("../server/bot");
const { slotKind, STYLE } = require("../server/workers/youtube");
const { makeSvg } = require("../server/workers/picture");
const { FREE_TOOLS, toolStatus, toolsForStream, languageToolCheck } =
  require("../server/free-tools");

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "tajbot-"));
const cfg = (env = {}) => loadConfig({ BOT_DATA_DIR: tmp(), ...env });
const mockDraft = async ({ stream }) =>
  ({ text: `DRAFT ${stream} ₹199`, providerUsed: "mock" });

test("streams separate, 3 youtube slots, autoPublish off by default", () => {
  const c = cfg();
  assert.deepEqual(Object.keys(c.streams),
    ["freelancing", "book", "youtube", "content", "picture"]);
  assert.deepEqual(c.streams.youtube.times, ["08:00", "13:00", "19:16"]);
  for (const s of Object.values(c.streams)) assert.equal(s.autoPublish, false);
  assert.equal(c.youtubeAutoPost, false);
  assert.equal(c.bookPriceInr, 199);
});

test("env overrides + kill switch", () => {
  const c = cfg({ STREAM_BOOK_ENABLED: "0", STREAM_YOUTUBE_TIMES: "09:00",
    BOT_KILL_SWITCH: "1" });
  assert.equal(c.streams.book.enabled, false);
  assert.deepEqual(c.streams.youtube.times, ["09:00"]);
  assert.equal(c.killSwitch, true);
});

test("IST parts + time validation", () => {
  // 2027-01-01T13:46:00Z = 19:16 IST
  assert.deepEqual(istParts(new Date("2027-01-01T13:46:00Z")),
    { date: "2027-01-01", time: "19:16" });
  assert.equal(validTime("19:16"), true);
  assert.equal(validTime("25:99"), false);
});

test("store: approval gate + verified-only income", () => {
  const s = new Store(tmp());
  const a = s.requestApproval("book", "publish", "draft ready");
  assert.equal(s.pendingApprovals().length, 1);
  assert.equal(s.decideApproval(a.id, true).status, "approved");
  assert.equal(s.decideApproval(a.id, true), null); // no double-decide
  assert.throws(() => s.recordIncome("book", 199, "")); // proof required
  s.recordIncome("book", 199, "UPI ref TEST123");
  assert.equal(s.incomeTotal("book"), 199);
  assert.equal(s.incomeTotal("youtube"), 0);
});

test("scheduler dedupes per IST day and respects kill switch", () => {
  const c = cfg(); const s = new Store(c.root);
  const at1916 = new Date("2027-01-01T13:46:00Z");
  const due = dueSlots(c, s, at1916);
  assert.deepEqual(due.map(d => d.stream.name), ["youtube"]);
  s.markRun(due[0].key);
  assert.equal(dueSlots(c, s, at1916).length, 0); // restart-safe, no repeat
  assert.equal(dueSlots(cfg({ BOT_KILL_SWITCH: "1" }), s, at1916).length, 0);
});

test("each worker drafts + parks approval, never publishes", async () => {
  for (const name of ["freelancing", "book", "content", "picture", "youtube"]) {
    const c = cfg(); const s = new Store(c.root);
    const r = await runStream(c, s, name, "19:16", { draft: mockDraft });
    assert.ok(r.file && fs.existsSync(r.file), name + " draft file");
    assert.ok(r.approvalId, name + " approval parked");
    assert.equal(s.pendingApprovals().length, 1);
    assert.equal(s.incomeTotal(), 0); // draft is not income
    if (name === "youtube") assert.equal(r.uploaded, null);
  }
});

test("kill switch blocks runStream; status is honest", async () => {
  const c = cfg({ BOT_KILL_SWITCH: "1" }); const s = new Store(c.root);
  assert.deepEqual(await runStream(c, s, "book", "10:00", { draft: mockDraft }),
    { skipped: "kill switch on" });
  const st = status(cfg(), s);
  assert.match(st.note, /verified-only/);
  assert.equal(st.streams.length, 5);
});

test("youtube style + slots; picture svg is original + escaped", () => {
  assert.equal(slotKind("19:16"), "taj-tip");
  assert.equal(slotKind("08:00"), "trending-edit");
  assert.match(STYLE, /7200257369/);
  assert.match(STYLE, /Amazon link/);
  assert.ok(!makeSvg("<script>", "x").includes("<script>"));
});

test("free tools registry: 14 screenshot tools, honest states, no fake ready", () => {
  assert.equal(FREE_TOOLS.length, 14);
  assert.deepEqual(FREE_TOOLS.map(t => t.id), [
    "hypewave", "open-design", "nano-banana", "viralityai", "hedra",
    "cline", "minimax", "opencode", "vista", "obsidian",
    "google-meet-transcription", "languagetool", "ideogram", "n8n"]);
  const none = toolStatus({}, { dataRoot: tmp(), binCheck: () => false });
  const byId = Object.fromEntries(none.tools.map(t => [t.id, t.state]));
  assert.equal(byId.languagetool, "ready");        // public API, no key
  assert.equal(byId["nano-banana"], "needs-key");  // GEMINI_API_KEY illa
  assert.equal(byId.hypewave, "needs-key");
  assert.equal(byId.n8n, "needs-install");
  assert.equal(byId.obsidian, "needs-install");    // vault folder innum illa
  assert.equal(byId.vista, "web-only");
  assert.equal(byId.viralityai, "web-only");
  assert.equal(byId["google-meet-transcription"], "web-only");
  assert.equal(none.summary.ready, 1);
  assert.equal(none.summary.total, 14);
  // keys/install vandha mattum ready aagum
  const root = tmp(); fs.mkdirSync(path.join(root, "obsidian-vault"));
  const some = toolStatus(
    { GEMINI_API_KEY: "x", N8N_URL: "http://127.0.0.1:5678" },
    { dataRoot: root, binCheck: b => b === "opencode" });
  const s2 = Object.fromEntries(some.tools.map(t => [t.id, t.state]));
  assert.equal(s2["nano-banana"], "ready");
  assert.equal(s2.n8n, "ready");
  assert.equal(s2.opencode, "ready");
  assert.equal(s2.obsidian, "ready");
  assert.equal(s2.cline, "needs-install");
  assert.ok(toolsForStream("youtube").includes("minimax"));
  assert.ok(toolsForStream("book").includes("languagetool"));
  // status() bot-la freeTools serndhu varum
  const st = status(cfg(), new Store(tmp()));
  assert.equal(st.freeTools.summary.total, 14);
});

test("languagetool check: public endpoint shape, mocked fetch, no key sent", async () => {
  let seen;
  const fetchImpl = async (url, init) => {
    seen = { url, init };
    return { ok: true, json: async () => ({
      language: { code: "en-US" },
      matches: [{ message: "Possible spelling mistake", offset: 0, length: 3,
        replacements: [{ value: "The" }] }] }) };
  };
  const r = await languageToolCheck("Teh fan", { fetchImpl });
  assert.equal(seen.url, "https://api.languagetool.org/v2/check");
  assert.match(seen.init.body, /text=Teh\+fan/);
  assert.match(seen.init.body, /language=en-US/);
  assert.ok(!seen.init.body.includes("apiKey"));
  assert.equal(r.matches[0].bad, "Teh");
  assert.deepEqual(r.matches[0].suggestions, ["The"]);
  await assert.rejects(
    languageToolCheck("x", { fetchImpl: async () => ({ ok: false, status: 429 }) }),
    /HTTP 429/);
});
