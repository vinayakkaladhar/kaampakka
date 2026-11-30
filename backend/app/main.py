import json
import os
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, Response
from .agreement_pdf import build_pdf, agreement_id
from fastapi.staticfiles import StaticFiles
from openai import OpenAI
from pydantic import BaseModel, Field

load_dotenv()

# Public demo: environment variables cannot enable paid transcription.
ENABLE_WHISPER = False

app = FastAPI(title="KAAMPAKKA API", version="0.1.0")
BASE_DIR = Path(__file__).resolve().parents[2]
FRONTEND_DIST = BASE_DIR / "frontend" / "dist"


class AgreementRequest(BaseModel):
    transcript: str = Field(min_length=5, max_length=5000)
    language: str = "English"


class Agreement(BaseModel):
    job_title: str
    work_description: str
    labour_cost: float = 0
    material_cost: float = 0
    other_cost: float = 0
    total_cost: float
    completion_timeline: str = "Not specified"
    currency: str = "INR"
    questions_or_uncertainties: list[str] = Field(default_factory=list)


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "kaampakka"}


@app.post("/api/transcribe")
async def transcribe_audio(audio: UploadFile = File(...), language: str = Form(...)):
    """Paid transcription is hard-disabled for the public demo."""
    if not ENABLE_WHISPER:
        raise HTTPException(status_code=403, detail="Paid transcription is disabled by the app owner.")
    if language not in {"ta", "auto"}:
        raise HTTPException(status_code=400, detail="English uses browser recognition. Select a paid language explicitly.")
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="OPENAI_API_KEY is missing. Add it to your .env file and restart the app.")

    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="The audio recording was empty.")
    if len(audio_bytes) > 25 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Recording is too large. Please record a shorter description (under 25 MB).")

    filename = audio.filename or "recording.webm"
    content_type = audio.content_type or "application/octet-stream"
    try:
        client = OpenAI(api_key=api_key)
        result = client.audio.transcriptions.create(
            model="whisper-1",
            file=(filename, audio_bytes, content_type),
            response_format="verbose_json",
            **({"language": "ta"} if language == "ta" else {}),
        )
        return {
            "text": result.text,
            "language": result.language,
        }
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Could not transcribe the recording: {str(exc)}")


@app.post("/api/agreement", response_model=Agreement)
def create_agreement(payload: AgreementRequest):
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="OPENAI_API_KEY is missing. Add it to your .env file and restart the app.")

    client = OpenAI(api_key=api_key)
    model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

    system_prompt = """
You are KAAMPAKKA, a careful assistant that turns spoken home-service job descriptions into a clear draft agreement.
Understand the input in any language. Return clear English agreement text and ONLY valid JSON matching:
{
  "job_title": "short title",
  "work_description": "plain-language scope",
  "labour_cost": 0,
  "material_cost": 0,
  "other_cost": 0,
  "total_cost": 0,
  "completion_timeline": "as spoken, or Not specified",
  "currency": "INR",
  "questions_or_uncertainties": []
}
Rules:
- Extract only details actually stated.
- Do not invent missing amounts, dates, quantities, or scope.
- If a cost category is not stated, use 0 and mention it in questions_or_uncertainties.
- Calculate total_cost as the sum of the stated cost categories.
- Convert amounts stated in words into numbers where clear.
- Keep the work_description concise and understandable.
- This is a draft for both parties to review, not a legal contract.
"""

    try:
        response = client.chat.completions.create(
            model=model,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Language: {payload.language}\nSpoken job description:\n{payload.transcript}"},
            ],
            temperature=0.1,
        )
        data = json.loads(response.choices[0].message.content or "{}")
        agreement = Agreement.model_validate(data)
        return agreement
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Could not generate the agreement: {str(exc)}")




class ChangeRequestPayload(BaseModel):
    transcript: str = Field(min_length=5, max_length=3000)
    original_agreement: dict


class ChangeRequest(BaseModel):
    work_description: str
    reason: str = "Not specified"
    additional_cost: Optional[float] = None
    questions_or_uncertainties: list[str] = Field(default_factory=list)


class DisputeReplayPayload(BaseModel):
    original_agreement: dict
    change_history: list[dict] = Field(default_factory=list)
    question: str = Field(min_length=3, max_length=2000)


