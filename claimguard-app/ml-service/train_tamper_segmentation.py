"""Standalone training script for Module 3 — Tamper Segmentation (U-Net + ResNet34)."""
import os, random, sys, contextlib
import torch
import segmentation_models_pytorch as smp
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms
from PIL import Image
import numpy as np
from tqdm import tqdm

# ── Config ────────────────────────────────────────────────────────────────────
SCRIPT_DIR  = os.path.dirname(os.path.abspath(__file__))
DATASET_DIR = os.path.join(SCRIPT_DIR, '..', 'datasets', 'tamper-segmentation-dataset')
WEIGHTS_DIR = os.path.join(SCRIPT_DIR, 'weights')
IMG_SIZE    = 256
BATCH_SIZE  = 8
EPOCHS      = 20
LR          = 3e-4
DEVICE      = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

os.makedirs(WEIGHTS_DIR, exist_ok=True)
print(f'Device: {DEVICE}')
if torch.cuda.is_available():
    print(f'GPU: {torch.cuda.get_device_name(0)}')
    print(f'VRAM: {torch.cuda.get_device_properties(0).total_memory / 1e9:.1f} GB')
    torch.cuda.empty_cache()


# ── Dataset ───────────────────────────────────────────────────────────────────
class CASIADataset(Dataset):
    def __init__(self, samples, img_transform=None, mask_transform=None):
        self.samples = samples
        self.img_transform  = img_transform
        self.mask_transform = mask_transform

    def __len__(self): return len(self.samples)

    def __getitem__(self, idx):
        img_path, mask_path = self.samples[idx]
        img = Image.open(img_path).convert('RGB')
        if mask_path:
            mask = Image.open(mask_path).convert('L')
        else:
            w, h = img.size
            mask = Image.new('L', (w, h), 0)
        if self.img_transform:
            img = self.img_transform(img)
        if self.mask_transform:
            mask = self.mask_transform(mask)
        else:
            mask = transforms.ToTensor()(mask)
        return img, (mask > 0.5).float()


def build_samples(dataset_dir, au_limit=3000, tp_limit=2000):
    au_dir   = os.path.join(dataset_dir, 'Au')
    tp_dir   = os.path.join(dataset_dir, 'Tp')
    mask_dir = os.path.join(dataset_dir, 'CASIA 2 Groundtruth')

    mask_lookup = {}
    for f in os.listdir(mask_dir):
        if f.endswith('_gt.png'):
            mask_lookup[f[:-7]] = os.path.join(mask_dir, f)

    samples = []
    tp_added = 0
    for f in sorted(os.listdir(tp_dir)):
        if f.lower() == 'thumbs.db': continue
        stem = os.path.splitext(f)[0]
        if stem in mask_lookup:
            samples.append((os.path.join(tp_dir, f), mask_lookup[stem]))
            tp_added += 1
            if tp_added >= tp_limit: break

    au_added = 0
    for f in sorted(os.listdir(au_dir)):
        if not f.lower().endswith(('.jpg', '.jpeg', '.png', '.bmp')): continue
        samples.append((os.path.join(au_dir, f), None))
        au_added += 1
        if au_added >= au_limit: break

    print(f'Tampered: {tp_added}  Authentic: {au_added}  Total: {len(samples)}')
    return samples


img_tf = transforms.Compose([
    transforms.Resize((IMG_SIZE, IMG_SIZE)),
    transforms.RandomHorizontalFlip(),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])
mask_tf = transforms.Compose([
    transforms.Resize((IMG_SIZE, IMG_SIZE)),
    transforms.ToTensor(),
])

all_samples = build_samples(DATASET_DIR)
random.shuffle(all_samples)
n_val = max(1, int(0.15 * len(all_samples)))
train_ds = CASIADataset(all_samples[n_val:], img_tf, mask_tf)
val_ds   = CASIADataset(all_samples[:n_val], img_tf, mask_tf)
train_loader = DataLoader(train_ds, BATCH_SIZE, shuffle=True,  num_workers=0,
                          pin_memory=torch.cuda.is_available())
val_loader   = DataLoader(val_ds,   BATCH_SIZE, shuffle=False, num_workers=0,
                          pin_memory=torch.cuda.is_available())
print(f'Train: {len(train_ds)}  Val: {len(val_ds)}')


# ── Model ─────────────────────────────────────────────────────────────────────
model = smp.Unet(
    encoder_name='resnet34',
    encoder_weights='imagenet',
    in_channels=3,
    classes=1,
    activation=None,
).to(DEVICE)
print(f'Parameters: {sum(p.numel() for p in model.parameters()):,}')

dice_loss = smp.losses.DiceLoss(mode='binary')
bce_loss  = torch.nn.BCEWithLogitsLoss()
loss_fn   = lambda pred, target: dice_loss(pred, target) + bce_loss(pred, target)
optimizer = torch.optim.AdamW(model.parameters(), lr=LR)
scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(optimizer, patience=3, factor=0.5)
scaler    = torch.amp.GradScaler('cuda') if torch.cuda.is_available() else None


def iou_score(pred, target, threshold=0.5):
    pred  = (torch.sigmoid(pred) > threshold).float()
    inter = (pred * target).sum()
    union = pred.sum() + target.sum() - inter
    return (inter + 1e-6) / (union + 1e-6)


# ── Training ──────────────────────────────────────────────────────────────────
best_iou = 0.0
for epoch in range(EPOCHS):
    model.train()
    total_loss = 0
    for imgs, masks in tqdm(train_loader, desc=f'Epoch {epoch+1}/{EPOCHS}'):
        imgs, masks = imgs.to(DEVICE), masks.to(DEVICE)
        optimizer.zero_grad()
        if scaler:
            with torch.amp.autocast('cuda'):
                preds = model(imgs)
                loss  = loss_fn(preds, masks)
            scaler.scale(loss).backward()
            scaler.step(optimizer)
            scaler.update()
        else:
            preds = model(imgs)
            loss  = loss_fn(preds, masks)
            loss.backward()
            optimizer.step()
        total_loss += loss.item()

    model.eval()
    val_iou = 0
    with torch.no_grad():
        for imgs, masks in val_loader:
            ctx = torch.amp.autocast('cuda') if scaler else contextlib.nullcontext()
            with ctx:
                preds = model(imgs.to(DEVICE))
            val_iou += iou_score(preds.cpu(), masks).item()
    val_iou /= len(val_loader)
    scheduler.step(val_iou)
    if torch.cuda.is_available(): torch.cuda.empty_cache()
    print(f'Epoch {epoch+1:2d}: loss={total_loss/len(train_loader):.4f}  IoU={val_iou:.4f}')
    if val_iou > best_iou:
        best_iou = val_iou
        torch.save(model.state_dict(), os.path.join(WEIGHTS_DIR, 'tamper_segmentation.pth'))
        print(f'  ✓ Saved (best IoU={best_iou:.4f})')

print(f'\nDone. Best IoU={best_iou:.4f}')
