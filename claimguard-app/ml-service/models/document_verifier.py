"""
Module 7: Document Verification — DocTR OCR + EfficientNet-B0 classifier
Verifies Insurance Policy, Vehicle RC, DL, FIR Copy, Repair Estimate.

Fine-tune EfficientNet-B0 on document type images.
Place fine-tuned weights at: weights/doc_classifier.pth
"""
import io
import os
import re
import tempfile
from datetime import datetime

import numpy as np
import torch
import torchvision.models as models
import torch.nn as nn
from torchvision import transforms
from PIL import Image, ImageChops, ImageEnhance

from config import WEIGHTS_DIR, ELA_MEAN_THRESHOLD

try:
    import timm
    _TIMM_AVAILABLE = True
except ImportError:
    _TIMM_AVAILABLE = False

try:
    from doctr.io import DocumentFile
    from doctr.models import ocr_predictor
    _DOCTR_AVAILABLE = True
except ImportError:
    _DOCTR_AVAILABLE = False

try:
    import spacy
    _NLP = spacy.load("en_core_web_sm")
    _SPACY_AVAILABLE = True
except Exception:
    _SPACY_AVAILABLE = False


class DocumentVerifier:
    DOC_TYPES = [
        "insurance_policy", "vehicle_rc", "driving_licence",
        "fir_copy", "repair_estimate", "unknown",
    ]
    DATE_PATTERNS = [
        r"\d{2}/\d{2}/\d{4}",
        r"\d{2}-\d{2}-\d{4}",
        r"\d{4}-\d{2}-\d{2}",
        r"valid\s+upto?\s*:?\s*\d{1,2}[/\-]\d{1,2}[/\-]\d{2,4}",
        r"expir[yed]+\s*:?\s*\d{1,2}[/\-]\d{1,2}[/\-]\d{2,4}",
    ]

    def __init__(self):
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

        # OCR
        if _DOCTR_AVAILABLE:
            self.ocr_model = ocr_predictor(pretrained=True)
            self.ocr_available = True
        else:
            self.ocr_model = None
            self.ocr_available = False

        # Document type classifier — EfficientNet-B0
        self.classifier = None
        self.classifier_available = False
        self.classifier_fine_tuned = False
        if _TIMM_AVAILABLE:
            try:
                self.classifier = timm.create_model(
                    "efficientnet_b0", pretrained=True, num_classes=len(self.DOC_TYPES)
                )
                weights_path = os.path.join(WEIGHTS_DIR, "doc_classifier.pth")
                if os.path.exists(weights_path):
                    self.classifier.load_state_dict(
                        torch.load(weights_path, map_location=self.device)
                    )
                    self.classifier_fine_tuned = True
                self.classifier.to(self.device).eval()
                self.classifier_available = True
            except Exception:
                pass

        self.transform = transforms.Compose([
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ])

    def verify(self, doc_bytes: bytes) -> dict:
        if not doc_bytes:
            return {"verification_score": 0.5, "flags": ["NO_DOCUMENT"], "text": ""}

        image = Image.open(io.BytesIO(doc_bytes)).convert("RGB")
        flags = []
        extracted_text = ""

        # OCR — DocTR from_images expects numpy arrays, not raw bytes
        if self.ocr_available:
            try:
                img_np = np.array(Image.open(io.BytesIO(doc_bytes)).convert('RGB'))
                doc = DocumentFile.from_images([img_np])
                result = self.ocr_model(doc)
                extracted_text = result.render()
            except Exception as exc:
                flags.append(f"OCR_ERROR:{str(exc)[:60]}")

        # Document classification
        doc_type = "unknown"
        if self.classifier_available:
            try:
                tensor = self.transform(image).unsqueeze(0).to(self.device)
                with torch.no_grad():
                    probs = torch.softmax(self.classifier(tensor), dim=1)[0]
                doc_type = self.DOC_TYPES[probs.argmax().item()]
            except Exception:
                pass

        # Expiry date extraction
        expiry_dates = self._extract_dates(extracted_text)
        expired = False
        for date_str in expiry_dates:
            parsed = self._try_parse_date(date_str)
            if parsed and parsed < datetime.now():
                expired = True
                flags.append(f"DOCUMENT_EXPIRED:{date_str}")

        if not extracted_text:
            flags.append("NO_TEXT_EXTRACTED")

        # ELA-based tampering check on the document image
        if self._ela_suspicious(image):
            flags.append("DOCUMENT_POSSIBLE_TAMPERING")

        verification_score = max(0.0, 1.0 - len(flags) * 0.2)

        return {
            "doc_type": doc_type,
            "extracted_text": extracted_text[:500] if extracted_text else "",
            "expiry_dates": expiry_dates,
            "expired": expired,
            "flags": flags,
            "flag_count": len(flags),
            "verification_score": verification_score,
            "suspicious": len(flags) > 0,
            "ocr_available": self.ocr_available,
        }

    # ------------------------------------------------------------------
    def _extract_dates(self, text: str) -> list:
        dates = []
        for pattern in self.DATE_PATTERNS:
            dates.extend(re.findall(pattern, text, re.IGNORECASE))
        return list(set(dates))

    def _try_parse_date(self, date_str: str):
        clean = re.sub(
            r"(?i)(valid\s*upto?\s*:?\s*|expir[yed]+\s*:?\s*)", "", date_str
        ).strip()
        for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%Y-%m-%d", "%m/%d/%Y"):
            try:
                return datetime.strptime(clean, fmt)
            except ValueError:
                continue
        return None

    def _ela_suspicious(self, image: Image.Image) -> bool:
        with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
            tmp_path = tmp.name
        try:
            image.save(tmp_path, "JPEG", quality=90)
            recompressed = Image.open(tmp_path).convert("RGB")
            ela_img = ImageChops.difference(image.convert("RGB"), recompressed)
            mean_val = float(np.mean(np.array(ela_img)))
            return mean_val > ELA_MEAN_THRESHOLD
        except Exception:
            return False
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
