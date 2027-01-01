const test = require("node:test");
const assert = require("node:assert");
const { riskCalculator, explainTopic, searchLinks, isRecommendationAsk, REFUSAL, executeShareTool, SHARE_PROMPT } = require("../api/_lib/share");

test("risk calculator position size", () => {
  const r = riskCalculator({ capital: 10000, riskPercent: 1, entry: 100, stopLoss: 95 });
  assert.equal(r.riskAmount, 100); assert.equal(r.quantity, 20); assert.equal(r.totalValue, 2000);
});
test("risk calculator rejects bad input", () => {
  assert.ok(riskCalculator({ capital: 10000, riskPercent: 1, entry: 100, stopLoss: 100 }).error);
});
test("glossary/support explain", () => {
  assert.match(explainTopic("support enna").meaning, /floor|nikkum/);
  assert.match(explainTopic("PE ratio").meaning, /PE/);
});
test("search links, no live claim", () => {
  const s = searchLinks("TCS");
  assert.ok(s.links.some(l => l.url.includes("news.google.com")));
  assert.match(s.note, /live data illa/);
});
test("recommendation ask blocked, learning allowed", () => {
  assert.equal(isRecommendationAsk("indha share buy pannalama?"), true);
  assert.equal(isRecommendationAsk("support resistance sollu"), false);
  assert.match(REFUSAL, /recommendation.*mudiyaadhu/);
  assert.match(SHARE_PROMPT, /NEVER give buy\/sell/);
});
test("watchlist tool action", async () => {
  const out = await executeShareTool("watchlist_add", { name: "TCS" });
  assert.equal(out.action.type, "watchlist_add"); assert.equal(out.action.name, "TCS");
});
test("group agent 5 bots + INR", () => {
  for (const b of ["CHART BOT","NEWS BOT","COMPANY BOT","RISK BOT","TEACHER BOT","FINAL SUMMARY","₹ (INR"])
    assert.ok(SHARE_PROMPT.includes(b), b);
});
test("deep analysis probability, no guarantee", () => {
  assert.ok(SHARE_PROMPT.includes("trend strength"));
  assert.ok(SHARE_PROMPT.includes("NEVER guaranteed prediction"));
  assert.ok(SHARE_PROMPT.includes("Probability"));
});

test('share bot PWA installable', () => {
  const fs = require('fs');
  const m = JSON.parse(fs.readFileSync(__dirname + '/../share-manifest.json', 'utf8'));
  assert.equal(m.name, 'Share Marketing Bot');
  assert.equal(m.start_url, '/share.html');
  assert.ok(m.icons.length >= 2);
  const html = fs.readFileSync(__dirname + '/../share.html', 'utf8');
  assert.match(html, /share-manifest\.json/);
  assert.match(html, /beforeinstallprompt/);
  assert.match(html, /installBtn/);
  const sw = fs.readFileSync(__dirname + '/../sw.js', 'utf8');
  assert.match(sw, /\/api\//); // API never cached
});

test("audit: missing options + dead buttons fixed", () => {
  const fs = require("fs");
  const html = fs.readFileSync(__dirname + "/../share.html", "utf8");
  for (const x of ["Nifty 50","Sensex","Top Gainers","Top Losers","IPO","Dividend","Mutual Fund","Tax Basics","Journal","share_journal","renderBots","data-bot","analyze"])
    assert.ok(html.includes(x), x);
  assert.match(html, /querySelectorAll\("\[data-bot\]"\)/); // 5 bot buttons wired
  assert.match(html, /\$\("analyze"\)\.onclick/); // deep analyze wired
  assert.match(html, /function renderBots/); // was undefined -> reply crash
  assert.match(html, /jarvis_pw/); assert.match(html, /SpeechRecognition/);
  assert.match(html, /installBtn/); assert.match(html, /calcOut/); assert.match(html, /share_watchlist/);
});
test("audit: backend topics indices/dividend/ipo/mf/tax", () => {
  for (const t of ["nifty enna","dividend enna","ipo enna","mutual fund sip","tax stcg","top gainers"])
    assert.ok(explainTopic(t).meaning.length > 20, t);
  const s = searchLinks("TCS");
  assert.ok(s.links.some(l => l.name === "Nifty 50"));
  assert.ok(s.links.some(l => l.name === "Top Losers"));
});
