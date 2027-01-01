#!/usr/bin/env node
// Owner/Muse control from SSH on the VPS:
//   node server/cli.js status
//   node server/cli.js tools            (free-tools connect status)
//   node server/cli.js grammar "text"   (LanguageTool English check, no key)
//   node server/cli.js run <freelancing|book|youtube|content|picture>
//   node server/cli.js approve <approvalId> [reject]
//   node server/cli.js income <stream> <amountInr> "<proof e.g. UPI ref>"
"use strict";
const { loadConfig } = require("./config");
const { Store } = require("./store");
const { runStream, status } = require("./bot");
const { toolStatus, languageToolCheck } = require("./free-tools");

(async () => {
  const config = loadConfig();
  const store = new Store(config.root);
  const [cmd, a, b, c] = process.argv.slice(2);
  if (cmd === "status") console.log(JSON.stringify(status(config, store), null, 2));
  else if (cmd === "tools") {
    const t = toolStatus(config.env, { dataRoot: config.root });
    for (const x of t.tools)
      console.log(`${x.state.padEnd(13)} ${x.name} (${x.connect}) — ${x.use}` +
        (x.state === "needs-key" ? `  [env: ${x.envNeeded.join(", ")}]` : ""));
    console.log(JSON.stringify(t.summary));
    console.log(t.note);
  }
  else if (cmd === "grammar") console.log(JSON.stringify(
    await languageToolCheck(process.argv.slice(3).join(" "),
      { env: config.env }), null, 2));
  else if (cmd === "run") console.log(JSON.stringify(
    await runStream(config, store, a, "manual"), null, 2));
  else if (cmd === "approve") console.log(JSON.stringify(
    store.decideApproval(a, b !== "reject") || { error: "not pending" }, null, 2));
  else if (cmd === "income") console.log(JSON.stringify(
    store.recordIncome(a, Number(b), c), null, 2));
  else { console.error("usage: status | tools | grammar \"text\" | run <stream> | approve <id> [reject] | income <stream> <₹> <proof>");
    process.exit(2); }
})().catch(e => { console.error(e.message || e); process.exit(1); });
