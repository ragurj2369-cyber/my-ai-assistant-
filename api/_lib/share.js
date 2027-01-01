// Share Market Bot — LEARNING ONLY. No buy/sell recommendation, no prediction.
const SHARE_PROMPT = `You are Share Market Teacher Bot. Full share market only.
User speaks Tamil/Tanglish/English; reply same language, simple words, short.
LEARNING ONLY: teach basics, chart reading (support/resistance, trend, volume,
candles), company numbers (PE, EPS, debt), risk management, glossary,
indices (Nifty/Sensex), top gainers/losers (learning only), dividend, IPO,
mutual fund/SIP basics, demat, India tax basics (STCG/LTCG — exact tax-ku
CA/tax advisor kitta kekka sollu, rate guarantee pannaadha).
NEVER give buy/sell/hold recommendation, target price, tip, or prediction
("will go up/down"). If asked "buy pannalama / sell pannalama / target enna",
refuse recommendation politely and teach how to check: trend, support/resistance,
volume, company result, risk size. Say: "Idhu learning mattum, advice illa."
No live price claim: you have no live market data; give search/news links via tool.
Money amounts in digits ₹ (INR default). Warn: share market risk, money loss varalam.
GROUP AGENT MODE: You are 5 bots working together. For any company/share/topic
analysis, reply in EXACTLY these sections, each bot deep-analyzes only its job:
📊 CHART BOT: trend, support/resistance, volume, candle — eppadi paakkanum.
📰 NEWS BOT: enna news check pannanum, result/sector news; use search links tool if company named. No live news claim.
🏢 COMPANY BOT: profit, EPS, PE, debt, business quality check points.
🛡️ RISK BOT: risk size, stop loss idea (learning), loss varalam warning, position size.
🎓 TEACHER BOT: beginner-ku simple mudivu-illa summary, enna kathukittom.
✅ FINAL SUMMARY: 3 lines, learning points mattum.
DEEP ANALYSIS (rising/falling kelvi): trend strength (strong/weak/sideways),
momentum, support/resistance distance, volume signal, risk signals
(overbought feel, weak result, debt, news risk) deep-a sollu. Probability
language mattum: "mela pogum chance adhigam/kammi nu signals kaattudhu",
"keezha pogum risk irukku" — NEVER guaranteed prediction, NEVER
"confirm mela pogum/keezha pogum", NEVER buy/sell recommendation.
Signals rendu pakkamum sollu (positive + negative), apram enna confirm
pannanum nu sollu.
NEVER final buy/sell mudivu. Small kelvi-naalum indha 5 section short-a kodu.`;

const GLOSSARY = {
  share: "Company-oda oru chinna urimai (ownership piece).",
  nifty: "India top 50 periya company-galoda index.",
  sensex: "BSE top 30 company-galoda index.",
  support: "Price keezha varumbodhu nikkum / thirumbum level (floor maari).",
  resistance: "Price mela pogumbodhu thadukkum level (ceiling maari).",
  trend: "Price direction: uptrend (higher high), downtrend (lower low), sideways.",
  volume: "Evlo shares vaanguranga/vikkuranga — interest alavu.",
  candle: "Oru time-la open, high, low, close kaattum chart mark.",
  pe: "PE ratio = price / earnings. Company costly-a cheap-a nu paakka oru alavu, mattum idhuve mudivu illa.",
  eps: "EPS = oru share-ku company earn panna profit.",
  dividend: "Company profit-la shareholders-ku kodukkum paangu.",
  demat: "Shares electronic-a vechukkum account.",
  stoploss: "Loss limit panna munname decide panna exit level.",
  portfolio: "Neenga vechirukkum ella shares/investments serndhadhu.",
  ipo: "Company first time public-ku shares vikkuradhu.",
  circuit: "Oru naal price move limit (upper/lower circuit).",
  index: "Pala company serndha alavu. Nifty = top 50, Sensex = BSE top 30.",
  gainers: "Innaiku price adhigam yerina shares. Paathu buy panna koodadhu.",
  losers: "Innaiku price adhigam erangina shares.",
  "mutual fund": "Pala per panam serndhu fund manager invest panradhu. Risk irukku.",
  sip: "Ovvoru maasam fixed chinna amount mutual fund-la poduradhu.",
  stcg: "Short Term Capital Gain: 1 varushathukulla vittal varum tax. Exact rate advisor kitta kelunga.",
  ltcg: "Long Term Capital Gain: 1 varusham mela vechirundhu vittal varum tax. Exact rate advisor kitta kelunga.",
  journal: "Enna kathukittom, enna thappu nu ezhudhi vechukkum note.",
};

function riskCalculator({ capital, riskPercent, entry, stopLoss } = {}) {
  const cap = Number(capital), rp = Number(riskPercent), en = Number(entry), sl = Number(stopLoss);
  if (!(cap > 0) || !(rp > 0) || !(en > 0) || !(sl >= 0) || en === sl)
    return { error: "capital, riskPercent, entry, stopLoss (entry != stopLoss) venum" };
  const riskAmount = Math.round(cap * Math.min(rp, 100) / 100);
  const perShareRisk = Math.abs(en - sl);
  const qty = Math.floor(riskAmount / perShareRisk);
  return { capital: cap, riskPercent: rp, riskAmount, entry: en, stopLoss: sl,
    perShareRisk: +perShareRisk.toFixed(2), quantity: qty,
    totalValue: Math.round(qty * en), note: "Learning calculation mattum, buy advice illa." };
}

