// Concept 26: Observability — structured JSON logs.
// Privacy (Concept 21): never log message text, passwords, or API keys.
function logEvent(event, fields = {}) {
  const safe = { ts: new Date().toISOString(), event };
  for (const [k, v] of Object.entries(fields)) {
    if (/key|password|token|message|content/i.test(k)) continue;
    safe[k] = v;
  }
  console.log(JSON.stringify(safe));
}
module.exports = { logEvent };
