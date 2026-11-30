# KaamPakka 🇮🇳

### Just speak. We'll make it clear.

**From spoken promises to shared understanding.**

Voice-first AI for everyday job agreements between workers and customers.

Built for the **Scaler × Wispr — India Runs on Voice Hackathon**.

**Technical setup and evaluation guide · V4.14**

> [!IMPORTANT]
> **Public demo: `ENABLE_WHISPER = False`**
>
> Whisper is intentionally disabled in `backend/app/main.py` to prevent paid transcription calls. This is a backend code constant, not an environment-variable switch. Setting `ENABLE_WHISPER=true` in `.env` will not enable it.
>
> Evaluators can use English browser speech recognition or manual text input immediately. No Whisper access is required. AI agreement generation, change processing and Dispute Replay still require an OpenAI API key and may incur charges.
>
> For optional multilingual voice testing, follow the [private Whisper setup](#optional-enable-whisper-in-a-private-local-copy) below.

## Quick start — evaluator setup (V4.14)

### Prerequisites

- Git and Docker Desktop (or Docker Engine with Compose v2), running locally.
- An OpenAI API key with billing enabled and access to `gpt-4o-mini` for agreement generation, change extraction and Dispute Replay. Audio transcription access is not required for the public demo.
- Chrome recommended for browser speech recognition; allow microphone access when prompted.

### 1. Get the source

Clone this repository using the URL from GitHub's **Code** button, or extract the submitted ZIP. Open a terminal in the project root (the directory containing `Dockerfile`, `docker-compose.yml` and `.env.example`).

### 2. Configure credentials

Edit `.env` and supply your own key:

```env
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-4o-mini
```

Do not commit `.env` or put secrets in frontend/Vite variables. The public build hardcodes Whisper off; no `ENABLE_WHISPER` environment variable is needed.

### 3. Build and run

```bash
docker compose up --build
```

Open **http://localhost:8000/**. Keep the terminal running. The first build downloads dependencies and builds the React frontend; no separate frontend server is required.

### 4. Verify startup

In another terminal:

```bash
curl --noproxy '*' http://localhost:8000/api/health
```

Expected response:

```json
{"status":"ok","service":"kaampakka"}
```

This checks server availability, not API credentials. Use the demo journey below to verify AI requests and PDF export.

### 5. Stop or troubleshoot

```bash
docker compose logs --tail=100 kaampakka
docker compose down
```

| Symptom | Action |
| --- | --- |
| Port 8000 occupied or old page appears | Check `docker ps`, `docker compose ls` and `lsof -nP -iTCP:8000 -sTCP:LISTEN` (macOS/Linux). Stop only the conflicting service, or change the Compose host mapping to `8001:8000` and open http://localhost:8001/. Try a private browser window if curl cannot reach the old page. |
| Missing key / AI request fails | Verify `.env`, model access and billing; recreate with `docker compose up --build --force-recreate`. Never share keys in logs or screenshots. |
| Microphone unavailable | Use Chrome on localhost or HTTPS, grant microphone permission, or enter text manually. |
| Whisper returns 403 | Expected in the public build. Use English browser recognition or manual input. |
| Agreement disappears after refresh | Expected: session state is held in React memory. Export before refreshing. |
| PDF font or dependency error | Use the Docker build, which installs WeasyPrint system libraries and Noto fonts. |

## Try the demo

| Role | Demo PIN |
| --- | --- |
| Worker | `2468` |
| Customer | `1357` |

1. Log in as Worker and say “Repair the kitchen sink. Labour is 1,000 rupees and materials are 500 rupees. Finish tomorrow.”
2. Say “I confirm.”
3. Switch role to Customer and say “I approve this agreement.”
4. Switch back to Worker and say “The drainage pipe also needs replacement. It will cost an additional 500 rupees.”
5. Switch to Customer and say “I approve this change.”
6. Ask Dispute Replay: “How did the total become 2,000 rupees?”
7. Download the agreement PDF and review its history.

Expected total: ₹1,500 + ₹500 = ₹2,000, assuming those amounts are extracted and approved correctly.

**Keep the same browser tab open while switching roles.** This prototype shares React in-memory state between roles, not across devices. Refreshing or closing the page loses the record.

## How it works

```mermaid
flowchart LR
    A[Speak] --> B[AI structures agreement]
    B --> C[Worker confirms]
    C --> D[Customer approves]
    D --> E[Negotiate changes]
    E --> F[Replay decisions]
    F --> G[Download PDF]
    classDef earth fill:#174B37,color:#fff,stroke:#174B37;
    class A,D,G earth;
```

### 1. From voice to agreement

> “Repair the kitchen sink. Labour is 1,000 rupees and materials are 500 rupees. Finish tomorrow.”

| Agreement field | Extracted detail (illustrative) |
| --- | --- |
| Work | Kitchen sink repair |
| Labour | ₹1,000 |
| Materials | ₹500 |
| Timeline | Tomorrow |
| **Total** | **₹1,500** |

The AI creates a structured draft. The worker confirms it and the customer reviews and approves it. Both should check the extracted details before confirming.

### 2. No surprises: manage additional work

A proposal is not an agreement. Only approved changes affect the total.

```mermaid
flowchart TD
    A[Original agreement: ₹1,500] --> B[Worker proposes extra work: ₹800]
    B --> C{Customer decision}
    C -->|Approve| D[Include approved amount in total]
    C -->|Reject| E[Record rejection; total unchanged]
    C -->|Discuss| F[Capture customer reason]
    F --> G[Worker submits revised proposal: ₹500]
    G --> C
    D --> H[Recorded decision history]
    E --> H
    classDef earth fill:#174B37,color:#fff,stroke:#174B37;
    classDef clay fill:#B66B3D,color:#fff,stroke:#B66B3D;
    class A,D,H earth;
    class C clay;
```

Both role views display the shared notification feed, including proposals, approvals, rejections, discussion requests and revisions.

### 3. Dispute Replay: review the record, not memories

**Customer:** “Why am I being charged ₹2,000 instead of ₹1,500?”

**Illustrative response:** The original agreement was ₹1,500. A drainage pipe replacement costing ₹500 was subsequently approved. The current agreed total is ₹2,000.

```mermaid
flowchart LR
    A[Original ₹1,500] --> C[Agreed total ₹2,000]
    B[Approved extra ₹500] --> C
    D[Pending or rejected proposals] -. Excluded .-> E[Decision history]
    classDef earth fill:#174B37,color:#fff,stroke:#174B37;
    class C earth;
```

Dispute Replay is designed to answer questions using the supplied agreement and change history. If the record is insufficient, it should say so rather than invent details. It is not a legal judgment.

### 4. Your agreement. Your record.

Either role can download a PDF containing original terms, confirmations, proposals, recorded decisions, approved totals, event history and available Dispute Replay history. Drafts can also be exported. Files use the agreement ID (`KP-<ID>.pdf`). WeasyPrint, Pango and Noto fonts support multilingual rendering; individual languages still need validation. PDF export makes no additional AI calls.

## Technology architecture

```mermaid
flowchart TD
    U[Worker / Customer] --> R[React + Vite]
    U --> S[Browser speech recognition]
    S --> R
    U --> T[Manual text input]
    T --> R
    R --> F[FastAPI]
    F --> O[OpenAI GPT-4o mini]
    O --> F
    F --> R
    R --> M[Shared in-memory agreement and event state]
    M --> R
    R -->|Export record| P[Backend PDF: WeasyPrint + Noto fonts]
    P --> U
    R -. Private testing only .-> W[Backend Whisper transcription]
    W -. Transcript .-> R
    classDef earth fill:#174B37,color:#fff,stroke:#174B37;
    class R,F,M earth;
```

**Stack:** React · Vite · FastAPI · OpenAI · Web Speech API · WeasyPrint · Docker · Render

## Voice support and public demo safety

| Capability | Public demo |
| --- | --- |
| English browser speech recognition | Enabled; no Whisper API charge |
| Other-language manual text input | Enabled |
| Whisper automatic language detection | Disabled |
| Browser speech synthesis | Available, subject to browser support |
| AI agreement, change extraction and replay | Enabled; API charges may apply |

Chrome is recommended. Microphone access requires localhost or HTTPS. There is no automatic paid transcription fallback. Agreement output remains English; use English for confirmations unless using supported explicit Tamil phrases. Arbitrary multilingual decisions are not supported.

## Repository structure

```text
.
├── .env.example
├── .gitignore
├── Dockerfile
├── docker-compose.yml
├── backend/
│   ├── requirements.txt
│   └── app/
│       ├── main.py
│       └── agreement_pdf.py
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── public/logo.svg
    └── src/
        ├── App.jsx
        ├── main.jsx
        └── style.css
```

### Optional: enable Whisper in a private local copy

The public version hardcodes `ENABLE_WHISPER = False` in `backend/app/main.py`. Environment variables cannot override it. The transcription endpoint returns HTTP 403 before calling OpenAI.

For private local testing only:

1. Open `backend/app/main.py` and change the constant:

   ```python
   ENABLE_WHISPER = True
   ```

2. In `frontend/src/App.jsx`, find the Whisper option with `value="auto"` and remove its `disabled` attribute. Update its label to indicate that Whisper is enabled.
3. Ensure `.env` contains a valid `OPENAI_API_KEY` with access to audio transcription.
4. Rebuild and recreate the containers:

   ```bash
   docker compose up --build --force-recreate
   ```

5. Open http://localhost:8000/, select the Whisper option and test multilingual speech.

| Setting | Public submission | Private local testing |
| --- | --- | --- |
| Backend `ENABLE_WHISPER` | `False` | `True` |
| Frontend Whisper option | Disabled | Enabled |
| Paid Whisper transcription | Blocked (HTTP 403) | Available with valid API access |
| English browser recognition | Available | Available |

Whisper (`whisper-1`) incurs API charges even when running locally. There is no automatic paid transcription fallback. Before publishing or redeploying the public demo, restore `ENABLE_WHISPER = False`, disable the frontend option again and rebuild. Do not commit private keys or push the enabled configuration to the public demo branch.

### Without Docker

Install the system libraries and Noto fonts required by WeasyPrint (see Dockerfile), then run:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.app.main:app --reload --port 8000
```

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite (normally http://localhost:5173). Vite proxies `/api` to localhost:8000. Use Python 3.12 and Node.js 22 to match the Docker image.

## API overview

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Service health check |
| `POST /api/agreement-pdf` | Generate PDF from supplied agreement record |
| `POST /api/transcribe` | Audio transcription; blocked in public demo |
| `POST /api/agreement` | Extract original agreement |
| `POST /api/change-request` | Extract additional-work proposal |
| `POST /api/dispute-replay` | Answer questions from recorded history |

Change decisions and notifications are managed in frontend session state. PDF export is generated on the backend from the supplied record.

## Deployment

The Docker container serves the built React app through FastAPI on `PORT` (default 8000). Deploy to Render or another container host and configure `OPENAI_API_KEY` in secret settings. Public demo PINs are not authentication or protection against API abuse; add rate limiting and appropriate access controls before broader use.

## Responsible AI and prototype boundaries

- AI can misunderstand speech, costs or timelines; both parties must review the details.
- The record is not a digitally signed legal contract or an adjudication of disputes.
- There is no database persistence, cross-device synchronization, real payment processing or identity verification.
- Demo PINs are hardcoded and unsuitable for production.
- The public demo supports English voice and manual multilingual input; full multilingual voice is available for private testing only.

---

**Built in India 🇮🇳** · © 2026 KAAMPAKKA
