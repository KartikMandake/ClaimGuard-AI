"""
ClaimGuard AI — ML Service
FastAPI application that loads all models at startup and exposes REST endpoints.

Run:
    uvicorn main:app --host 0.0.0.0 --port 8000 --reload
"""
import io
import random
from datetime import datetime
from contextlib import asynccontextmanager
from typing import Optional

import numpy as np
import torch
import requests as http_requests
from fastapi import FastAPI, File, Form, UploadFile, HTTPException, Body
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image

# ---- Global reproducibility seeds (must be set before any model is loaded) ----
random.seed(42)
np.random.seed(42)
torch.manual_seed(42)
if torch.cuda.is_available():
    torch.cuda.manual_seed_all(42)
    # Force deterministic CUDA ops so GPU results are reproducible too
    torch.backends.cudnn.deterministic = True
    torch.backends.cudnn.benchmark = False

from models.fake_image_detector import FakeImageDetector
from models.ela_tampering import ELATampering
from models.tamper_segmentation import TamperSegmentation
from models.damage_detector import DamageDetector
from models.severity_classifier import SeverityClassifier
from models.metadata_validator import MetadataValidator
from models.document_verifier import DocumentVerifier
from models.fraud_scorer import FraudScorer

# --------------------------------------------------------------------------
# Global model registry (loaded once at startup)
# --------------------------------------------------------------------------
_models: dict = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    print("Loading ClaimGuard AI models...")
    _models["fake_detector"] = FakeImageDetector()
    print("  [1/8] FakeImageDetector (EfficientNet-B4 / heuristic) — ready")
    _models["ela"] = ELATampering()
    print("  [2/8] ELATampering — ready")
    _models["tamper_seg"] = TamperSegmentation()
    print("  [3/8] TamperSegmentation (U-Net / ELA heuristic) — ready")
    _models["damage_detector"] = DamageDetector()
    print("  [4/8] DamageDetector (YOLOv8m) — ready")
    _models["severity"] = SeverityClassifier()
    print("  [5/8] SeverityClassifier (ResNet50 / edge heuristic) — ready")
    _models["metadata"] = MetadataValidator()
    print("  [6/8] MetadataValidator — ready")
    _models["doc_verifier"] = DocumentVerifier()
    print("  [7/8] DocumentVerifier (DocTR + EfficientNet-B0) — ready")
    _models["fraud_scorer"] = FraudScorer()
    print("  [8/8] FraudScorer (XGBoost) — ready")
    print("All models loaded. Service is live.")
    yield
    _models.clear()


