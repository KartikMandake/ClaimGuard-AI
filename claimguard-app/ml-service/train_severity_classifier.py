"""Standalone training script for Module 5 — Severity Classification (ResNet50)."""
import os, sys
import torch, torch.nn as nn
import torchvision.models as models
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms
import pandas as pd
from PIL import Image
import numpy as np
from tqdm import tqdm
from sklearn.metrics import classification_report

# ── Config ────────────────────────────────────────────────────────────────────
SCRIPT_DIR  = os.path.dirname(os.path.abspath(__file__))
DATASET_DIR = os.path.join(SCRIPT_DIR, '..', 'datasets',
                           'Car Damage Severity Detection-CarDD.v3i.coco')
CSV_PATH    = os.path.join(DATASET_DIR, 'car_df.csv')
WEIGHTS_DIR = os.path.join(SCRIPT_DIR, 'weights')
IMG_SIZE    = 224
BATCH_SIZE  = 16
EPOCHS      = 20
LR          = 1e-4
CLASSES     = ['Minor', 'Moderate', 'Severe']
# light→0, medium→1, significant→1, severe→2
CSV_TO_3    = {0: 0, 1: 1, 2: 1, 3: 2}
DEVICE      = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

os.makedirs(WEIGHTS_DIR, exist_ok=True)
print(f'Device: {DEVICE}')
if torch.cuda.is_available():
    print(f'GPU: {torch.cuda.get_device_name(0)}')
    print(f'VRAM: {torch.cuda.get_device_properties(0).total_memory / 1e9:.1f} GB')
    torch.cuda.empty_cache()


# ── Dataset ───────────────────────────────────────────────────────────────────
class CarDDDataset(Dataset):
    def __init__(self, records, img_dirs, transform=None):
        self.items = []
        for name, enc in records:
            for d in img_dirs:
                p = os.path.join(d, name)
                if os.path.exists(p):
                    self.items.append((p, CSV_TO_3[enc]))
                    break
        self.transform = transform
        print(f'  Found {len(self.items)}/{len(records)} images on disk')

    def __len__(self): return len(self.items)

    def __getitem__(self, idx):
        path, label = self.items[idx]
        img = Image.open(path).convert('RGB')
        if self.transform: img = self.transform(img)
        return img, label


if not os.path.exists(CSV_PATH):
    sys.exit(f'ERROR: CSV not found at {CSV_PATH}')

df = pd.read_csv(CSV_PATH)
print(f'CSV: {len(df)} rows')
print(df['class'].value_counts().to_string())

img_dirs = [os.path.join(DATASET_DIR, 'train'), os.path.join(DATASET_DIR, 'test')]
records  = list(zip(df['image_name'], df['class_encoded']))
split_at = int(0.8 * len(records))

train_tf = transforms.Compose([
    transforms.Resize((IMG_SIZE, IMG_SIZE)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomRotation(15),
    transforms.ColorJitter(0.3, 0.3, 0.3, 0.1),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])
val_tf = transforms.Compose([
    transforms.Resize((IMG_SIZE, IMG_SIZE)),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])

print('Building train set...')
train_ds = CarDDDataset(records[:split_at], img_dirs, train_tf)
print('Building val set...')
val_ds   = CarDDDataset(records[split_at:], img_dirs, val_tf)
train_loader = DataLoader(train_ds, BATCH_SIZE, shuffle=True,  num_workers=0,
                          pin_memory=torch.cuda.is_available())
val_loader   = DataLoader(val_ds,   BATCH_SIZE, shuffle=False, num_workers=0,
                          pin_memory=torch.cuda.is_available())
print(f'Train: {len(train_ds)}  Val: {len(val_ds)}')


# ── Model ─────────────────────────────────────────────────────────────────────
model = models.resnet50(weights=models.ResNet50_Weights.IMAGENET1K_V2)
model.fc = nn.Linear(model.fc.in_features, 3)
model = model.to(DEVICE)

for p in model.parameters(): p.requires_grad = False
for p in model.fc.parameters(): p.requires_grad = True

criterion = nn.CrossEntropyLoss()
optimizer = torch.optim.AdamW(model.fc.parameters(), lr=LR)
scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS)
scaler    = torch.amp.GradScaler('cuda') if torch.cuda.is_available() else None

print(f'Params: {sum(p.numel() for p in model.parameters()):,}  '
      f'Trainable: {sum(p.numel() for p in model.parameters() if p.requires_grad):,}')


# ── Training ──────────────────────────────────────────────────────────────────
best_acc = 0.0
for epoch in range(EPOCHS):
    if epoch == 5:
        for p in model.parameters(): p.requires_grad = True
        optimizer = torch.optim.AdamW(model.parameters(), lr=LR / 10, weight_decay=1e-4)
        scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS - 5)
        if torch.cuda.is_available(): torch.cuda.empty_cache()

    model.train()
    total_loss = 0
    for imgs, labels in tqdm(train_loader, desc=f'Epoch {epoch+1}/{EPOCHS}'):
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
    if torch.cuda.is_available(): torch.cuda.empty_cache()
    print(f'Epoch {epoch+1:2d}: loss={total_loss/len(train_loader):.4f}  acc={acc:.4f}')

    if acc > best_acc:
        best_acc = acc
        torch.save(model.state_dict(), os.path.join(WEIGHTS_DIR, 'severity_classifier.pth'))
        print(f'  ✓ Saved (best acc={best_acc:.4f})')

print(f'\nDone. Best acc={best_acc:.4f}')
print(f'Weights: {os.path.join(WEIGHTS_DIR, "severity_classifier.pth")}')
