"""
Module 1: Fake Image Detection — EfficientNet-B4
Classifies vehicle images as genuine (camera-captured) or AI-generated.

Without fine-tuned weights: deterministic heuristic using spatial noise,
high-frequency content, and color-channel analysis.  Results are identical
on every call for the same input image.

Fine-tune on CIFAKE / RAISE datasets and place weights at:
    weights/fake_image_detector.pth
"""
import io
import os

import numpy as np
import torch
import timm
from torchvision import transforms
from PIL import Image

from config import WEIGHTS_DIR, FAKE_IMAGE_THRESHOLD


class FakeImageDetector:
    def __init__(self):
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

        weights_path = os.path.join(WEIGHTS_DIR, "fake_image_detector.pth")
        if os.path.exists(weights_path):
            # Seed before creation so any random ops are reproducible
            torch.manual_seed(42)
            self.model = timm.create_model(
                "efficientnet_b4", pretrained=False, num_classes=2
            )
            self.model.load_state_dict(
                torch.load(weights_path, map_location=self.device)
            )
            self.model.to(self.device).eval()
            self.fine_tuned = True
            self.transform = transforms.Compose([
                transforms.Resize((380, 380)),
                transforms.ToTensor(),
                transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
            ])
        else:
            # No trained weights — use deterministic image-analysis heuristic.
            # Do NOT load the pretrained model to avoid the randomly initialized
            # classification head producing inconsistent outputs.
            self.model = None
            self.fine_tuned = False

    # ------------------------------------------------------------------
    def _heuristic_predict(self, image_bytes: bytes) -> dict:
        """
        Deterministic fake-image detection based on three image statistics.

        Real camera photos exhibit:
          • Natural sensor noise (high local block std-dev)
          • Rich high-frequency detail (edges, textures)
          • Natural per-channel colour variation

        AI-generated images tend to be either unnaturally smooth or have
        artificially uniform textures that deviate from these ranges.
        """
        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        arr = np.array(image, dtype=np.float32)

        gray = arr.mean(axis=2)
        h, w = gray.shape

        # 1. Spatial noise: mean std of 8×8 blocks (real photos: 8–40)
        step = 8
        block_stds = [
            gray[i: i + step, j: j + step].std()
            for i in range(0, h - step, step)
            for j in range(0, w - step, step)
        ]
        mean_local_std = float(np.mean(block_stds)) if block_stds else 10.0

        # 2. High-frequency edge content
        hf = (
            float(np.abs(np.diff(gray, axis=0)).mean())
            + float(np.abs(np.diff(gray, axis=1)).mean())
        ) / 2.0

        # 3. Per-channel colour variation (AI images can have unnatural channel ratios)
        ch_stds = [float(arr[:, :, c].std()) for c in range(3)]
        color_var = float(np.std(ch_stds))

        # Normalise each signal to [0, 1] — higher = more natural/genuine
        noise_score = float(np.clip(mean_local_std / 32.0, 0.0, 1.0))
        freq_score = float(np.clip(hf / 16.0, 0.0, 1.0))
        color_score = float(np.clip(color_var / 10.0, 0.0, 1.0))

        naturalness = 0.50 * noise_score + 0.30 * freq_score + 0.20 * color_score
        ai_prob = float(np.clip(1.0 - naturalness, 0.03, 0.92))

        label = "AI-Generated" if ai_prob > FAKE_IMAGE_THRESHOLD else "Genuine"
        return {
            "label": label,
            "confidence": ai_prob,
            "genuine_probability": round(1.0 - ai_prob, 4),
            "ai_generated_probability": round(ai_prob, 4),
            "flagged": label == "AI-Generated",
            "fine_tuned": False,
        }

    def predict(self, image_bytes: bytes) -> dict:
        if not self.fine_tuned:
            return self._heuristic_predict(image_bytes)

        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        tensor = self.transform(image).unsqueeze(0).to(self.device)

        with torch.no_grad():
            probs = torch.softmax(self.model(tensor), dim=1)[0]

        ai_prob = float(probs[1])
        genuine_prob = float(probs[0])
        label = "AI-Generated" if ai_prob > FAKE_IMAGE_THRESHOLD else "Genuine"

        return {
            "label": label,
            "confidence": round(ai_prob, 4),
            "genuine_probability": round(genuine_prob, 4),
            "ai_generated_probability": round(ai_prob, 4),
            "flagged": label == "AI-Generated",
            "fine_tuned": True,
        }
