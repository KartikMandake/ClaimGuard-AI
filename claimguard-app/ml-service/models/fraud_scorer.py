"""
Module 8: Fraud Scoring Engine — XGBoost
Combines outputs from all 7 upstream modules into a single fraud probability.

Without real labeled fraud data the scorer trains once on realistic synthetic
data, saves the model to weights/fraud_scorer.joblib, and reloads it on every
subsequent start — so scores are stable across restarts.

To retrain on real data:
    scorer = FraudScorer(force_retrain=True)
    scorer.save()
"""
import os

import joblib
import numpy as np
import xgboost as xgb

from config import WEIGHTS_DIR, FRAUD_HIGH_THRESHOLD, FRAUD_MEDIUM_THRESHOLD


class FraudScorer:
    FEATURE_NAMES = [
        "fake_image_score",
        "tamper_confidence_norm",
        "damage_count_norm",
        "severity_score_norm",
        "editing_software",
        "timestamp_mismatch",
        "no_gps",
        "doc_risk_score",
    ]

    def __init__(self, force_retrain: bool = False):
        weights_path = os.path.join(WEIGHTS_DIR, "fraud_scorer.joblib")

        if not force_retrain and os.path.exists(weights_path):
            self.model = joblib.load(weights_path)
            self.fine_tuned = os.path.getsize(weights_path) > 50_000  # heuristic vs real
        else:
            self.model = self._build_heuristic_model()
            self.fine_tuned = False
            # Persist immediately so the next server start reuses these exact weights
            joblib.dump(self.model, weights_path)

    # ------------------------------------------------------------------
    def _build_heuristic_model(self) -> xgb.XGBClassifier:
        """
        Train on realistic synthetic fraud patterns so the model generalises
        properly from day one.

        Genuine claims (label 0):
          • Real photo (low fake score), no tampering, actual damage,
            valid EXIF, valid docs, no editing software.

        Fraudulent claims (label 1):
          • AI-generated or tampered photos, missing GPS, edited metadata,
            suspicious document scores.
        """
        rng = np.random.default_rng(42)
        n = 4000

        # ---- Genuine claim profiles ----
        n_genuine = n // 2
        genuine = np.column_stack([
            rng.beta(1.5, 8.0, n_genuine),       # fake_image_score: mostly low
            rng.beta(1.5, 6.0, n_genuine),        # tamper_confidence_norm: mostly low
            rng.beta(3.0, 5.0, n_genuine),        # damage_count_norm: moderate damage common
            rng.beta(4.0, 4.0, n_genuine),        # severity_score_norm: balanced
            rng.binomial(1, 0.05, n_genuine),     # editing_software: rare
            rng.binomial(1, 0.08, n_genuine),     # timestamp_mismatch: rare
            rng.binomial(1, 0.30, n_genuine),     # no_gps: sometimes missing (phones vary)
            rng.beta(1.5, 6.0, n_genuine),        # doc_risk_score: low (good docs)
        ])
        y_genuine = np.zeros(n_genuine, dtype=int)

        # ---- Fraudulent claim profiles ----
        n_fraud = n // 2
        fraud = np.column_stack([
            rng.beta(5.0, 2.0, n_fraud),          # fake_image_score: often high
            rng.beta(4.0, 2.5, n_fraud),          # tamper_confidence_norm: elevated
            rng.beta(1.5, 5.0, n_fraud),          # damage_count_norm: often minimal (staged)
            rng.beta(2.0, 5.0, n_fraud),          # severity_score_norm: often minor
            rng.binomial(1, 0.65, n_fraud),       # editing_software: common flag
            rng.binomial(1, 0.70, n_fraud),       # timestamp_mismatch: common flag
            rng.binomial(1, 0.80, n_fraud),       # no_gps: almost always missing
            rng.beta(5.0, 2.0, n_fraud),          # doc_risk_score: high (bad/fake docs)
        ])
        y_fraud = np.ones(n_fraud, dtype=int)

        X = np.vstack([genuine, fraud])
        y = np.concatenate([y_genuine, y_fraud])

        # Shuffle
        idx = rng.permutation(len(y))
        X, y = X[idx], y[idx]

        clf = xgb.XGBClassifier(
            n_estimators=300,
            max_depth=5,
            learning_rate=0.05,
            subsample=0.8,
            colsample_bytree=0.8,
            min_child_weight=3,
            gamma=0.1,
            eval_metric="logloss",
            random_state=42,
            n_jobs=-1,
        )
        clf.fit(X, y)
        return clf

    # ------------------------------------------------------------------
    def _build_features(self, r: dict) -> np.ndarray:
        return np.array([[
            float(r.get("fake_image_score", 0.0)),
            float(r.get("tamper_confidence", 0.0)) / 100.0,
            min(float(r.get("damage_count", 0)) / 10.0, 1.0),
            float(r.get("severity_score", 0)) / 3.0,
            float(bool(r.get("editing_software", False))),
            float(bool(r.get("timestamp_mismatch", False))),
            float(bool(r.get("no_gps", False))),
            float(r.get("doc_verification_score", 0.5)),
        ]])

    def predict(self, results: dict) -> dict:
        features = self._build_features(results)
        prob = float(self.model.predict_proba(features)[0][1])

        if prob >= FRAUD_HIGH_THRESHOLD:
            risk_category = "High Risk"
            risk_level = 3
        elif prob >= FRAUD_MEDIUM_THRESHOLD:
            risk_category = "Medium Risk"
            risk_level = 2
        else:
            risk_category = "Low Risk"
            risk_level = 1

        return {
            "fraud_probability": round(prob, 4),
            "fraud_score": int(prob * 100),
            "risk_category": risk_category,
            "risk_level": risk_level,
            "fine_tuned": self.fine_tuned,
            "feature_importance": {
                name: round(float(features[0][i]), 4)
                for i, name in enumerate(self.FEATURE_NAMES)
            },
        }

    def save(self, path: str = None):
        if path is None:
            path = os.path.join(WEIGHTS_DIR, "fraud_scorer.joblib")
        joblib.dump(self.model, path)
        print(f"Fraud scorer saved to {path}")