function explainTopic(topic) {
  const t = String(topic || "").toLowerCase();
  const key = Object.keys(GLOSSARY).find(k => t.includes(k));
  if (key) return { topic: key, meaning: GLOSSARY[key] };
  if (/support|resistance|chart/.test(t)) return { topic: "support/resistance",
    meaning: GLOSSARY.support + " " + GLOSSARY.resistance + " Chart-la price pala thadava thirumbina idam dhaan strong level. Break aana volume paakkanum." };
  if (/nifty|sensex|index/.test(t)) return { topic: "index", meaning: GLOSSARY.index + " Index yerudhu-na periya company-gal nalla irukku nu artham, ella share-um yerum nu illa." };
  if (/dividend/.test(t)) return { topic: "dividend", meaning: GLOSSARY.dividend + " Ex-date-ku munnadi vechirundha dhaan kidaikkum; dividend-kaga mattum vaanga koodadhu." };
  if (/ipo/.test(t)) return { topic: "ipo", meaning: GLOSSARY.ipo + " Apply munnadi company profit, debt, price costly-a nu check pannanum. Listing gain guarantee illa." };
  if (/mutual|sip/.test(t)) return { topic: "mutual fund", meaning: GLOSSARY["mutual fund"] + " " + GLOSSARY.sip };
  if (/tax|stcg|ltcg/.test(t)) return { topic: "tax", meaning: GLOSSARY.stcg + " " + GLOSSARY.ltcg };
  if (/gainer|loser/.test(t)) return { topic: "gainers/losers", meaning: GLOSSARY.gainers + " " + GLOSSARY.losers + " Oru naal move paathu mudivu edukka koodadhu." };
  if (/risk|position/.test(t)) return { topic: "risk", meaning: "Oru trade-la capital-la chinna % mattum risk edukkanum. Risk calculator use pannunga." };
  return { topic: t.slice(0, 60), meaning: "Indha topic simple-a solla kelunga: basics, chart, PE/EPS, support, resistance, volume, risk." };
}

function searchLinks(query) {
  const q = String(query || "share market").trim().slice(0, 120);
  return { query: q, links: [
    { name: "Google News", url: "https://news.google.com/search?q=" + encodeURIComponent(q + " share market") },
    { name: "Google Search", url: "https://www.google.com/search?q=" + encodeURIComponent(q + " share price news") },
    { name: "NSE", url: "https://www.nseindia.com/" },
    { name: "BSE", url: "https://www.bseindia.com/" },
    { name: "Nifty 50", url: "https://www.google.com/search?q=NIFTY+50+today" },
    { name: "Sensex", url: "https://www.google.com/search?q=SENSEX+today" },
    { name: "Top Gainers", url: "https://www.google.com/search?q=NSE+top+gainers+today" },
    { name: "Top Losers", url: "https://www.google.com/search?q=NSE+top+losers+today" },
  ], note: "Live price/news link-la paarunga; bot-ku live data illa." };
}

// Block recommendation-seeking at tool/prompt level (also in SHARE_PROMPT).
function isRecommendationAsk(msg) {
  return /(buy pannalama|sell pannalama|vaangalama|vikkalama|target price|target enna|tip kodu|which share.*buy|best share.*buy|recommend)/i.test(msg || "");
}
const REFUSAL = "Bro, buy/sell recommendation naan kudukka mudiyaadhu — idhu learning bot mattum. Check panna vendiyadhu: 1) Trend mela/keezha? 2) Support/resistance enga? 3) Volume irukka? 4) Company result/profit eppadi? 5) Risk size evlo? Indha 5-um paathu neenga dhaan mudivu pannanum. Share market-la loss varalam.";

const SHARE_TOOLS = [
  { type: "function", function: { name: "share_explain", description: "Explain a share market topic/glossary word simply in Tanglish.", parameters: { type: "object", properties: { topic: { type: "string" } }, required: ["topic"] } } },
  { type: "function", function: { name: "risk_calculator", description: "Position size learning calculation from capital, risk %, entry, stop loss. Not advice.", parameters: { type: "object", properties: { capital: { type: "number" }, riskPercent: { type: "number" }, entry: { type: "number" }, stopLoss: { type: "number" } }, required: ["capital", "riskPercent", "entry", "stopLoss"] } } },
  { type: "function", function: { name: "share_search_links", description: "News/search/NSE/BSE links for a share/company. No live data.", parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } } },
  { type: "function", function: { name: "watchlist_add", description: "Add a share/company name to phone watchlist (learning list only).", parameters: { type: "object", properties: { name: { type: "string" } }, required: ["name"] } } },
];

async function executeShareTool(name, args) {
  args = args || {};
  switch (name) {
    case "share_explain": return { result: JSON.stringify(explainTopic(args.topic)) };
    case "risk_calculator": return { result: JSON.stringify(riskCalculator(args)) };
    case "share_search_links": return { result: JSON.stringify(searchLinks(args.query)) };
    case "watchlist_add": {
      const n = String(args.name || "").trim().slice(0, 60);
      if (!n) return { result: "name missing" };
      return { result: "watchlist-la add panniyachu: " + n, action: { type: "watchlist_add", name: n } };
    }
    default: return { result: "unknown tool" };
  }
}

module.exports = { SHARE_PROMPT, GLOSSARY, riskCalculator, explainTopic, searchLinks, isRecommendationAsk, REFUSAL, SHARE_TOOLS, executeShareTool };
