// Taj server bot — 24/7 daemon for the ArixByte VPS.
// Phone off/locked does not matter: this runs on the server under systemd
// (deploy/taj-bot.service, Restart=always, starts on boot).
// Streams run separately; four apps draft, Muse/owner approves outward
// steps (publish/list/message/upload) via the approval queue.
// Start:  node server/bot.js        (after env is set on the server)
// Health: GET /health   Status: GET /status (x-app-password header)
// Approve: POST /approve {id, approved:true} (x-app-password header)
"use strict";
const http = require("http");
const { loadConfig, istParts } = require("./config");
const { Store } = require("./store");
const { draft, providerStatus } = require("./ai");
const { dueSlots } = require("./scheduler");
const { toolStatus } = require("./free-tools");

const WORKERS = {
  freelancing: require("./workers/freelancing"),
  book: require("./workers/book"),
  youtube: require("./workers/youtube"),
  content: require("./workers/content"),
  picture: require("./workers/picture"),
};

async function runStream(config, store, streamName, slotTime, deps = {}) {
  const stream = config.streams[streamName];
  if (!stream) throw new Error("unknown stream " + streamName);
  if (config.killSwitch) return { skipped: "kill switch on" };
  const job = store.addJob(streamName, "scheduled", { slotTime });
  const ctx = { config, store, stream, slotTime,
    today: istParts(new Date(), config.timezone).date,
    draft: task => (deps.draft || draft)({
      stream: streamName, provider: stream.provider, task, env: config.env }) };
  try {
    const result = await (deps.workers || WORKERS)[streamName].run(ctx);
    store.finishJob(job.id, "done", result);
    return { jobId: job.id, ...result };
  } catch (e) {
    store.finishJob(job.id, "failed", null, String(e.message || e));
    return { jobId: job.id, error: String(e.message || e) };
  }
}

async function tick(config, store, deps = {}) {
  store.heartbeat();
  const out = [];
  for (const slot of dueSlots(config, store)) {
    store.markRun(slot.key); // mark first: crash mid-run must not loop-spam
    out.push({ stream: slot.stream.name, slotTime: slot.slotTime,
      ...(await runStream(config, store, slot.stream.name, slot.slotTime, deps)) });
  }
  return out;
}

function status(config, store) {
  return { ok: true, heartbeat: store.state.heartbeat,
    killSwitch: config.killSwitch,
    providers: providerStatus(config.env),
    streams: Object.values(config.streams).map(s => ({
      name: s.name, label: s.label, enabled: s.enabled, provider: s.provider,
      timesIST: s.times, autoPublish: s.autoPublish,
      verifiedIncomeInr: store.incomeTotal(s.name) })),
    freeTools: toolStatus(config.env, { dataRoot: config.root }),
    pendingApprovals: store.pendingApprovals(),
    recentJobs: store.state.jobs.slice(-10),
    note: "Income shown is verified-only. Drafts/listings are not income." };
}

function serve(config, store) {
  const authed = req => config.appPassword &&
    req.headers["x-app-password"] === config.appPassword;
  const server = http.createServer(async (req, res) => {
    const send = (code, obj) => { res.writeHead(code,
      { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };
    try {
      if (req.url === "/health") return send(200,
        { ok: true, heartbeat: store.state.heartbeat });
      if (!authed(req)) return send(401, { error: "x-app-password needed" });
      if (req.url === "/status") return send(200, status(config, store));
      if (req.url === "/approve" && req.method === "POST") {
        let body = ""; for await (const c of req) body += c;
        const { id, approved } = JSON.parse(body || "{}");
        const a = store.decideApproval(id, !!approved);
        return a ? send(200, { ok: true, approval: a })
                 : send(404, { error: "pending approval not found" });
      }
      return send(404, { error: "not found" });
    } catch (e) { return send(500, { error: String(e.message || e) }); }
  });
  server.listen(config.port, config.host);
  return server;
}

if (require.main === module) {
  const config = loadConfig();
  const store = new Store(config.root);
  serve(config, store);
  console.log(`taj-bot up on ${config.host}:${config.port}, data=${config.root}` +
    (config.killSwitch ? " (KILL SWITCH ON)" : ""));
  const loop = () => tick(config, store)
    .then(r => r.forEach(x => console.log(JSON.stringify(x))))
    .catch(e => console.error("tick failed", e));
  loop();
  setInterval(loop, config.tickMs);
  for (const sig of ["SIGTERM", "SIGINT"])
    process.on(sig, () => { store.heartbeat(); process.exit(0); });
}
module.exports = { runStream, tick, status, serve, WORKERS };