@app.post("/api/change-request", response_model=ChangeRequest)
def create_change_request(payload: ChangeRequestPayload):
    """Extract a proposed scope/price change without modifying the original agreement."""
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="OPENAI_API_KEY is missing. Add it to your .env file and restart the app.")

    client = OpenAI(api_key=api_key)
    model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    system_prompt = """
You are KAAMPAKKA. Convert a worker's spoken additional-work request into a structured proposed change.
Understand requests in any language and return clear English text. Return ONLY valid JSON with this schema:
{
  "work_description": "clear description of the extra work",
  "reason": "reason stated by the worker, or Not specified",
  "additional_cost": 0,
  "questions_or_uncertainties": []
}
Rules:
- Extract only the extra work and price actually stated.
- additional_cost must be a number only when an amount is clearly stated; otherwise use null.
- Never invent a price, scope, quantity, reason, or timeline.
- If the amount is unclear or missing, add a question asking the worker to clarify it.
- Do not include the original agreement price in additional_cost.
- This is a proposed change, not an approved change.
"""
    try:
        response = client.chat.completions.create(
            model=model,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": (
                    "Original agreement (context only): "
                    + json.dumps(payload.original_agreement, ensure_ascii=False)
                    + "\nWorker's spoken additional-work request:\n"
                    + payload.transcript
                )},
            ],
            temperature=0.1,
        )
        data = json.loads(response.choices[0].message.content or "{}")
        change = ChangeRequest.model_validate(data)
        if change.additional_cost is not None and change.additional_cost < 0:
            raise ValueError("Additional cost cannot be negative.")
        return change
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Could not understand the change request: {str(exc)}")


@app.post("/api/dispute-replay")
def dispute_replay(payload: DisputeReplayPayload):
    """Answer questions using only the original agreement and recorded change history."""
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="OPENAI_API_KEY is missing. Add it to your .env file and restart the app.")

    approved_changes = [
        item for item in payload.change_history
        if str(item.get("status", "")).lower() == "approved"
    ]
    original_total = payload.original_agreement.get("total_cost", 0) or 0
    approved_additions = sum(
        float(item.get("additional_cost") or 0) for item in approved_changes
    )
    current_total = float(original_total) + approved_additions

    evidence = {
        "original_agreement": payload.original_agreement,
        "change_history": payload.change_history,
        "calculated_total_from_recorded_approvals": current_total,
        "calculation": {
            "original_total": original_total,
            "approved_additional_work_total": approved_additions,
            "approved_change_count": len(approved_changes),
        },
    }

    client = OpenAI(api_key=api_key)
    model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    system_prompt = """
You are KAAMPAKKA Dispute Replay, a neutral explainer for a home-service agreement.
Answer the user's question using ONLY the supplied agreement and change-history record.
Rules:
- Be concise, calm, neutral, and easy to understand.
- Distinguish the original agreed scope/cost from proposed, approved, and rejected changes.
- Only changes with status "approved" affect the total.
- Never treat pending or rejected changes as payable or approved.
- Use the supplied calculated total and explain its arithmetic when relevant.
- Do not invent conversations, dates, payments, promises, evidence, or motives.
- If the record does not contain enough information, say so plainly and identify what is missing.
- This is a record summary, not a legal decision or determination of fault.
"""
    try:
        response = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": (
                    "Recorded evidence:\n"
                    + json.dumps(evidence, ensure_ascii=False)
                    + "\nQuestion:\n"
                    + payload.question
                )},
            ],
            temperature=0.1,
        )
        answer = (response.choices[0].message.content or "").strip()
        return {
            "answer": answer or "I couldn't generate an explanation from the recorded details.",
            "calculated_total": current_total,
        }
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Dispute Replay could not answer: {str(exc)}")


@app.post("/api/agreement-pdf")
def agreement_pdf(payload: dict):
    try:
        return Response(build_pdf(payload), media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{agreement_id(payload)}.pdf"'})
    except (ValueError, TypeError, KeyError, AttributeError):
        raise HTTPException(status_code=400, detail="Invalid agreement record")


if FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")

    @app.get("/{full_path:path}")
    def serve_frontend(full_path: str):
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
