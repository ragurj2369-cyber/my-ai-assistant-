// Bill text + WhatsApp quote link.
const { dateTimeIST } = require("./datetime");

function billText(a) {
  const material = Math.max(0, Number(a.material) || 0), labour = Math.max(0, Number(a.labour) || 0);
  const visiting = a.visiting === undefined ? 100 : Math.max(0, Number(a.visiting) || 0);
  const total = material + labour + visiting;
  return ["Taj Electrical and Plumbing and CCTV Services", "Thoraipakkam · Phone/WhatsApp: 7200257369",
    "Date: " + dateTimeIST(), "Customer: " + String(a.customer || "-").slice(0,80),
    "Work: " + String(a.work || "-").slice(0,200),
    "Material: ₹" + material, "Labour: ₹" + labour, "Visiting: ₹" + visiting,
    "TOTAL: ₹" + total, "Payment: Cash / UPI. Thank you!"].join("\n");
}
function whatsappLink(phone, message) {
  const digits = String(phone || "").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
  const base = digits.length === 10 ? "https://wa.me/91" + digits : "https://wa.me/";
  return base + "?text=" + encodeURIComponent(String(message || "").slice(0, 1000));
}

module.exports = { billText, whatsappLink };
