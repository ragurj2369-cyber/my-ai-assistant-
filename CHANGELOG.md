# Changelog
## Free tools connect layer — 2027-01-01 (local, upload/deploy pending)
- Screenshot "Paid vs Free" 14 free tools registry `server/free-tools.js`:
  self-host (n8n/OpenCode/Cline/Obsidian/Open Design), API+key
  (Hypewave/Hedra/MiniMax/Ideogram/Nano Banana via Gemini), web-only
  (ViralityAI/VistaCreate/Meet Transcription). LanguageTool public API
  key illama ready (`cli.js grammar`). Honest status, no fake connected.
  Bot `/status` + `cli.js tools` + app Free Tools card. Tests 42/42.
## 2.1.0 — 2027-01-01 Personal Agent dashboard (local, upload pending)
- Premium Manus-like dashboard: greeting, stats, Agent Mode, big Quick Velai buttons, Jobs Tracker, Reminders (phone localStorage), Google search, photo help preview.
- Backend tools: add_job, add_reminder, daily_briefing, task_plan, web_search_link + planner/briefing/jobtracker skills. No new paid keys. Password/voice/WhatsApp/YouTube intact. Tests 12/12.
## 2.0.0 — Fulfilled version (local build, not yet pushed)
- Memory + preferences + business notes, skills router, 6 tools,
  guardrails, kill switch, backup/undo, feedback, tests + evals.
  See README.md for the 31-concept status table.
## 1.0.0 — Original
- Tamil chat/voice, password, Groq→Gemini→OpenRouter, read_notes tool.

## Hand tools (personal assistant)
- Calculator (safe, no eval), unit convert, IST date/time, expense tracker, customer list, bill print/PDF, WhatsApp quote link, notes export, reminder notify. No new paid key.

## Browser/email/calendar/photo/schedule + voice auto actions
- Browser search links (Google/YouTube/Maps, Google auto-open), email draft mailto (user taps Send), calendar Google link + .ics download, schedule reminder notification at time (app open irundha / due check).
- Photo: preview + downscale + Gemini vision via existing GEMINI_API_KEY; key/model fail-na honest message, preview mattum.
- Voice/text local commands: "search pannu X", "youtube search X", "maps X", "whatsapp open", "youtube studio open", "call 10digit" — AI wait illama auto open. Tool actions (WhatsApp/email/calendar/search) auto open_url, popup block-na tap link.
- Code skill: voice-la code ezhudha, GitHub upload-ku github_commit; auto upload-ku Vercel GITHUB_TOKEN one-time venum.
- Honest limit: other apps/accounts control, live browsing, email auto-send — server/keys illama mudiyaadhu.

## Auto-think agent loop + tools folder
- Agent loop (api/_lib/agent.js): plan -> choose tools -> do safe steps automatically -> check result -> continue (max 6 steps / 10 tool calls, duplicate calls skipped, failure retry guidance, honest partial summary at limit). Steps trace (agentSteps) phone-la kaattum.
- Ask only for risky/send/payment: forget/delete, GitHub commit, WhatsApp/email send-open — user explicitly ketta dhaan auto, illana phone-la Confirm button varum. Payment wording eppavum oru confirm.
- Tools thani folder: api/_lib/tools/{definitions,calc,datetime,business,links,index}.js + risk levels; api/_lib/tools.js shim, pazhaya imports break aagadhu. Vercel-safe (plain CommonJS).
- Honest limit: live browsing / vera app control / auto-send / payment execution illa — links/drafts/phone actions mattum.

## AI providers: ChatGPT + Claude + Gemini + Copilot slot
- Router (api/_lib/providers.js): Groq -> Gemini -> OpenRouter -> ChatGPT (OPENAI_API_KEY) -> Claude (ANTHROPIC_API_KEY) -> Copilot slot (Azure OpenAI). Best available first; user names one ("Claude-la kelu" / "ChatGPT use pannu") or AI_PROVIDER pin -> that one first, others fallback. Keys env only, no keys in code.
- Claude: Anthropic Messages API + same agent tool loop, so safe work auto, risky/send/payment approval gate (Confirm button) applies same as Groq/ChatGPT/Azure.
- Copilot honest: public consumer/Microsoft 365 Copilot API illa, subscription vechu direct connect mudiyaadhu. Azure OpenAI key+endpoint+deployment set panna mattum Copilot slot work aagum; illana plain message.

## Server bot 24/7 (VPS, phone off irundhaalum)
- `server/` bot: systemd daemon + IST scheduler, streams thanithaniya — freelancing, book (₹199), YouTube (08:00/13:00 trending + 19:16 Taj tip), content, picture. Four apps draft seiyum (provider per stream + fallback), Muse/owner approve panna dhaan publish/list/message/upload.
- Durable state (jobs/approvals/verified-only income ledger/heartbeat), kill switch, health/status/approve HTTP (app password), CLI, deploy/install.sh + taj-bot.service + Caddy example.
- Honest: Fiverr auto-bid API illa (draft mattum), YouTube render-ku inbox image+audio + upload-ku OAuth keys venum, income guarantee illa. ArixByte IP vandha dhaan deploy — innum deploy pannala.
