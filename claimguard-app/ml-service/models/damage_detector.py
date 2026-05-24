"""
Module 4: Vehicle Damage Detection — YOLOv8
Detects and draws bounding boxes around damage types.

Fine-tune on CarDD / Roboflow car-damage datasets.
Place fine-tuned weights at: weights/damage_detector.pt
"""
import io
import os

import numpy as np
from PIL import Image
from ultralytics import YOLO

from config import WEIGHTS_DIR


class DamageDetector:
    # Labels used when the model is fine-tuned on a vehicle damage dataset
    DAMAGE_CLASSES = [
        "dent", "scratch", "broken_headlight",
        "cracked_bumper", "broken_glass", "rust", "deformation",
    ]

    def __init__(self):
        custom_weights = os.path.join(WEIGHTS_DIR, "damage_detector.pt")
        if os.path.exists(custom_weights):
            self.model = YOLO(custom_weights)
            self.fine_tuned = True
        else:
            # Pretrained YOLOv8m — general object detector until fine-tuned
            self.model = YOLO("yolov8m.pt")
            self.fine_tuned = False

    def detect(self, image_bytes: bytes) -> dict:
        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        img_array = np.array(image)

        results = self.model(img_array, verbose=False)

        detections = []
        for box in results[0].boxes:
            cls_id = int(box.cls)
            name = results[0].names.get(cls_id, f"object_{cls_id}")
            detections.append({
                "damage_type": name,
                "confidence": float(box.conf),
                "bbox": box.xyxy[0].tolist(),
            })

        return {
            "detections": detections,
            "damage_count": len(detections),
            "flagged": len(detections) > 0,
            "fine_tuned": self.fine_tuned,
        }
