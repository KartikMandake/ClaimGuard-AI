"""
Module 5: Damage Severity Classification — ResNet50
Classifies each YOLO-detected damage crop as Minor / Moderate / Severe.

Without fine-tuned weights: deterministic heuristic using edge density,
darkness, and colour irregularity — no random neural-net weights.

Fine-tune on CarDD severity annotations and place weights at:
    weights/severity_classifier.pth
"""
import io
import os

import numpy as np
import torch
import torch.nn as nn
import torchvision.models as models
from torchvision import transforms
from PIL import Image

from config import WEIGHTS_DIR


class SeverityClassifier:
    CLASSES = ["Minor", "Moderate", "Severe"]

    def __init__(self):
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.fine_tuned = False

        weights_path = os.path.join(WEIGHTS_DIR, "severity_classifier.pth")
        if os.path.exists(weights_path):
            torch.manual_seed(42)
            self.model = models.resnet50(weights=None)
            self.model.fc = nn.Linear(self.model.fc.in_features, 3)
            self.model.load_state_dict(
                torch.load(weights_path, map_location=self.device)
            )
            self.model.to(self.device).eval()
            self.fine_tuned = True
            self.transform = transforms.Compose([
                transforms.Resize((224, 224)),
                transforms.ToTensor(),
                transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
            ])
        # No model object needed for the heuristic path

    # ------------------------------------------------------------------
    def _heuristic_classify(self, image: Image.Image) -> dict:
        """
        Deterministic severity estimation from image properties.

        Damaged areas exhibit:
          • High edge density — crumpled metal, shattered glass, fractured parts
          • Elevated colour std — metallic glint, dark shadows, exposed internals
          • Increased darkness — creases and folds block reflected light

        Thresholds calibrated against typical car-damage crop statistics.
        """
        img = image.convert("RGB").resize((224, 224))
        arr = np.array(img, dtype=np.float32)
        gray = arr.mean(axis=2)

        # Edge density via finite differences
        h_edge = float(np.abs(np.diff(gray, axis=0)).mean())
        v_edge = float(np.abs(np.diff(gray, axis=1)).mean())
        edge_density = (h_edge + v_edge) / 2.0

        # Colour irregularity
        color_std = float(arr.std())

        # Darkness score (0 = white, 1 = black)
        darkness = 1.0 - float(arr.mean()) / 255.0

        # Combine: edge density drives classification most
        edge_score = float(np.clip(edge_density / 22.0, 0.0, 1.0))
        color_score = float(np.clip(color_std / 65.0, 0.0, 1.0))
        dark_score = float(np.clip(darkness / 0.7, 0.0, 1.0))

        combined = 0.60 * edge_score + 0.25 * color_score + 0.15 * dark_score

        if combined >= 0.65:
            idx = 2  # Severe
            probs = [0.05, 0.20, 0.75]
        elif combined >= 0.38:
            idx = 1  # Moderate
            probs = [0.10, 0.70, 0.20]
        else:
            idx = 0  # Minor
            probs = [0.75, 0.18, 0.07]

        return {
            "severity": self.CLASSES[idx],
            "confidence": round(probs[idx], 4),
            "probabilities": {c: round(probs[i], 4) for i, c in enumerate(self.CLASSES)},
            "fine_tuned": False,
        }

    def classify(self, image) -> dict:
        if not isinstance(image, Image.Image):
            image = Image.fromarray(image)

        if not self.fine_tuned:
            return self._heuristic_classify(image)

        image = image.convert("RGB")
        tensor = self.transform(image).unsqueeze(0).to(self.device)

        with torch.no_grad():
            probs = torch.softmax(self.model(tensor), dim=1)[0]

        idx = probs.argmax().item()
        return {
            "severity": self.CLASSES[idx],
            "confidence": round(float(probs[idx]), 4),
            "probabilities": {c: round(float(probs[i]), 4) for i, c in enumerate(self.CLASSES)},
            "fine_tuned": True,
        }
