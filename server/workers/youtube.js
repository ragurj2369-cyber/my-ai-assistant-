// YouTube worker: prepares video package 24/7 on the VPS.
// Slots (IST): 08:00 + 13:00 trending-edit drafts, 19:16 Taj tip.
// Approved Taj style is baked into the script prompt. Rendering uses
// ffmpeg ONLY if the owner/apps dropped image+audio into data/youtube/inbox;
// otherwise it honestly reports "script ready, assets pending".
// Upload happens only when YOUTUBE_* OAuth keys exist AND either
// YOUTUBE_AUTO_POST=1 (owner opt-in) or an approval was granted.
// Original/licensed material only — never re-upload others' videos.
"use strict";
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");

const STYLE = `Tamil vertical Short 30-45s. Subject bright, close-up, filling
frame; small minimal letters; red arrow/circle on the exact part explained;
simple animation, not static slides; ONE small Tamil-script subtitle line at
bottom in sync; caring tone. Closing like/subscribe/comment line EXACTLY:
"பிடிச்சிருந்தா ஒரு லைக் போடுங்க, சேனலை சப்ஸ்கிரைப் பண்ணிக்கோங்க, அப்புறம் உங்க சந்தேகம் இருந்தா கமெண்ட்ல சொல்லிட்டு போங்க."
End card: Call/WhatsApp 7200257369. Description: business, Open 24 Hours,
hashtags, Amazon affiliate link placeholder + disclosure, small note
"Amazon link description-ல இருக்கு". Not made for kids.`;

function slotKind(time) { return time === "19:16" ? "taj-tip" : "trending-edit"; }

async function renderIfAssets(dir, today) {
  const inbox = path.join(dir, "inbox");
  if (!fs.existsSync(inbox)) return { rendered: false, reason: "no inbox assets" };
  const files = fs.readdirSync(inbox);
  const img = files.find(f => /\.(png|jpe?g)$/i.test(f));
  const aud = files.find(f => /\.(mp3|wav|m4a)$/i.test(f));
  if (!img || !aud) return { rendered: false, reason: "need image + audio in inbox" };
  const out = path.join(dir, `video-${today}.mp4`);
  await new Promise((resolve, reject) => execFile("ffmpeg",
    ["-y", "-loop", "1", "-i", path.join(inbox, img), "-i", path.join(inbox, aud),
     "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920",
     "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", out],
    { timeout: 180000 }, e => e ? reject(e) : resolve()));
  return { rendered: true, file: out };
}

async function uploadVideo({ file, title, description, tags, env }) {
  const tok = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.YOUTUBE_CLIENT_ID || "",
      client_secret: env.YOUTUBE_CLIENT_SECRET || "",
      refresh_token: env.YOUTUBE_REFRESH_TOKEN || "", grant_type: "refresh_token" }),
  }).then(r => r.json());
  if (!tok.access_token) throw new Error("YouTube token failed");
  const buf = fs.readFileSync(file);
  const start = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    { method: "POST", headers: { Authorization: "Bearer " + tok.access_token,
        "Content-Type": "application/json", "X-Upload-Content-Type": "video/mp4",
        "X-Upload-Content-Length": String(buf.length) },
      body: JSON.stringify({ snippet: { title, description, tags, categoryId: "27" },
        status: { privacyStatus: "public", selfDeclaredMadeForKids: false } }) });
  const session = start.headers.get("location");
  if (!session) throw new Error("YouTube upload session failed " + start.status);
  const up = await fetch(session, { method: "PUT",
    headers: { "Content-Type": "video/mp4" }, body: buf }).then(r => r.json());
  if (!up.id) throw new Error("YouTube upload failed");
  return "https://youtube.com/shorts/" + up.id;
}

async function run(ctx) {
  const kind = slotKind(ctx.slotTime || "19:16");
  const { text, providerUsed } = await ctx.draft(
    `Prepare one ${kind} YouTube package. ${STYLE}
     Give: Tamil title with #Shorts, hook line, shot-by-shot script with
     voiceover text, on-screen red-arrow moments, description, tags.
     New topic, do not repeat: MCB/RCCB, earthing, tap washer, CCTV height,
     switch spark, CPVC vs PVC, CCTV playback, extension overload, flush
     tank, CCTV night blur. Trending edits must be original material.`);
  const pkg = ctx.store.writeDraft(ctx.stream.dir,
    `youtube-${kind}-${ctx.today}-${(ctx.slotTime || "").replace(":", "")}.md`, text);
  const render = await renderIfAssets(ctx.stream.dir, ctx.today)
    .catch(e => ({ rendered: false, reason: "ffmpeg: " + e.message }));
  let uploaded = null;
  const mayPost = ctx.config.youtubeKeys && render.rendered &&
    (ctx.config.youtubeAutoPost || ctx.stream.autoPublish);
  if (mayPost) {
    uploaded = await uploadVideo({ file: render.file,
      title: "Taj Electrical Tip #Shorts", description: text.slice(0, 4000),
      tags: ["electrical", "tamil", "shorts"], env: ctx.config.env });
  }
  const approval = uploaded ? null : ctx.store.requestApproval("youtube",
    "post_youtube_video",
    `YouTube ${kind} package ready: ${pkg}` +
      (render.rendered ? " (MP4 rendered)" : ` (not rendered: ${render.reason})`),
    { file: pkg, mp4: render.file || null, kind });
  return { file: pkg, providerUsed, kind, rendered: render.rendered,
    renderReason: render.reason || null, uploaded,
    approvalId: approval && approval.id,
    note: uploaded ? "Uploaded: " + uploaded
      : "Draft/package only. Post after approval + YouTube OAuth keys." };
}
module.exports = { run, slotKind, renderIfAssets, uploadVideo, STYLE };
