# WhatsApp auto-reply + YouTube upload — setup (Tanglish)

Code ready: `api/whatsapp.js` (customer message vandha AI reply), `api/youtube.js` (video upload).
Aana keys neenga oru thadava set pannanum. Card illaama test panna mudiyum; real business number-ku Meta verification kekalam.

## 1) WhatsApp (Meta Cloud API)
1. developers.facebook.com -> My Apps -> Create App -> Business -> WhatsApp product add pannunga.
2. WhatsApp -> API Setup: test number, Phone Number ID, temporary token theriyum.
3. Vercel -> project -> Settings -> Environment Variables la podunga:
   - `WHATSAPP_PHONE_NUMBER_ID` = API Setup-la irukura ID
   - `WHATSAPP_TOKEN` = token (permanent token-ku System User create pannanum)
   - `WHATSAPP_VERIFY_TOKEN` = neenga choose panra oru secret word
4. Meta app -> WhatsApp -> Configuration -> Webhook:
   - Callback URL: `https://my-ai-assistant-orpin.vercel.app/api/whatsapp`
   - Verify token: mela potta adhe word
   - `messages` field subscribe pannunga.
5. Test number-ku unga phone-la irundhu message anuppunga; AI reply varanum.
Note: unga personal/Business WhatsApp app number-a direct-a connect panna mudiyadhu; Cloud API number separate. Real number use panna andha number WhatsApp app-la irundhu remove aagum, Meta business verification-um kekalam.

## 2) YouTube upload (Data API v3)
1. console.cloud.google.com -> project create -> YouTube Data API v3 enable.
2. OAuth consent screen + OAuth Client (Desktop) create; Client ID/Secret varum.
3. Channel owner account-la oru thadava consent kuduthu refresh token edukkanum (scope: youtube.upload).
4. Vercel env la podunga: `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN`.
5. Upload call: POST `/api/youtube` header `x-app-password`, body `{title, description, tags, videoUrl}`.
Note: video create panradhu indha code illa; ready MP4 link kudutha upload pannum. Daily video create + upload ippo Muse dhaan pannitu irukku.
