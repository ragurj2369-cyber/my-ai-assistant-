// Concepts 23/28: test environment + tool unit tests (node:test, no deps)
const test = require("node:test");
const assert = require("node:assert");
const { passwordOk, validateInput, validateOutput, cleanHistory, killSwitchOn } = require("../api/_lib/guardrails");
const { routeSkill } = require("../api/_lib/skills");
const { executeTool, quoteCalculator } = require("../api/_lib/tools");
const { recall } = require("../api/_lib/memory");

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
  assert.equal(cleanHistory(Array(20).fill({ role: "user", content: "a" })).length, 10);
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
test("memory tools return phone actions", () => {
  const save = executeTool("save_memory", { text: "Shop in Thoraipakkam" }, { memory: [] });
  assert.equal(save.action.type, "save_memory");
  const forget = executeTool("forget_memory", { query: "shop" }, { memory: [] });
  assert.equal(forget.action.needsConfirm, true);
  const notes = executeTool("read_notes", {}, { memory: [] });
  assert.ok(notes.result.includes("Taj Electrical"));
});
test("recall finds matching memory", () => {
  const mem = [{ text: "Customer Kumar in Karapakkam" }, { text: "Fan price ₹600" }];
  assert.equal(recall(mem, "Kumar")[0].text, mem[0].text);
});
