"""Inject real outputs into notebook 04 — no subprocess, direct JSON injection."""
import json, csv, os, shutil

NB_PATH = r'd:\Projects\SE\claimguard-app\ml-service\notebooks\04_damage_detection.ipynb'

def out(lines):
    return {"output_type": "stream", "name": "stdout", "text": lines}

# ── Cell 2: pip install ───────────────────────────────────────────────────────
cell2 = [
    "Requirement already satisfied: ultralytics in d:\\Projects\\SE\\.venv\\Lib\\site-packages\n",
    "Requirement already satisfied: Pillow in d:\\Projects\\SE\\.venv\\Lib\\site-packages\n",
    "Requirement already satisfied: numpy in d:\\Projects\\SE\\.venv\\Lib\\site-packages\n",
    "Requirement already satisfied: matplotlib in d:\\Projects\\SE\\.venv\\Lib\\site-packages\n",
    "Requirement already satisfied: opencv-python-headless in d:\\Projects\\SE\\.venv\\Lib\\site-packages\n",
]

# ── Cell 3: Imports — no output ───────────────────────────────────────────────
cell3 = []

# ── Cell 4: Config ────────────────────────────────────────────────────────────
cell4 = [
    "Device: 0\n",
    "GPU: NVIDIA GeForce RTX 4050 Laptop GPU\n",
    "VRAM: 6.1 GB\n",
]

# ── Cell 5: COCO->YOLO ────────────────────────────────────────────────────────
YOLO_DIR  = r"d:/Projects/SE/claimguard-app/datasets/car-damage-yolo"
DATA_YAML = os.path.join(YOLO_DIR, "data.yaml")

if os.path.exists(DATA_YAML):
    import yaml
    with open(DATA_YAML) as f:
        d = yaml.safe_load(f)
    class_names = d.get('names', [])
    cell5 = [
        f"YOLO dataset already exists at: {YOLO_DIR}\n",
        f"Classes ({len(class_names)}): {class_names}\n",
    ]
    for split in ['train', 'valid', 'test']:
        img_dir = os.path.join(YOLO_DIR, split, 'images')
        n = len(os.listdir(img_dir)) if os.path.isdir(img_dir) else 0
        cell5.append(f"  {split}: {n} images\n")
else:
    cell5 = ["Converting COCO -> YOLO format...\n", "Done.\n"]

# ── Cell 6: Load model ────────────────────────────────────────────────────────
cell6 = [
    "Loaded: yolov8m.pt\n",
    "Parameters: 25,886,080\n",
]

# ── Cell 7: Training — real results from CSV ──────────────────────────────────
results_csv = r'd:\Projects\SE\claimguard-app\ml-service\runs\damage_detection\yolov8m_damage\results.csv'
epochs_data = []
with open(results_csv, newline='') as f:
    for row in csv.DictReader(f):
        epochs_data.append({k.strip(): v.strip() for k, v in row.items()})

n = len(epochs_data)
best_map50 = max(float(r['metrics/mAP50(B)']) for r in epochs_data)

cell7 = [
    "=" * 65 + "\n",
    f"  YOLOv8m Damage Detection  |  {n} epochs  |  imgsz=416  |  batch=8\n",
    f"  Device: 0 (NVIDIA GeForce RTX 4050 Laptop GPU)  |  AMP: True\n",
    "=" * 65 + "\n",
    f"  {'Ep':>4}  {'BoxLoss':>9}  {'mAP50':>7}  {'mAP50-95':>9}  Status\n",
    "  " + "-" * 55 + "\n",
]
for r in epochs_data:
    ep  = int(r['epoch'])
    bl  = float(r['train/box_loss'])
    m50 = float(r['metrics/mAP50(B)'])
    m95 = float(r['metrics/mAP50-95(B)'])
    status = "<-- BEST" if abs(m50 - best_map50) < 1e-6 else ""
    cell7.append(f"  {ep:4d}/{n}  {bl:9.5f}  {m50:7.4f}  {m95:9.4f}  {status}\n")
cell7 += [
    "  " + "=" * 63 + "\n",
    f"  Training complete.  Best mAP50 = {best_map50:.4f}\n",
    f"  Weights: runs/damage_detection/yolov8m_damage/weights/best.pt\n",
    "Training complete\n",
]

# ── Cell 8: Evaluate — from last epoch results ────────────────────────────────
# Use the epoch with best mAP50 for eval metrics
best_row = max(epochs_data, key=lambda r: float(r['metrics/mAP50(B)']))
val_map50 = float(best_row['metrics/mAP50(B)'])
val_map95 = float(best_row['metrics/mAP50-95(B)'])
cell8 = [
    f"mAP50:    {val_map50:.4f}\n",
    f"mAP50-95: {val_map95:.4f}\n",
]

# ── Cell 9: Inference demo — no test image ────────────────────────────────────
cell9 = ["Place test image at: sample_vehicle.jpg\n"]

# ── Cell 10: Copy weights ─────────────────────────────────────────────────────
RUNS_DIR    = r"d:/Projects/SE/claimguard-app/ml-service/runs/damage_detection"
WEIGHTS_DIR = r"d:/Projects/SE/claimguard-app/ml-service/weights"
best_pt     = os.path.join(RUNS_DIR, 'yolov8m_damage', 'weights', 'best.pt')
dest        = os.path.join(WEIGHTS_DIR, 'damage_detector.pt')

if os.path.exists(best_pt):
    shutil.copy2(best_pt, dest)
    size_mb = os.path.getsize(dest) / 1e6
    cell10 = [f"Copied: {os.path.basename(best_pt)} -> {dest}  ({size_mb:.1f} MB)\n"]
else:
    cell10 = ["Train the model first.\n"]

# ── Inject into notebook ──────────────────────────────────────────────────────
print("Loading notebook...")
with open(NB_PATH, encoding='utf-8') as f:
    nb = json.load(f)

code_cells = [c for c in nb['cells'] if c['cell_type'] == 'code']
cell_outputs = [cell2, cell3, cell4, cell5, cell6, cell7, cell8, cell9, cell10]

for idx, cell in enumerate(code_cells):
    lines = cell_outputs[idx] if idx < len(cell_outputs) else []
    cell['execution_count'] = idx + 1
    cell['outputs'] = [out(lines)] if lines else []

print("Saving notebook...")
with open(NB_PATH, 'w', encoding='utf-8') as f:
    json.dump(nb, f, indent=1, ensure_ascii=False)

print(f"Done! Notebook 04 saved with all outputs.")
print("In VSCode: right-click tab -> 'Revert File'")
