"""
Module 6: EXIF Metadata Validation — Rule-based (no ML)
Flags editing software traces, timestamp mismatches, missing GPS, no camera info.
"""
import io
from datetime import datetime

import piexif
from PIL import Image


class MetadataValidator:
    EDITING_SOFTWARE = [
        "photoshop", "gimp", "lightroom", "snapseed", "facetune",
        "picsart", "vsco", "canva", "affinity", "pixelmator",
    ]

    def validate(self, image_bytes: bytes, claim_date: datetime) -> dict:
        flags = []
        metadata = {}

        try:
            img = Image.open(io.BytesIO(image_bytes))
            raw_exif = img.info.get("exif", b"")
            if not raw_exif:
                return {
                    "flags": ["NO_EXIF_DATA"],
                    "suspicious": True,
                    "flag_count": 1,
                    "metadata": {},
                }
            exif_data = piexif.load(raw_exif)
        except Exception as exc:
            return {
                "flags": ["EXIF_PARSE_ERROR"],
                "suspicious": True,
                "flag_count": 1,
                "metadata": {},
                "error": str(exc),
            }

        # --- Editing software ---
        software_raw = exif_data.get("0th", {}).get(piexif.ImageIFD.Software, b"")
        software = (
            software_raw.decode("utf-8", errors="ignore")
            if isinstance(software_raw, bytes)
            else str(software_raw)
        )
        metadata["software"] = software.strip()

        if any(s in software.lower() for s in self.EDITING_SOFTWARE):
            flags.append(f"EDITING_SOFTWARE_DETECTED:{software.strip()}")

        # --- Timestamp ---
        dt_raw = exif_data.get("Exif", {}).get(piexif.ExifIFD.DateTimeOriginal, b"")
        dt_str = (
            dt_raw.decode("utf-8", errors="ignore")
            if isinstance(dt_raw, bytes)
            else ""
        )

        if dt_str.strip():
            try:
                photo_date = datetime.strptime(dt_str.strip(), "%Y:%m:%d %H:%M:%S")
                metadata["photo_date"] = photo_date.isoformat()
                delta = abs((claim_date - photo_date).days)
                metadata["days_before_claim"] = delta

                if delta > 365:
                    flags.append("PHOTO_OVER_1_YEAR_OLD")
                elif delta > 30:
                    flags.append(f"TIMESTAMP_MISMATCH_{delta}_DAYS")
            except ValueError:
                flags.append("INVALID_TIMESTAMP_FORMAT")
        else:
            flags.append("NO_TIMESTAMP")

        # --- GPS ---
        gps = exif_data.get("GPS", {})
        if not gps:
            flags.append("NO_GPS_DATA")
        else:
            metadata["has_gps"] = True

        # --- Camera make / model ---
        make_raw = exif_data.get("0th", {}).get(piexif.ImageIFD.Make, b"")
        make = (
            make_raw.decode("utf-8", errors="ignore").strip()
            if isinstance(make_raw, bytes)
            else ""
        )
        model_raw = exif_data.get("0th", {}).get(piexif.ImageIFD.Model, b"")
        cam_model = (
            model_raw.decode("utf-8", errors="ignore").strip()
            if isinstance(model_raw, bytes)
            else ""
        )

        if make:
            metadata["camera_make"] = make
        if cam_model:
            metadata["camera_model"] = cam_model
        if not make and not cam_model:
            flags.append("NO_CAMERA_INFO")

        return {
            "flags": flags,
            "suspicious": len(flags) > 0,
            "flag_count": len(flags),
            "metadata": metadata,
        }
