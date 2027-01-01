// Auto-think agent loop: plan -> choose tool -> do -> check result ->
// continue until done. Safe tools run automatically. Risky tools
// (forget/delete, GitHub commit) and send tools (WhatsApp/email open)
// run only when the user explicitly asked for that action, or after a
// confirm tap. Payment wording always needs one confirm.
// Honest limit: tools are links/drafts/phone actions — no live browsing,
// no other-app/account control, no auto-send, no payment execution.
const { toolRisk } = require("./tools/index");

const AGENT_PROMPT = `AGENT MODE: Think and work by yourself, step by step.
1) Plan silently: what steps, which tools, in what order.
2) Use tools yourself for every step you can do — do not just explain or
   ask permission for safe steps (calculate, search link, save job/reminder/
   expense/customer/memory, bill, briefing, calendar link, schedule).
3) After each tool result, check it. If it failed, try a corrected call or
   another tool once; do not repeat the exact same call.
4) Stop only when the work is done, or you truly need missing info from
   the user (e.g. customer phone, amount), or a risky/send/payment step
   needs their confirm.
5) Final reply: short Tanglish/Tamil — enna plan, enna mudinjiduchu,
   enna pending/confirm venum. Amounts in digits ₹. Never claim a send,
   payment, upload or browsing happened if the tool result does not say so.`;

const MAX_STEPS = 6;        // model turns with tools
const MAX_TOOL_CALLS = 10;  // total tool executions per request

// Did the user explicitly ask for this risky/send action in this message?
const EXPLICIT = {
  whatsapp_link: /whatsapp|வாட்ஸ்அப்/i,
  email_draft: /email|mail|மின்னஞ்சல்/i,
  github_commit: /github|upload|commit|push/i,
  forget_memory: /forget|delete|marandhu|மறந்து|அழி/i,
};
const CONFIRM_RE = /confirm|ok pannu|seri pannu|உறுதி/i;
const PAYMENT_RE = /pay pannu|payment (anuppu|send|pannu)|upi (pay|anuppu)|panam anuppu|பணம் அனுப்பு/i;

function needsConfirm(name, args, userMessage) {
  const risk = toolRisk(name);
  if (risk === "safe") return false;
  const msg = String(userMessage || "");
  const confirmed = CONFIRM_RE.test(msg);
  if (confirmed) return false; // user tapped/said confirm
  // Payment wording in the outgoing message: ask once, even if asked.
  if (risk === "send" && PAYMENT_RE.test(JSON.stringify(args || {}))) return true;
  const asked = EXPLICIT[name] && EXPLICIT[name].test(msg);
  return !asked; // spontaneous risky/send step -> ask first
}

function confirmSummary(name, args) {
  args = args || {};
  if (name === "whatsapp_link") return "WhatsApp message: " + String(args.message || "").slice(0, 200) + (args.phone ? " (phone " + args.phone + ")" : "");
  if (name === "email_draft") return "Email: " + String(args.subject || "").slice(0, 120) + (args.to ? " to " + args.to : "");
  if (name === "github_commit") return "GitHub upload: " + String(args.path || "").slice(0, 120);
  if (name === "forget_memory") return "Forget memory: " + String(args.query || "").slice(0, 120);
  return name;
}

// callModel(messages, toolsOrNull) -> assistant message {content, tool_calls}
// execute(name, args, ctx) -> {result, action?}
async function runAgentLoop({ callModel, execute, tools, system, chat, ctx, userMessage, maxSteps = MAX_STEPS }) {
  const messages = [{ role: "system", content: system }, ...chat];
  const actions = [], steps = [], seen = new Set(), failures = {};
  let toolCalls = 0;
  for (let step = 0; step < maxSteps; step++) {
    const msg = await callModel(messages, tools);
    if (!msg) throw new Error("empty response");
    if (!msg.tool_calls?.length) return { reply: msg.content, actions, steps };
    messages.push(msg);
    for (const call of msg.tool_calls) {
      const name = call.function.name;
      let args = {};
      try { args = JSON.parse(call.function.arguments || "{}"); } catch { /* keep {} */ }
      const reply = (content) => messages.push({ role: "tool", tool_call_id: call.id, content: String(content).slice(0, 2000) });
      const key = name + ":" + JSON.stringify(args);
      if (seen.has(key)) { steps.push({ tool: name, status: "skipped_duplicate" }); reply("already done, same call skipped. Continue with next step or final reply."); continue; }
      seen.add(key);
      if (toolCalls >= MAX_TOOL_CALLS) { steps.push({ tool: name, status: "skipped_limit" }); reply("tool limit reached. Give final reply with what is done and what is pending."); continue; }
      if (needsConfirm(name, args, userMessage)) {
        const summary = confirmSummary(name, args);
        steps.push({ tool: name, status: "needs_confirm" });
        actions.push({ type: "agent_confirm", tool: name, summary,
          confirmText: "Confirm pannu: " + summary });
        reply("NOT executed — user confirmation needed first for: " + summary +
          ". Tell user this one step is waiting for their confirm tap. Other safe steps continue.");
        continue;
      }
      toolCalls++;
      try {
        const { result, action } = await execute(name, args, ctx);
        if (action) actions.push(action);
        const failed = /^(unknown tool|.*\b(error|failed|missing|puriyala|thappu|venum|sari illa)\b)/i.test(String(result)) && String(result).length < 300;
        if (failed) failures[name] = (failures[name] || 0) + 1;
        steps.push({ tool: name, status: failed ? "error" : "done" });
        reply(result + (failed && failures[name] >= 2 ? "\nThis tool failed twice. Do not retry it; tell user plainly and finish other steps." : ""));
      } catch (e) {
        failures[name] = (failures[name] || 0) + 1;
        steps.push({ tool: name, status: "error" });
        reply("tool error: " + String(e.message || e).slice(0, 200) + ". Try corrected call or finish without it.");
      }
    }
  }
  // Steps exhausted: one final turn without tools to summarize honestly.
  messages.push({ role: "user", content: "Step limit. Ippo final reply kodu: enna mudinjiduchu, enna pending, user enna pannanum. Tool call pannaadha." });
  const msg = await callModel(messages, null);
  return { reply: msg?.content || "Velai partial-a mudinjiduchu bro, meedhi pending.", actions, steps };
}

module.exports = { AGENT_PROMPT, MAX_STEPS, MAX_TOOL_CALLS, needsConfirm, confirmSummary, runAgentLoop };
