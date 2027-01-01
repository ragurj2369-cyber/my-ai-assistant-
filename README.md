# Jarvis — My AI Assistant (Fulfilled version 2.0.0)

Tamil / Tanglish / English chat + voice assistant for the business.
Free Vercel serverless app. No paid services, no card needed.

## Tanglish summary (mudhal-la idha padikkavum)

Bro, unga 31 concept plan-la free Vercel-la seiyya mudinjadhu ellame
indha version-la potrukken: **memory** (Jarvis unga vishayangalai phone-la
save panni nyabagam vechukkum), **preferences**, **business notes**,
**3 skills** (quote, customer reply, daily tip), **tools** (notes padikkum,
memory save/forget, quote calculator), **security** (password, rate limit,
kill switch), **backup download/restore, undo**, **feedback 👍👎**,
**tests**. 

Mudiyaadhadhu honest-a keezha table-la irukku: server-la permanent database
free-a signup illama kedayaadhu — adhaan memory ippo **phone-laye** save
aagum (backup eduthu vechukkonga). Phone control (WhatsApp app open panni
tap panradhu) indha web app-aala mudiyaadhu, adhu Andee maadhiri thani
Android app dhaan. Indha code ippo **local-la mattum** irukku, GitHub-la
innum podala — neenga okay sonna dhaan podanum.

## How it works

- `index.html` — Tamil chat/voice page. Memory, preferences, history and
  feedback are saved in the phone browser (localStorage).
- `api/chat.js` — serverless API. Password check, rate limit, kill switch.
- `api/_lib/providers.js` — provider router: Groq → Gemini → OpenRouter → ChatGPT (`OPENAI_API_KEY`) → Claude (`ANTHROPIC_API_KEY`) → Copilot slot (Azure OpenAI). Naming one in chat ("Claude-la kelu") or `AI_PROVIDER` pin puts it first; rest are fallback. Copilot has no public consumer API — the slot needs Azure OpenAI key+endpoint+deployment, else it says so plainly.
- `api/_lib/skills.js` — router picks quote / customer / tip / general skill.
- `api/_lib/tools.js` — read_notes, recall/save/forget memory,
  save_preference, quote_calculator.
- `api/notes.txt` — business notes you can edit in GitHub any time.

## Setup (Vercel env vars — values never go in GitHub)

`APP_PASSWORD`, `GROQ_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY` (optional paid: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, Azure OpenAI trio for Copilot slot — see `.env.example`)
(see `.env.example`). Optional: model overrides, `ASSISTANT_KILL_SWITCH=1`
to switch the assistant off instantly.

## Test

```bash
npm run check   # syntax check all JS
npm test        # unit tests
npm run eval    # routing evals
```

## The 31 concepts — honest status

Steps 1–5 were not visible in the plan photos (photos showed 6–31), so
they are marked from the app's basic equivalents only.

| # | Concept | Status | How / why |
|---|---------|--------|-----------|
| 1–5 | (not in photos) core chat basics | Partial | Chat, voice, password, history exist; exact 1–5 unknown |
| 6 | Brain / model adapter | Done | One interface/router: Groq, Gemini, OpenRouter, ChatGPT, Claude, Copilot-via-Azure (`providers.js`) |
| 7 | Memory | Done* | Phone localStorage + editable `notes.txt`. *Server DB needs free signup (Neon/Upstash) — upgrade path noted in `memory.js` |
| 8 | Skills | Done | Quote, customer-reply, daily-tip skill prompts |
| 9 | State persistence | Done | History + memory + prefs survive reload (localStorage) |
| 10 | User preferences | Done | `save_preference` tool, sent with every request |
| 11 | Dependency / env mgmt | Done | Zero dependencies, `.env.example`, engines in package.json |
| 12 | Tools | Done | 6 tools incl. quote calculator |
| 13 | Multi-agent | Partial | Router agent + specialist skill prompts in one app; not separate autonomous agents |
| 14 | Human collaboration | Done | Forget-memory needs phone confirmation; clear-data confirm |
| 15 | Notifications | Partial | Browser notification when reply ready (permission-based); no push server on free tier |
| 16 | Error handling | Done | Timeouts, provider errors, friendly error replies |
| 17 | Model fallback | Done | Groq → Gemini → OpenRouter → ChatGPT → Claude → Azure/Copilot slot; named provider first |
| 18 | Output validation | Done | Empty/length checks, leaked-key stripping |
| 19 | Identity & permissions | Partial | App password (constant-time check); single user, no multi-user roles |
| 20 | Guardrails & security | Done | Password, rate limit, input limits, no keys in code/logs |
| 21 | Data privacy | Done | Memory stays on phone, logs contain no message text, clear-data button |
| 22 | Cost control | Done | History/token/message caps, free models only |
| 23 | Test environment | Done | `npm test`, `npm run check`, local `vercel dev` |
| 24 | Backup & undo | Done | Backup download/restore JSON, undo last memory change |
| 25 | Kill switch | Done | `ASSISTANT_KILL_SWITCH=1` env flag |
| 26 | Observability | Partial | Structured JSON logs in Vercel; no dashboard/alerts on free tier |
| 27 | Evals | Partial | Routing evals included; answer-quality evals need a live key |
| 28 | Tool unit tests | Done | `tests/core.test.js` covers tools/router/guardrails |
| 29 | Learning & feedback | Partial | 👍👎 stored + exported; model itself does not retrain |
| 30 | Version control | Partial | `.gitignore`, CHANGELOG, version 2.0.0 — not yet pushed to GitHub (needs owner approval) |
| 31 | Documentation | Done | This README + code comments |

Not possible in this web app at all: controlling other phone apps
(opening WhatsApp, tapping, typing) — that needs a separate Android
accessibility app, not a website.
