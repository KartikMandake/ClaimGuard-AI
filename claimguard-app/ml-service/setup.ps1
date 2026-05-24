# ClaimGuard AI - ML Service Setup (Windows PowerShell)
# Run once before starting the ML service for the first time.

Write-Host "=== ClaimGuard AI - ML Service Setup ===" -ForegroundColor Cyan

# 1. Create and activate virtual environment
if (-not (Test-Path "venv")) {
    Write-Host "[1/4] Creating Python virtual environment..." -ForegroundColor Yellow
    python -m venv venv
} else {
    Write-Host "[1/4] Virtual environment already exists." -ForegroundColor Green
}

Write-Host "[2/4] Activating virtual environment..." -ForegroundColor Yellow
& ".\venv\Scripts\Activate.ps1"

# 2. Install dependencies
Write-Host "[3/4] Installing Python dependencies (this may take a few minutes)..." -ForegroundColor Yellow
pip install --upgrade pip
pip install -r requirements.txt

# 3. Download spaCy English model
Write-Host "[4/4] Downloading spaCy English model..." -ForegroundColor Yellow
python -m spacy download en_core_web_sm

Write-Host ""
Write-Host "=== Setup complete! ===" -ForegroundColor Green
Write-Host ""
Write-Host "To start the ML service:" -ForegroundColor Cyan
Write-Host "  .\venv\Scripts\Activate.ps1" -ForegroundColor White
Write-Host "  uvicorn main:app --host 0.0.0.0 --port 8000 --reload" -ForegroundColor White
Write-Host ""
Write-Host "Or from the project root:" -ForegroundColor Cyan
Write-Host "  npm run ml          # ML service only" -ForegroundColor White
Write-Host "  npm run start-all   # backend + frontend + ML together" -ForegroundColor White
Write-Host ""
Write-Host "Fine-tuned model weights go in: ml-service\weights\" -ForegroundColor Yellow
Write-Host "  fake_image_detector.pth    (EfficientNet-B4 - CIFAKE dataset)" -ForegroundColor Gray
Write-Host "  tamper_segmentation.pth    (U-Net - CASIA dataset)" -ForegroundColor Gray
Write-Host "  damage_detector.pt         (YOLOv8 - CarDD / Roboflow)" -ForegroundColor Gray
Write-Host "  severity_classifier.pth    (ResNet50 - damage severity labels)" -ForegroundColor Gray
Write-Host "  doc_classifier.pth         (EfficientNet-B0 - document types)" -ForegroundColor Gray
Write-Host "  fraud_scorer.joblib        (XGBoost - labeled fraud data)" -ForegroundColor Gray
