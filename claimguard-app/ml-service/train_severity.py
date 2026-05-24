"""Standalone training script — ResNet50 Severity Classification."""
import os, sys, time, datetime, random
os.environ['PYTORCH_CUDA_ALLOC_CONF'] = 'expandable_segments:True'

import torch
import torch.nn as nn
import torchvision.models as models
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms
from PIL import Image
import pandas as pd

# ── Config ────────────────────────────────────────────────────────────────────
BASE_DIR    = r'd:\Projects\SE\claimguard-app'
WEIGHTS_DIR = os.path.join(BASE_DIR, 'ml-service', 'weights')
DATASET_DIR = os.path.join(BASE_DIR, 'datasets', 'Car Damage Severity Detection-CarDD.v3i.coco')
CSV_PATH    = os.path.join(DATASET_DIR, 'car_df.csv')
IMG_SIZE    = 224
BATCH_SIZE  = 8
EPOCHS      = 20
LR          = 1e-4
CLASSES     = ['Minor', 'Moderate', 'Severe']
CSV_TO_3CLASS = {0: 0, 1: 1, 2: 1, 3: 2}
DEVICE      = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

os.makedirs(WEIGHTS_DIR, exist_ok=True)
print(f'Device: {DEVICE}')
if torch.cuda.is_available():
    print(f'GPU : {torch.cuda.get_device_name(0)}')
    print(f'VRAM: {torch.cuda.get_device_properties(0).total_memory/1e9:.1f} GB')
    torch.cuda.empty_cache()

# ── Dataset ───────────────────────────────────────────────────────────────────
class CarDDDataset(Dataset):
    def __init__(self, records, img_dirs, transform=None):
        self.items = []
        for name, enc in records:
            for d in img_dirs:
                p = os.path.join(d, name)
                if os.path.exists(p):
                    self.items.append((p, CSV_TO_3CLASS[enc]))
                    break
        self.transform = transform

    def __len__(self): return len(self.items)

    def __getitem__(self, idx):
        path, label = self.items[idx]
        img = Image.open(path).convert('RGB')
        if self.transform:
            img = self.transform(img)
        return img, label


if not os.path.exists(CSV_PATH):
    sys.exit(f'ERROR: CSV not found at {CSV_PATH}')

df = pd.read_csv(CSV_PATH)
img_dirs = [
    os.path.join(DATASET_DIR, 'train'),
    os.path.join(DATASET_DIR, 'test'),
    os.path.join(DATASET_DIR, 'valid'),
    DATASET_DIR,
]
records = list(zip(df['image_name'], df['class_encoded']))
random.shuffle(records)
split = int(0.8 * len(records))
train_records, val_records = records[:split], records[split:]

train_tf = transforms.Compose([
    transforms.Resize((IMG_SIZE, IMG_SIZE)),
    transforms.RandomHorizontalFlip(),
    transforms.ColorJitter(0.2, 0.2, 0.2),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])
val_tf = transforms.Compose([
    transforms.Resize((IMG_SIZE, IMG_SIZE)),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])

train_ds = CarDDDataset(train_records, img_dirs, train_tf)
val_ds   = CarDDDataset(val_records,   img_dirs, val_tf)
train_loader = DataLoader(train_ds, BATCH_SIZE, shuffle=True,  num_workers=0, pin_memory=torch.cuda.is_available())
val_loader   = DataLoader(val_ds,   BATCH_SIZE, shuffle=False, num_workers=0, pin_memory=torch.cuda.is_available())
print(f'Train: {len(train_ds)}  Val: {len(val_ds)}')

# ── Model (head-only, no unfreeze — avoids CUDA OOM) ─────────────────────────
model = models.resnet50(weights=models.ResNet50_Weights.IMAGENET1K_V2)
model.fc = nn.Linear(model.fc.in_features, 3)
for p in model.parameters():
    p.requires_grad = False
for p in model.fc.parameters():
    p.requires_grad = True
model = model.to(DEVICE)

criterion = nn.CrossEntropyLoss()
optimizer = torch.optim.AdamW(filter(lambda p: p.requires_grad, model.parameters()), lr=LR)
scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS)
scaler    = torch.amp.GradScaler('cuda') if torch.cuda.is_available() else None

# ── Training ──────────────────────────────────────────────────────────────────
print(f"\n{'='*60}")
print(f"  ResNet50 Severity | {EPOCHS} epochs | batch={BATCH_SIZE} | {DEVICE}")
print(f"  Started: {datetime.datetime.now().strftime('%H:%M:%S')}")
print(f"{'='*60}")
print(f"{'Ep':>4} | {'Loss':>7} | {'ValAcc':>7} | {'Time':>6} | Status")
print(f"{'-'*50}")

best_acc = 0.0
for epoch in range(EPOCHS):
    t0 = time.time()
    model.train()
    total_loss = 0
    for imgs, labels in train_loader:
        imgs, labels = imgs.to(DEVICE), labels.to(DEVICE)
        optimizer.zero_grad()
        if scaler:
            with torch.amp.autocast('cuda'):
                loss = criterion(model(imgs), labels)
            scaler.scale(loss).backward()
            scaler.step(optimizer)
            scaler.update()
        else:
            loss = criterion(model(imgs), labels)
            loss.backward()
            optimizer.step()
        total_loss += loss.item()

    model.eval()
    correct = total = 0
    with torch.no_grad():
        for imgs, labels in val_loader:
            preds = model(imgs.to(DEVICE)).argmax(1)
            correct += (preds == labels.to(DEVICE)).sum().item()
            total   += labels.size(0)

    acc = correct / total
    scheduler.step()
    if torch.cuda.is_available():
        torch.cuda.empty_cache()

    status = ''
    if acc > best_acc:
        best_acc = acc
        torch.save(model.state_dict(), os.path.join(WEIGHTS_DIR, 'severity_classifier.pth'))
        status = '<-- BEST'

    print(f"  {epoch+1:2d}/{EPOCHS} | {total_loss/len(train_loader):7.4f} | {acc:6.2%} | {time.time()-t0:5.1f}s | {status}")
    sys.stdout.flush()

print(f"\n{'='*60}")
print(f"  Done. Best val_acc = {best_acc:.4f}")
print(f"  Weights: {os.path.join(WEIGHTS_DIR, 'severity_classifier.pth')}")
print(f"{'='*60}")
