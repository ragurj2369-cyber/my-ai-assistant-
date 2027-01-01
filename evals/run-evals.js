// Concept 27: evals — deterministic routing checks (no AI key needed).
// Full answer-quality evals need a live key; run those manually after deploy.
const cases = require("./evals.json");
const { routeSkill } = require("../api/_lib/skills");
let pass = 0;
for (const c of cases) {
  const got = routeSkill(c.input);
  const ok = got === c.expectSkill;
  if (ok) pass++;
  console.log(`${ok ? "PASS" : "FAIL"} "${c.input}" -> ${got} (expected ${c.expectSkill})`);
}
console.log(`${pass}/${cases.length} evals passed`);
process.exit(pass === cases.length ? 0 : 1);
