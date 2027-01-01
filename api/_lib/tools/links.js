// Browser search links + email draft (links only, no live browsing/sending).
function browserSearchLinks(query) {
  const q = String(query || "").trim().slice(0, 200);
  if (!q) return { error: "query missing" };
  const e = encodeURIComponent(q);
  return { query: q, google: "https://www.google.com/search?q=" + e,
    youtube: "https://www.youtube.com/results?search_query=" + e,
    maps: "https://www.google.com/maps/search/" + e,
    note: "Links mattum dhaan, live browsing illa. Tap panni paarunga." };
}
function emailDraft(a) {
  const to = String(a.to || "").trim().slice(0, 120);
  if (to && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { error: "email address sari illa" };
  const subject = String(a.subject || "").trim().slice(0, 150);
  const body = String(a.body || "").trim().slice(0, 1500);
  if (!subject || !body) return { error: "subject + body venum" };
  const mailto = "mailto:" + encodeURIComponent(to) + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
  return { to, subject, body, mailto, note: "Email draft ready. Link tap panna mail app open aagum, neenga dhaan Send pannanum." };
}

module.exports = { browserSearchLinks, emailDraft };
