# KAAMPAKKA 🇮🇳

### Agreements made clear. Powered by voice.

KAAMPAKKA is a voice-first AI platform designed to make everyday service agreements clearer and more transparent for workers and customers across India.

Instead of lengthy forms and confusing messages, workers and customers can use natural conversation to:

- Create and confirm job agreements.
- Agree on labour costs, material costs, and timelines.
- Request and approve additional work.
- Track rejected and revised proposals.
- Stay informed about agreement changes and decisions.
- Review the original agreement and subsequent decisions through Dispute Replay.

**Built for the Scaler × Wispr – India Runs on Voice Hackathon.**

## Voice recognition and multilingual support

English (Browser) uses browser speech recognition without Whisper API charges. Other languages can be entered manually. Browser support and microphone permissions vary.

## Public demo: Whisper disabled

`ENABLE_WHISPER = False` is hardcoded in `backend/app/main.py`. Environment variables cannot override it. The transcription endpoint returns HTTP 403 before any OpenAI transcription call. The Whisper option is disabled in the UI. To enable it in a private fork, explicitly change the backend constant and re-enable the frontend option, then rebuild and redeploy.

## API cost management

Agreement generation, additional-work processing and Dispute Replay may still incur OpenAI API charges. There is no automatic paid transcription fallback.

## Demo journey

1. Worker speaks a job description.
2. The selected recognition method transcribes the speech and the AI creates a structured draft agreement.
3. Worker confirms the original agreement by voice.
4. Customer reviews and approves the original agreement by voice.
5. Worker proposes additional work and its price by voice.
6. Customer approves, rejects, or asks to discuss the proposed change by voice. A discussion response is saved with the customer's reason.
7. Worker reviews the reason and can submit a revised proposal by voice. The revised proposal goes back to the customer for a fresh decision.
8. Both Worker and Customer views show the same notification feed for proposals, approvals, rejections, discussion requests, and revised proposals.
9. Either party asks Dispute Replay a question by voice. The assistant explains the original agreement and the recorded change history.

Dispute Replay uses only the supplied agreement and change history. Pending, discussed, and rejected changes do not affect the total. Only approved changes affect the total. If the record does not contain enough information, it should say so rather than invent details.

## Requirements

- Docker Desktop
- An OpenAI API key with access to audio transcription and chat completions

## Quick start with Docker

1. Copy `.env.example` to `.env`.
2. Add your API key to `.env`.
3. Run:

```bash
docker compose up --build
```

4. Open http://localhost:8000

Your API key stays on the backend. Do not put it in React/Vite environment variables or commit `.env`.

## Fixed-PIN demo login

- Worker: `2468`
- Customer: `1357`

Use **Switch role** to move between worker and customer views. Keep the app open in the same browser tab while switching roles; the agreement, confirmations, change history, and shared notifications are held in React memory and will be lost if the page is refreshed or closed. Both role views share this in-memory record on the same browser session; this prototype does not sync across devices.

These PINs are hard-coded in the frontend for the hackathon demo. They are not secure authentication and must not be used in production.

## Suggested demo script

- Worker: “Repair the kitchen sink. Labour is 1,000 rupees and materials are 500 rupees. Finish tomorrow.”
- Worker says: “I confirm.”
- Customer says: “I approve this agreement.”
- Worker switches back and says: “The drainage pipe also needs replacement. It will cost an additional 500 rupees.”
- Customer switches in and says: “I approve this change.”
- Ask Dispute Replay: “How did the total become 2,000 rupees?”

Expected arithmetic: original agreement ₹1,500 + approved additional work ₹500 = current total ₹2,000. This example is a demo script; the app should use the amounts actually extracted and approved during the session.

## Voice support

English uses browser speech recognition by default; other languages use optional OpenAI Whisper (`whisper-1`) with automatic language detection. Browser SpeechSynthesis reads summaries and answers aloud. Text entry is available as a fallback. Microphone access requires localhost or HTTPS.

## API endpoints

- `POST /api/transcribe` — transcribe microphone audio.
- `POST /api/agreement` — extract the original agreement.
- `POST /api/change-request` — extract a proposed additional-work change.
- `POST /api/dispute-replay` — answer a question using the original agreement and change history.

Change decisions (approve, reject, discuss) and the shared notification feed are managed in the frontend session state.

## Without Docker (optional)

Backend:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.app.main:app --reload --port 8000
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

For local frontend development, Vite proxies `/api` to `http://localhost:8000`.

## Prototype limitations

- This is a demo record, not a legal contract or dispute-resolution decision.
- State is held in the browser session only; there is no database persistence.
- Both parties use the same device and browser session for this demo.
- There are no real payments, identity verification, signatures, or secure production authentication.
- The AI can misunderstand speech or amounts; both parties should review the displayed details before approval.

## Hosting

The container listens on `PORT` (default 8000) and serves the built React app from FastAPI. For a public demo URL, deploy the Docker image to a container host and configure the `OPENAI_API_KEY` environment variable in that host's secret settings.

## V4 voice controls
English uses browser SpeechRecognition (Chrome recommended, HTTPS or localhost). No automatic Whisper fallback. Other languages (including Tamil) can be entered manually; paid Whisper is hard-disabled for the public demo. Copy .env.example to .env locally and supply your own key. AI agreement/change/replay requests still incur API usage. Agreement output remains English; Tamil confirmation supports limited explicit phrases, not arbitrary multilingual decisions. Existing session-only storage and demo authentication remain unchanged. Other languages can describe work and ask questions; use English for confirmations unless using supported Tamil phrases.

---

**Built in India 🇮🇳**

Built for people who work with their hands — and speak from experience.

© 2026 KAAMPAKKA

## Download agreement PDF (V4.7)

Both roles can download draft or confirmed agreements, including original terms, approved totals, all proposals, recorded decisions and Dispute Replay history. Export uses ReportLab on the backend without OpenAI calls. Rebuild/redeploy to install the new dependency. Records remain browser-session only; export before refreshing. PDF rendering of Indic scripts is not yet supported reliably; English agreement terms are supported.

## V4.8 welcome page

The feature carousel scrolls continuously, pauses on hover or keyboard focus, and offers a pause/resume control. Touch interaction pauses autoplay for manual scrolling. Reduced-motion preferences disable autoplay. The welcome description is shortened. PDF export and backend configuration are unchanged.

## V4.9 welcome layout

The voice-first label appears at the top right of the welcome header. The automatic feature carousel is above the login card. Worker and Customer views and backend are unchanged.

### V4.10
The feature carousel hides its scrollbar and removes the visible pause/resume button. Autoplay still pauses on hover, keyboard focus or active touch, and respects reduced-motion preferences.

### V4.11
Compact, viewport-aware welcome layout. Short desktop screens use tighter spacing; small screens and validation errors can still scroll to keep all controls accessible. No backend changes.

## V4.12 PDF export
PDF filenames and metadata use the KP agreement ID. WeasyPrint uses Pango shaping and Noto fonts installed by Docker for multilingual text. For local non-Docker use, install the same system packages. No additional AI calls are made.


### V4.14
Desktop welcome screen distributes available vertical space between sections; short and mobile screens retain natural scrolling when needed. No backend changes.
