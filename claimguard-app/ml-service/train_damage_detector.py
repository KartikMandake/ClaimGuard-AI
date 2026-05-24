"""Standalone training script for Module 4 — Damage Detection (YOLOv8m)."""
import os, json, shutil, sys
import yaml
import torch
from ultralytics import YOLO
from collections import defaultdict

# ── Config ────────────────────────────────────────────────────────────────────
SCRIPT_DIR  = os.path.dirname(os.path.abspath(__file__))
DATASET_DIR = os.path.join(SCRIPT_DIR, '..', 'datasets', 'car-damage')
YOLO_DIR    = os.path.join(SCRIPT_DIR, '..', 'datasets', 'car-damage-yolo')
DATA_YAML   = os.path.join(YOLO_DIR, 'data.yaml')
WEIGHTS_DIR = os.path.join(SCRIPT_DIR, 'weights')
BASE_WEIGHTS = 'yolov8m.pt'
EPOCHS      = 50
IMG_SIZE    = 640
BATCH_SIZE  = 16
DEVICE      = 0 if torch.cuda.is_available() else 'cpu'

os.makedirs(WEIGHTS_DIR, exist_ok=True)
os.makedirs(YOLO_DIR, exist_ok=True)
print(f'Device: {DEVICE}')
if torch.cuda.is_available():
    print(f'GPU: {torch.cuda.get_device_name(0)}')
    print(f'VRAM: {torch.cuda.get_device_properties(0).total_memory / 1e9:.1f} GB')


# ── Step 1: Convert COCO → YOLO format ───────────────────────────────────────
def coco_to_yolo(coco_json, img_src_dir, yolo_img_dir, yolo_lbl_dir):
    os.makedirs(yolo_img_dir, exist_ok=True)
    os.makedirs(yolo_lbl_dir, exist_ok=True)
    with open(coco_json) as f:
        coco = json.load(f)
    cat_map    = {cat['id']: i for i, cat in enumerate(coco['categories'])}
    class_names = [cat['name'] for cat in coco['categories']]
    img_meta   = {img['id']: img for img in coco['images']}
    ann_by_img = defaultdict(list)
    for ann in coco['annotations']:
        ann_by_img[ann['image_id']].append(ann)
    converted = 0
    for img_id, meta in img_meta.items():
        fname = meta['file_name']
        W, H  = meta['width'], meta['height']
        src   = os.path.join(img_src_dir, fname)
        if not os.path.exists(src):
            continue
        dst = os.path.join(yolo_img_dir, fname)
        if not os.path.exists(dst):
            shutil.copy2(src, dst)
        label_file = os.path.join(yolo_lbl_dir, os.path.splitext(fname)[0] + '.txt')
        if not os.path.exists(label_file):
            with open(label_file, 'w') as lf:
                for ann in ann_by_img[img_id]:
                    if ann.get('iscrowd', 0): continue
                    cls = cat_map[ann['category_id']]
                    x, y, w, h = ann['bbox']
                    lf.write(f'{cls} {(x+w/2)/W:.6f} {(y+h/2)/H:.6f} {w/W:.6f} {h/H:.6f}\n')
        converted += 1
    print(f'  {converted} images in {os.path.basename(yolo_img_dir)}')
    return class_names


if not os.path.exists(DATA_YAML):
    print('Converting COCO → YOLO format...')
    class_names = None
    for split in ('train', 'valid', 'test'):
        coco_json = os.path.join(DATASET_DIR, split, '_annotations.coco.json')
        if not os.path.exists(coco_json):
            print(f'  Skipping {split}')
            continue
        names = coco_to_yolo(
            coco_json,
            os.path.join(DATASET_DIR, split),
            os.path.join(YOLO_DIR, 'images', split),
            os.path.join(YOLO_DIR, 'labels', split),
        )
        class_names = names
    if not class_names:
        sys.exit('ERROR: No COCO annotations found.')
    yaml_content = {
        'path':  os.path.abspath(YOLO_DIR),
        'train': 'images/train',
        'val':   'images/valid',
        'test':  'images/test',
        'nc':    len(class_names),
        'names': class_names,
    }
    with open(DATA_YAML, 'w') as f:
        yaml.dump(yaml_content, f, default_flow_style=False)
    print(f'data.yaml written → {DATA_YAML}')
    print(f'Classes: {class_names}')
else:
    print(f'YOLO dataset already prepared: {DATA_YAML}')


# ── Step 2: Train YOLOv8m ─────────────────────────────────────────────────────
print(f'\nTraining YOLOv8m for {EPOCHS} epochs...')
model = YOLO(BASE_WEIGHTS)
results = model.train(
    data=DATA_YAML,
    epochs=EPOCHS,
    imgsz=IMG_SIZE,
    batch=BATCH_SIZE,
    device=DEVICE,
    project=os.path.join(SCRIPT_DIR, 'runs', 'damage_detection'),
    name='yolov8m_damage',
    exist_ok=True,
    patience=15,
    save=True,
    amp=True,
)

# ── Step 3: Copy best weights ─────────────────────────────────────────────────
best_pt = os.path.join(SCRIPT_DIR, 'runs', 'damage_detection', 'yolov8m_damage', 'weights', 'best.pt')
dest    = os.path.join(WEIGHTS_DIR, 'damage_detector.pt')
if os.path.exists(best_pt):
    shutil.copy2(best_pt, dest)
    print(f'\nWeights saved → {dest}')
else:
    print(f'WARNING: best.pt not found at {best_pt}')
