// YouTube upload via Data API v3 (resumable). POST with x-app-password:
// { title, description, tags:[], videoUrl }  -> uploads that MP4 as public Short/video.
// Needs env: YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN
// (OAuth consent once by channel owner; scope youtube.upload).
const { passwordOk } = require("./_lib/guardrails");

async function accessToken() {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.YOUTUBE_CLIENT_ID || "",
      client_secret: process.env.YOUTUBE_CLIENT_SECRET || "",
      refresh_token: process.env.YOUTUBE_REFRESH_TOKEN || "",
      grant_type: "refresh_token",
    }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error("YouTube token failed: " + JSON.stringify(j).slice(0, 200));
  return j.access_token;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const pw = process.env.APP_PASSWORD || process.env.app_password;
  if (!pw || !passwordOk(req.headers["x-app-password"], pw)) return res.status(401).json({ error: "Wrong app password" });
  try {
    const { title, description = "", tags = [], videoUrl } = req.body || {};
    if (!title || !videoUrl) return res.status(400).json({ error: "title and videoUrl needed" });
    const token = await accessToken();
    const video = await fetch(videoUrl);
    if (!video.ok) throw new Error("video download failed " + video.status);
    const buf = Buffer.from(await video.arrayBuffer());
    // Start resumable session
    const start = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Upload-Content-Type": "video/mp4",
        "X-Upload-Content-Length": String(buf.length),
      },
      body: JSON.stringify({
        snippet: { title, description, tags, categoryId: "27" },
        status: { privacyStatus: "public", selfDeclaredMadeForKids: false },
      }),
    });
    const session = start.headers.get("location");
    if (!session) throw new Error("upload session failed " + start.status);
    const up = await fetch(session, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: buf });
    const j = await up.json();
    if (!j.id) throw new Error("upload failed: " + JSON.stringify(j).slice(0, 200));
    return res.status(200).json({ ok: true, id: j.id, url: "https://youtube.com/shorts/" + j.id });
  } catch (e) {
    return res.status(500).json({ ok: false, error: String(e.message || e) });
  }
};
