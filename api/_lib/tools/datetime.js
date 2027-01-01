// IST date/time, calendar event (.ics + Google link), scheduled reminder.
function dateTimeIST(now = new Date()) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).format(now) + " IST";
}

// Parse "2027-01-02 10:00" / "2027-01-02T10:00" as IST, or full ISO with tz.
function parseWhen(s) {
  const raw = String(s || "").trim();
  if (!raw) return null;
  let d;
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(raw)) d = new Date(raw.replace(" ", "T") + "+05:30");
  else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) d = new Date(raw + "T09:00:00+05:30");
  else d = new Date(raw);
  return isNaN(d) ? null : d;
}
const icsStamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsEsc = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n").slice(0, 500);
function calendarEvent(a) {
  const title = String(a.title || "").trim().slice(0, 120);
  const start = parseWhen(a.start);
  if (!title || !start) return { error: "title + start date/time venum, eg: 2027-01-02 10:00" };
  const mins = Math.min(24 * 60, Math.max(5, Number(a.durationMinutes) || 60));
  const end = new Date(start.getTime() + mins * 60000);
  const details = String(a.details || "").slice(0, 500), location = String(a.location || "").slice(0, 200);
  const google = "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(title) +
    "&dates=" + icsStamp(start) + "/" + icsStamp(end) +
    (details ? "&details=" + encodeURIComponent(details) : "") +
    (location ? "&location=" + encodeURIComponent(location) : "");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Taj Jarvis//EN", "BEGIN:VEVENT",
    "UID:" + start.getTime() + "@taj-jarvis", "DTSTAMP:" + icsStamp(new Date()),
    "DTSTART:" + icsStamp(start), "DTEND:" + icsStamp(end),
    "SUMMARY:" + icsEsc(title),
    ...(details ? ["DESCRIPTION:" + icsEsc(details)] : []),
    ...(location ? ["LOCATION:" + icsEsc(location)] : []),
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  return { title, startIST: dateTimeIST(start), googleCalendar: google, ics,
    note: "Google Calendar link tap pannunga, illa .ics file download panni open pannunga." };
}
function scheduleReminder(a, now = Date.now()) {
  const text = String(a.text || "").trim().slice(0, 300);
  if (!text) return { error: "reminder text venum" };
  let at = null;
  if (a.minutesFromNow) at = now + Math.max(1, Number(a.minutesFromNow)) * 60000;
  else { const d = parseWhen(a.at); if (d) at = d.getTime(); }
  if (!at || at <= now) return { error: "future time venum, eg: 2027-01-02 10:00 illa minutesFromNow" };
  return { text, at, whenIST: dateTimeIST(new Date(at)) };
}

module.exports = { dateTimeIST, parseWhen, calendarEvent, scheduleReminder };
