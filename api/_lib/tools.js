// Concept 12: tools. Save/forget/preference tools return an "action" that
// the phone applies to localStorage (see memory.js for why).
// Concept 14: human collaboration — forget_memory needs user confirmation
// on the phone before it is applied.
const { readNotes, recall } = require("./memory");
const { githubCommit } = require("./github");

const TOOLS = [
  { type: "function", function: { name: "read_notes", description: "Read saved business notes file.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "recall_memory", description: "Search saved memories.", parameters: { type: "object", properties: { query: { type: "string" } } } } },
  { type: "function", function: { name: "save_memory", description: "Save a lasting fact to remember.", parameters: { type: "object", properties: { text: { type: "string" } }, required: ["text"] } } },
  { type: "function", function: { name: "forget_memory", description: "Forget memories matching text. User must confirm on phone.", parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } } },
  { type: "function", function: { name: "save_preference", description: "Save a user preference, e.g. reply style.", parameters: { type: "object", properties: { key: { type: "string" }, value: { type: "string" } }, required: ["key", "value"] } } },
  { type: "function", function: { name: "github_commit", description: "Write/commit a code or text file to the user's GitHub repo. ONLY when user explicitly asks to upload/commit/save code to GitHub. Give full file content.", parameters: { type: "object", properties: { path: { type: "string" }, content: { type: "string" }, message: { type: "string" } }, required: ["path", "content"] } } },
  { type: "function", function: { name: "quote_calculator", description: "Calculate a job quote total.", parameters: { type: "object", properties: { items: { type: "array", items: { type: "object", properties: { name: { type: "string" }, qty: { type: "number" }, materialPrice: { type: "number" }, labour: { type: "number" } }, required: ["name"] } } }, required: ["items"] } } },
];

function quoteCalculator(items) {
  if (!Array.isArray(items) || !items.length) return { error: "no items" };
  let materialTotal = 0, labourTotal = 0;
  const lines = items.slice(0, 30).map((it) => {
    const qty = Math.max(0, Number(it.qty) || 1);
    const material = Math.max(0, Number(it.materialPrice) || 0) * qty;
    const labour = Math.max(0, Number(it.labour) || 0);
    materialTotal += material; labourTotal += labour;
    return { name: String(it.name || "job").slice(0, 80), qty, material, labour, subtotal: material + labour };
  });
  return { lines, materialTotal, labourTotal, grandTotal: materialTotal + labourTotal, currency: "INR" };
}

// Returns { result: string for the model, action?: object for the phone }
async function executeTool(name, args, ctx) {
  args = args || {};
  switch (name) {
    case "read_notes":
      return { result: readNotes() };
    case "recall_memory": {
      const hits = recall(ctx.memory || [], args.query);
      return { result: hits.length ? hits.map((m) => "- " + m.text).join("\n") : "no saved memory" };
    }
    case "save_memory": {
      const text = String(args.text || "").trim().slice(0, 500);
      if (!text) return { result: "nothing to save" };
      return { result: "saved: " + text, action: { type: "save_memory", text } };
    }
    case "forget_memory": {
      const query = String(args.query || "").trim().slice(0, 200);
      if (!query) return { result: "nothing to forget" };
      return { result: "waiting for user confirmation to forget: " + query,
               action: { type: "forget_memory", query, needsConfirm: true } };
    }
    case "save_preference": {
      const key = String(args.key || "").trim().slice(0, 60);
      const value = String(args.value || "").trim().slice(0, 200);
      if (!key || !value) return { result: "preference incomplete" };
      return { result: `preference saved: ${key} = ${value}`,
               action: { type: "save_preference", key, value } };
    }
    case "github_commit": {
      const out = await githubCommit(args);
      return { result: out.ok ? `GitHub commit done: ${out.path} (${out.commit}) ${out.url || ""}` : "GitHub commit failed: " + out.error };
    }
    case "quote_calculator":
      return { result: JSON.stringify(quoteCalculator(args.items)) };
    default:
      return { result: "unknown tool" };
  }
}

module.exports = { TOOLS, executeTool, quoteCalculator };