app = FastAPI(
    title="ClaimGuard AI — ML Service",
    version="2.0.0",
    description="Fraud detection ML pipeline for insurance claims.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------------------------------
# Health
# --------------------------------------------------------------------------
@app.get("/health")
def health():
    return {
        "status": "ok",
        "models_loaded": len(_models),
        "model_names": list(_models.keys()),
        "fine_tuned": {
            name: getattr(m, "fine_tuned", None)
            for name, m in _models.items()
        },
    }


# --------------------------------------------------------------------------
# Module endpoints
# --------------------------------------------------------------------------
@app.post("/analyze/fake-image")
async def analyze_fake_image(file: UploadFile = File(...)):
    """Classify a vehicle image as genuine or AI-generated."""
    return _models["fake_detector"].predict(await file.read())


@app.post("/analyze/tampering")
async def analyze_tampering(file: UploadFile = File(...)):
    """Run ELA + U-Net segmentation to detect tampered regions."""
    image_bytes = await file.read()
    ela_result = _models["ela"].perform_ela(image_bytes)
    ela_array = ela_result.pop("ela_array")
    tamper_result = _models["tamper_seg"].detect(ela_array)
    return {**ela_result, **tamper_result}


@app.post("/analyze/damage")
async def analyze_damage(file: UploadFile = File(...)):
    """Detect damage regions with YOLO and classify each crop's severity."""
    image_bytes = await file.read()
    damage_result = _models["damage_detector"].detect(image_bytes)

    pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    for det in damage_result["detections"]:
        x1, y1, x2, y2 = (int(v) for v in det["bbox"])
        crop = pil_img.crop((x1, y1, x2, y2))
        if crop.width > 0 and crop.height > 0:
            det["severity"] = _models["severity"].classify(crop)

    return damage_result


@app.post("/analyze/metadata")
async def analyze_metadata(
    file: UploadFile = File(...),
    claim_date: str = Form(None),
):
    """Validate EXIF metadata embedded in the image."""
    image_bytes = await file.read()
    cd = datetime.fromisoformat(claim_date) if claim_date else datetime.now()
    return _models["metadata"].validate(image_bytes, cd)


@app.post("/analyze/document")
async def analyze_document(file: UploadFile = File(...)):
    """OCR and verify an uploaded document (policy, RC, DL, FIR, estimate)."""
    return _models["doc_verifier"].verify(await file.read())


# --------------------------------------------------------------------------
# Full pipeline — shared helper
# --------------------------------------------------------------------------
def _run_full_pipeline(image_bytes: bytes, doc_bytes: bytes | None, cd: datetime) -> dict:
    """Run all 8 modules and return the combined result dict."""
    # Module 1 — Fake image
    fake_result = _models["fake_detector"].predict(image_bytes)

    # Module 2+3 — ELA + tamper segmentation
    ela_result = _models["ela"].perform_ela(image_bytes)
    ela_array = ela_result.pop("ela_array")
    tamper_result = _models["tamper_seg"].detect(ela_array)

    # Module 4+5 — Damage detection + severity per crop
    damage_result = _models["damage_detector"].detect(image_bytes)
    pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    severity_map = {"Minor": 1, "Moderate": 2, "Severe": 3}
    max_severity = 0
    for det in damage_result["detections"]:
        x1, y1, x2, y2 = (int(v) for v in det["bbox"])
        crop = pil_img.crop((x1, y1, x2, y2))
        if crop.width > 0 and crop.height > 0:
            sev = _models["severity"].classify(crop)
            det["severity"] = sev
            max_severity = max(max_severity, severity_map.get(sev["severity"], 0))

    # Module 6 — EXIF metadata
    meta_result = _models["metadata"].validate(image_bytes, cd)

    # Module 7 — Document verification
    doc_result = (
        _models["doc_verifier"].verify(doc_bytes)
        if doc_bytes
        else {"verification_score": 0.5, "flags": ["NO_DOCUMENT_PROVIDED"]}
    )

    # Module 8 — Fraud score
    fraud_inputs = {
        "fake_image_score": fake_result["confidence"],
        "tamper_confidence": tamper_result["tamper_confidence"],
        "damage_count": damage_result["damage_count"],
        "severity_score": max_severity,
        "editing_software": any("EDITING_SOFTWARE" in f for f in meta_result["flags"]),
        "timestamp_mismatch": any(
            "TIMESTAMP" in f or "MISMATCH" in f for f in meta_result["flags"]
        ),
        "no_gps": "NO_GPS_DATA" in meta_result["flags"],
        "doc_verification_score": 1.0 - doc_result.get("verification_score", 0.5),
    }
    fraud_result = _models["fraud_scorer"].predict(fraud_inputs)

    return {
        "fake_image": fake_result,
        "tampering": {**ela_result, **tamper_result},
        "damage": damage_result,
        "metadata": meta_result,
        "document": doc_result,
        "fraud_score": fraud_result,
        "modules_run": 8,
        "analyzed_at": datetime.now().isoformat(),
    }


@app.post("/analyze/full")
async def full_analysis(
    image: UploadFile = File(...),
    document: UploadFile = File(None),
    claim_date: str = Form(None),
):
    """
    Run every analysis module and return a combined fraud score.
    Only `image` is required; `document` is optional.
    """
    image_bytes = await image.read()
    doc_bytes = (await document.read()) if document else None
    cd = datetime.fromisoformat(claim_date) if claim_date else datetime.now()
    return _run_full_pipeline(image_bytes, doc_bytes, cd)


# --------------------------------------------------------------------------
# Analyze from URL (used by Node backend when images are already in S3)
# --------------------------------------------------------------------------
@app.post("/analyze/from-url")
async def analyze_from_url(
    image_url: str = Body(..., embed=True),
    document_url: Optional[str] = Body(None, embed=True),
    claim_date: Optional[str] = Body(None, embed=True),
):
    """Download image/document from URL then run the full pipeline."""
    try:
        img_resp = http_requests.get(image_url, timeout=20)
        img_resp.raise_for_status()
        image_bytes = img_resp.content
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not fetch image: {exc}")

    doc_bytes = None
    if document_url:
        try:
            doc_resp = http_requests.get(document_url, timeout=20)
            doc_resp.raise_for_status()
            doc_bytes = doc_resp.content
        except Exception:
            pass

    cd = datetime.fromisoformat(claim_date) if claim_date else datetime.now()
    return _run_full_pipeline(image_bytes, doc_bytes, cd)


if __name__ == "__main__":
    import uvicorn
    from config import ML_SERVICE_HOST, ML_SERVICE_PORT

    uvicorn.run("main:app", host=ML_SERVICE_HOST, port=ML_SERVICE_PORT, reload=True)
