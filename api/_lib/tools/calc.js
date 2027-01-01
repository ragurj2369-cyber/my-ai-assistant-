// Calculator / unit convert / quote maths. Safe parser, NO eval.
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

// Safe calculator: tokenise + shunting-yard, NO eval/Function.
function calculate(expr) {
  const src = String(expr || "").replace(/₹|,/g, "").replace(/x/gi, "*").trim();
  if (!src || src.length > 120 || !/^[0-9+\-*/(). %]+$/.test(src)) return { error: "expression puriyala, eg: 600+250*2" };
  const toks = src.match(/\d+(?:\.\d+)?|[+\-*/()%]/g) || [];
  if (toks.join("") !== src.replace(/\s/g, "")) return { error: "expression puriyala" };
  const prec = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2 };
  const out = [], ops = []; let prev = null;
  for (const t of toks) {
    if (/^\d/.test(t)) { out.push(Number(t)); prev = "num"; }
    else if (t === "(") { if (prev === "num") return { error: "expression thappu" }; ops.push(t); prev = "("; }
    else if (t === ")") { while (ops.length && ops[ops.length-1] !== "(") out.push(ops.pop()); if (!ops.length) return { error: "bracket thappu" }; ops.pop(); prev = "num"; }
    else { if (prev !== "num") { if (t === "-") { out.push(0); } else return { error: "expression thappu" }; }
      while (ops.length && prec[ops[ops.length-1]] >= prec[t]) out.push(ops.pop());
      ops.push(t); prev = "op"; }
  }
  while (ops.length) { const o = ops.pop(); if (o === "(") return { error: "bracket thappu" }; out.push(o); }
  const st = [];
  for (const t of out) {
    if (typeof t === "number") st.push(t);
    else { const b = st.pop(), a = st.pop(); if (a === undefined || b === undefined) return { error: "expression thappu" };
      if ((t === "/" || t === "%") && b === 0) return { error: "zero-vachu divide panna mudiyaadhu" };
      st.push(t === "+" ? a+b : t === "-" ? a-b : t === "*" ? a*b : t === "/" ? a/b : a%b); }
  }
  if (st.length !== 1 || !isFinite(st[0])) return { error: "expression thappu" };
  return { expression: src, result: Math.round(st[0] * 100) / 100 };
}
const UNITS = { // to base: mm, gram, ml, watt
  mm:["len",1], cm:["len",10], inch:["len",25.4], in:["len",25.4], feet:["len",304.8], ft:["len",304.8], meter:["len",1000], metre:["len",1000], m:["len",1000], km:["len",1e6],
  gram:["wt",1], g:["wt",1], kg:["wt",1000], litre:["vol",1000], liter:["vol",1000], l:["vol",1000], ml:["vol",1],
  watt:["pow",1], w:["pow",1], kw:["pow",1000], hp:["pow",745.7],
};
function unitConvert(value, from, to) {
  const v = Number(value), f = UNITS[String(from||"").toLowerCase().trim()], t = UNITS[String(to||"").toLowerCase().trim()];
  if (!isFinite(v) || !f || !t) return { error: "unit puriyala. inch, mm, cm, feet, meter, kg, gram, litre, ml, hp, watt use pannunga" };
  if (f[0] !== t[0]) return { error: "indha rendu unit-um convert panna mudiyaadhu" };
  return { value: v, from, to, result: Math.round((v * f[1] / t[1]) * 10000) / 10000 };
}

module.exports = { quoteCalculator, calculate, unitConvert };
