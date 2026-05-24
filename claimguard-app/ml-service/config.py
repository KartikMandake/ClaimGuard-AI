import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
WEIGHTS_DIR = os.path.join(BASE_DIR, "weights")
TEMP_DIR = os.path.join(BASE_DIR, "temp")

os.makedirs(WEIGHTS_DIR, exist_ok=True)
os.makedirs(TEMP_DIR, exist_ok=True)

ML_SERVICE_HOST = os.getenv("ML_SERVICE_HOST", "0.0.0.0")
ML_SERVICE_PORT = int(os.getenv("ML_SERVICE_PORT", "8000"))

# Detection thresholds
FAKE_IMAGE_THRESHOLD = float(os.getenv("FAKE_IMAGE_THRESHOLD", "0.7"))
TAMPER_THRESHOLD = float(os.getenv("TAMPER_THRESHOLD", "30.0"))
ELA_MEAN_THRESHOLD = float(os.getenv("ELA_MEAN_THRESHOLD", "15.0"))
FRAUD_HIGH_THRESHOLD = float(os.getenv("FRAUD_HIGH_THRESHOLD", "0.70"))
FRAUD_MEDIUM_THRESHOLD = float(os.getenv("FRAUD_MEDIUM_THRESHOLD", "0.40"))
