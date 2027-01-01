# Taj server bot — 24/7 VPS worker (phone off/locked irundhaalum work aagum)

Owner ketta design (2027-01-01): last create panna bot, phone off/lock
irundhaalum **server-la irundhu** namakkaga work pannanum. ArixByte activate
aanadhum indha code server-ku maathi: freelancing website work, book ezhudhi
sale, YouTube channel video post, content sale, picture sale — ellaame
**thanithaniya**. Four apps (Claude / ChatGPT / Gemini / Copilot) work
seiyum, Muse/Jarvis guide + approve pannum.

> Status: code ready, **not deployed yet** — ArixByte SRV-71778 endpoint/IP
> innum varala (ticket #TCK-17734). IP vandha dhaan deploy.

## Eppadi 24/7 odum?
- Bot VPS-la `systemd` service-a odum (`deploy/taj-bot.service`,
  `Restart=always`, boot-la auto-start). Phone thevaiye illa.
- Scheduler IST time padi ovvoru stream-um thaniya trigger pannum;
  oru naal oru slot oru dhaadava dhaan (restart aanalum repeat aagadhu).
- State `server/data/state.json`-la durable: jobs, approvals, income ledger,
  heartbeat. Crash/power-cut safe (atomic write).

## Streams (separate folders, separate approvals)
| Stream | Default IST times | Assigned app | Enna seiyum |
|---|---|---|---|
| freelancing | 09:30, 15:30 | Claude | Gig/proposal/FAQ draft |
| book | 10:00 | ChatGPT | Book section + sales copy (₹199, WhatsApp/UPI) |
| youtube | 08:00, 13:00, 19:16 | Gemini | 2 trending-edit package + 1 Taj tip (approved style) |
| content | 11:00 | Copilot (Azure) | Original article + listing draft |
| picture | 12:00 | Gemini | Original SVG poster + metadata draft |

Assigned app key illana router matha apps-ku fallback aagum
(Groq → Gemini → OpenRouter → ChatGPT → Claude → Copilot/Azure).
Copilot honest note: consumer Copilot-ku API illa; Azure OpenAI
key+endpoint+deployment set panna dhaan andha slot work aagum.

## Approval gate (mukkiyam)
Bot **draft mattum** dhaan seiyum. Publish / sale listing / client message /
YouTube upload ellaame approval queue-la nikkum. Owner/Muse approve panna
dhaan adutha step. `STREAM_<NAME>_AUTO_PUBLISH=1` / `YOUTUBE_AUTO_POST=1`
owner server-la explicit-a set panna mattum auto-post (YouTube-ku OAuth
keys-um venum). Income ledger-la **verified payment proof** irundha mattum
dhaan ₹ serkum — draft/listing income kedayaadhu, guarantee-um kedayaadhu.

Honest limits:
- Fiverr: seller auto-bid/message API illa, website automation account-ku
  risk. Bot gig/proposal draft ready pannum; submit owner approve panni
  seiyanum. Account/ID/tax/payout verification owner steps.
- YouTube: render-ku `server/data/youtube/inbox/`-la image+audio venum
  (ffmpeg 1080×1920 MP4 seiyum); illana script package mattum, "assets
  pending"-nu honest-a sollum. Upload-ku YOUTUBE_CLIENT_ID/SECRET/
  REFRESH_TOKEN venum. Second channel name/link innum theriyaadhu —
  confirm aanadhum dhaan adhu add aagum, ippo guess panna maattom.
- Book/content/picture: platform + price + terms owner approve panna dhaan
  listing. Original work mattum, vera content copy/re-upload kedayaadhu.

## ArixByte activate aanadhum deploy (IP vandha piragu)
```bash
# 1) Code server-ku copy (git clone illa scp), apram:
sudo bash server/deploy/install.sh
# 2) Owner server-laye keys fill pannanum (chat/voice-la key anuppa koodadhu):
sudo nano /opt/taj-ai-assistant/server/.env
sudo systemctl restart taj-bot
# 3) Check:
curl http://127.0.0.1:8787/health
node /opt/taj-ai-assistant/server/cli.js status
journalctl -u taj-bot -f
```
Domain irundha `deploy/Caddyfile.example` vechu HTTPS; bot raw port
veliya open panna koodadhu (127.0.0.1 mattum, Caddy front).

## Free tools connect (screenshot "Paid vs Free" list, 2027-01-01)
Registry: `server/free-tools.js` — 14 tools, ovvondrum enna velakku,
eppadi connect aagum-nu honest status-oda. `node server/cli.js tools`
paatha ippo enna ready, enna key/install venum-nu theriyum. Bot
`/status`-layum `freeTools` varum. App-la (index.html) Free Tools card-um
irukku, web tools-ku direct link-oda.

| Tool | Velai | Connect | Ippo status |
|---|---|---|---|
| LanguageTool | English grammar check | Public API, key thevai illa | ✅ ready (`cli.js grammar "text"`) |
| Nano Banana | Poster/thumbnail image | Gemini API | GEMINI_API_KEY irundha ready |
| n8n | Automation workflow | VPS self-host | install.sh `INSTALL_N8N=1` + `N8N_URL` |
| Open Code / Cline | Code velai | VPS CLI + namma AI key | install.sh optional flag |
| Obsidian | Notes vault (Markdown) | Folder dhaan | install.sh vault create pannum |
| Open Design | Design (BYOK) | VPS self-host, heavy | manual install + `OPEN_DESIGN_URL` |
| Hypewave | AI video/image/voice | API | key + credits/top-up venum (Free plan credits 0) |
| Hedra / MiniMax / Ideogram | Avatar video / voice / poster | API | owner account + key venum |
| ViralityAI / VistaCreate / Meet Transcription | Viral research / design / meeting text | Website mattum | bot API illa, owner manual-a use pannanum |

Fake "connected" claim kedayaadhu: key/install illana status
`needs-key` / `needs-install` / `web-only` nu dhaan kaattum. Account
create / payment / key edukuradhu owner step, Muse approve panna dhaan.

## Owner/Muse control
```bash
node server/cli.js status                      # streams, approvals, verified ₹
node server/cli.js tools                       # free tools connect status
node server/cli.js grammar "Teh fan is not working"  # English check
node server/cli.js run book                    # ippo oru stream run
node server/cli.js approve <approvalId>        # approve (reject: ... reject)
node server/cli.js income book 199 "UPI ref"   # verified sale mattum
```
HTTP: `GET /health`, `GET /status`, `POST /approve` — status/approve-ku
`x-app-password` header venum.

## Env (server/.env, example: server/.env.example)
AI keys: `GROQ_API_KEY GEMINI_API_KEY OPENROUTER_API_KEY OPENAI_API_KEY
ANTHROPIC_API_KEY AZURE_OPENAI_*` · Bot: `app_password BOT_PORT BOT_HOST
BOT_TIMEZONE BOT_KILL_SWITCH` · Per-stream: `STREAM_<NAME>_ENABLED/_TIMES/
_PROVIDER/_AUTO_PUBLISH` · YouTube: `YOUTUBE_*` · `BOOK_PRICE_INR=199
OWNER_WHATSAPP=917200257369`. Kill switch: `BOT_KILL_SWITCH=1` + restart.

## Files
`bot.js` daemon+HTTP · `config.js` streams/schedule · `scheduler.js` IST
due slots · `store.js` jobs/approvals/ledger · `ai.js` four-apps draft ·
`workers/{freelancing,book,youtube,content,picture}.js` · `cli.js` ·
`deploy/{install.sh,taj-bot.service,Caddyfile.example}` · tests:
`tests/server.test.js` (`npm test`).

One VPS also runs (existing plan): AI app (Node), WhatsApp webhook,
YouTube upload — Ubuntu 24.04, Node 20, ffmpeg, python3-pillow, Caddy.
