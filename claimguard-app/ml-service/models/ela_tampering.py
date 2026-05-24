"""
Module 2: Tampering Detection Part 1 — Error Level Analysis (ELA)
Algorithm-based; no ML model required.
Re-compresses at a known quality and highlights regions saved at a different level.
"""
import io
import os
import tempfile

import numpy as np
from PIL import Image, ImageChops, ImageEnhance

from config import ELA_MEAN_THRESHOLD


class ELATampering:
    def __init__(self, quality: int = 90):
        self.quality = quality

    def perform_ela(self, image_bytes: bytes) -> dict:
        original = Image.open(io.BytesIO(image_bytes)).convert("RGB")

        with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
            tmp_path = tmp.name

        try:
            original.save(tmp_path, "JPEG", quality=self.quality)
            recompressed = Image.open(tmp_path).convert("RGB")

            ela_image = ImageChops.difference(original, recompressed)

            extrema = ela_image.getextrema()
            max_diff = max(e[1] for e in extrema)
            scale = 255.0 / max_diff if max_diff != 0 else 1.0
            ela_image = ImageEnhance.Brightness(ela_image).enhance(scale)

            ela_array = np.array(ela_image)
            mean_diff = float(np.mean(ela_array))

            return {
                "ela_array": ela_array,
                "mean_ela_value": mean_diff,
                "max_ela_value": float(max_diff),
                "potential_tampering": mean_diff > ELA_MEAN_THRESHOLD,
                "ela_quality_used": self.quality,
            }
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
