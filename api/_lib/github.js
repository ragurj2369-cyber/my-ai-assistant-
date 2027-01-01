// GitHub "hand": commit a file to the user's own repo via GitHub API.
// Needs GITHUB_TOKEN env (fine-grained token, Contents read/write on the
// one repo). Repo fixed by GITHUB_REPO env, default user's assistant repo.
const DEFAULT_REPO = "ragurj2369-cyber/my-ai-assistant-";
const MAX_CONTENT = 60000;

function safePath(p) {
  const s = String(p || "").trim().replace(/^\/+/, "");
  if (!s || s.length > 200 || s.includes("..") || s.includes("\\")) return null;
  if (!/^[A-Za-z0-9._\-\/]+$/.test(s)) return null;
  if (/(^|\/)\.env($|\.)/.test(s)) return null; // never commit secrets files
  return s;
}

async function githubCommit({ path, content, message }, env = process.env, fetchFn = fetch) {
  const token = env.GITHUB_TOKEN;
  if (!token) return { ok: false, error: "GITHUB_TOKEN not set in Vercel env vars" };
  const repo = env.GITHUB_REPO || DEFAULT_REPO;
  const filePath = safePath(path);
  if (!filePath) return { ok: false, error: "bad file path" };
  const text = String(content ?? "");
  if (!text || text.length > MAX_CONTENT) return { ok: false, error: "content empty or too big" };
  const headers = {
    Authorization: "Bearer " + token,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
    "User-Agent": "taj-jarvis-assistant",
  };
  const url = `https://api.github.com/repos/${repo}/contents/${filePath.split("/").map(encodeURIComponent).join("/")}`;
  let sha;
  const getRes = await fetchFn(url, { headers, signal: AbortSignal.timeout(8000) });
  if (getRes.ok) {
    const data = await getRes.json().catch(() => ({}));
    sha = data.sha;
  } else if (getRes.status !== 404) {
    return { ok: false, error: "GitHub read failed " + getRes.status };
  }
  const putRes = await fetchFn(url, {
    method: "PUT",
    headers,
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      message: String(message || "Update " + filePath).slice(0, 200),
      content: Buffer.from(text, "utf8").toString("base64"),
      ...(sha ? { sha } : {}),
    }),
  });
  const data = await putRes.json().catch(() => ({}));
  if (!putRes.ok) return { ok: false, error: "GitHub commit failed " + putRes.status + " " + String(data.message || "").slice(0, 120) };
  return { ok: true, repo, path: filePath, commit: data.commit?.sha?.slice(0, 7), url: data.content?.html_url };
}

module.exports = { githubCommit, safePath, DEFAULT_REPO };
