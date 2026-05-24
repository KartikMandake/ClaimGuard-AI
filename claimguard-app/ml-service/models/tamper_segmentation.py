"""
Module 3: Tampering Detection Part 2 — U-Net Segmentation
Takes the ELA heatmap and produces a binary mask of manipulated regions.

Without fine-tuned weights: deterministic heuristic derived directly from
ELA pixel statistics — no random neural-net weights involved, so the result
is identical for the same input on every run.

Fine-tune on CASIA / Columbia / COVERAGE datasets and place weights at:
    weights/tamper_segmentation.pth
"""
import os

import numpy as np
import torch
import segmentation_models_pytorch as smp
from torchvision import transforms
from PIL import Image

from config import WEIGHTS_DIR, TAMPER_THRESHOLD


class TamperSegmentation:
    def __init__(self):
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.fine_tuned = False

        weights_path = os.path.join(WEIGHTS_DIR, "tamper_segmentation.pth")
        if os.path.exists(weights_path):
            torch.manual_seed(42)
            self.model = smp.Unet(
                encoder_name="resnet34",
                encoder_weights=None,
                in_channels=3,
                classes=1,
                activation="sigmoid",
            )
            self.model.load_state_dict(
                torch.load(weights_path, map_location=self.device)
            )
            self.model.to(self.device).eval()
            self.fine_tuned = True
            self.transform = transforms.Compose([
                transforms.Resize((256, 256)),
                transforms.ToTensor(),
                transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
            ])
        # No model object needed for the heuristic path

    # ------------------------------------------------------------------
    def _heuristic_detect(self, ela_array: np.ndarray) -> dict:
        """
        Derive tamper confidence from ELA pixel statistics — fully deterministic.

        Logic: regions that were re-saved at a different JPEG quality show up
        as bright spots in the ELA array.  We mark pixels more than 2 standard
        deviations above the image mean as suspicious, then weight both the
        overall brightness and the suspicious-pixel fraction.
        """
        arr = ela_array.astype(np.float32)

        # Reduce to single channel if RGB
        if arr.ndim == 3:
            arr2d = arr.mean(axis=2)
        else:
            arr2d = arr

        mean_val = float(arr2d.mean())
        std_val = float(arr2d.std())

        # Suspicious = significantly above mean
        threshold = mean_val + 2.0 * std_val
        suspicious_mask = (arr2d > threshold).astype(np.float32)
        suspicious_frac = float(suspicious_mask.mean())

        # Tamper confidence: blend absolute brightness + fraction of hot pixels
        # Calibrated so a clean JPEG gives ~5–15%, a tampered image ~35–70%
        confidence = float(np.clip(
            (mean_val / 50.0) * 20.0 + suspicious_frac * 50.0,
            0.0,
            100.0,
        ))

        return {
            "mask": suspicious_mask.tolist(),
            "tamper_confidence": round(confidence, 2),
            "flagged": confidence > TAMPER_THRESHOLD,
            "fine_tuned": False,
        }

    def detect(self, ela_array: np.ndarray) -> dict:
        if not self.fine_tuned:
            return self._heuristic_detect(ela_array)

        pil_image = Image.fromarray(ela_array.astype(np.uint8))
        tensor = self.transform(pil_image).unsqueeze(0).to(self.device)

        with torch.no_grad():
            mask = self.model(tensor)

        mask_np = mask.squeeze().cpu().numpy()
        tamper_percent = float(mask_np.mean()) * 100

        return {
            "mask": mask_np.tolist(),
            "tamper_confidence": round(tamper_percent, 2),
            "flagged": tamper_percent > TAMPER_THRESHOLD,
            "fine_tuned": True,
        }
