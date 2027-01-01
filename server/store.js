// Durable JSON store on the VPS disk: jobs, approvals, income ledger.
// Atomic write (tmp + rename) so a power cut mid-write cannot corrupt it.
// Income is recorded ONLY when verified (payment proof seen) — never
// from a draft, listing, or hope. No income guarantee anywhere.
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const id = p => p + "_" + crypto.randomBytes(6).toString("hex");
const now = () => new Date().toISOString();

class Store {
  constructor(root) {
    this.root = root;
    this.file = path.join(root, "state.json");
    fs.mkdirSync(root, { recursive: true });
    this.state = { jobs: [], approvals: [], income: [], runs: {}, heartbeat: null };
    if (fs.existsSync(this.file)) {
      try { Object.assign(this.state, JSON.parse(fs.readFileSync(this.file, "utf8"))); }
      catch { /* keep empty state; corrupt file left untouched for inspection */ }
    }
  }
  save() {
    const tmp = this.file + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2));
    fs.renameSync(tmp, this.file);
  }
  heartbeat() { this.state.heartbeat = now(); this.save(); }

  addJob(stream, kind, detail = {}) {
    const job = { id: id("job"), stream, kind, status: "queued",
      createdAt: now(), detail, result: null, error: null };
    this.state.jobs.push(job); this.save(); return job;
  }
  finishJob(jobId, status, result = null, error = null) {
    const j = this.state.jobs.find(x => x.id === jobId);
    if (!j) return null;
    Object.assign(j, { status, result, error, finishedAt: now() });
    this.save(); return j;
  }
  // Risky/outward step (publish, list for sale, message client, upload):
  // parked here until owner/Muse approves. Bot never self-approves.
  requestApproval(stream, action, summary, payload = {}) {
    const a = { id: id("apr"), stream, action, summary, payload,
      status: "pending", createdAt: now(), decidedAt: null };
    this.state.approvals.push(a); this.save(); return a;
  }
  decideApproval(approvalId, approved) {
    const a = this.state.approvals.find(x => x.id === approvalId);
    if (!a || a.status !== "pending") return null;
    a.status = approved ? "approved" : "rejected"; a.decidedAt = now();
    this.save(); return a;
  }
  pendingApprovals() { return this.state.approvals.filter(a => a.status === "pending"); }

  recordIncome(stream, amountInr, proof) {
    if (!(amountInr > 0) || !proof) throw new Error("income needs amount>0 and proof");
    const row = { id: id("inc"), stream, amountInr, proof, at: now() };
    this.state.income.push(row); this.save(); return row;
  }
  incomeTotal(stream) {
    return this.state.income
      .filter(r => !stream || r.stream === stream)
      .reduce((s, r) => s + r.amountInr, 0);
  }
  // Scheduler dedupe: one run per stream per scheduled slot per IST day,
  // survives restarts (phone off / VPS reboot safe).
  markRun(key) { this.state.runs[key] = now(); this.save(); }
  hasRun(key) { return !!this.state.runs[key]; }

  writeDraft(streamDir, filename, content) {
    fs.mkdirSync(streamDir, { recursive: true });
    const safe = path.basename(filename).replace(/[^\w.\- ]/g, "_");
    const file = path.join(streamDir, safe);
    fs.writeFileSync(file, content);
    return file;
  }
}
module.exports = { Store };
