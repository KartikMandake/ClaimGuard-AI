"""Standalone training script for Module 1 — Fake Image Detection (EfficientNet-B4)."""
import os, random, sys
os.environ['PYTORCH_CUDA_ALLOC_CONF'] = 'expandable_segments:True'
import torch, timm
import torch.nn as nn
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms
from PIL import Image, ImageFilter
import numpy as np
from tqdm import tqdm
from sklearn.metrics import classification_report

# ── Config ────────────────────────────────────────────────────────────────────
SCRIPT_DIR  = os.path.dirname(os.path.abspath(__file__))
DATASET_DIR = os.path.join(SCRIPT_DIR, '..', 'datasets', 'fake-image-dataset')
CACHE_DIR   = os.path.join(DATASET_DIR, '_cache_jpg')   # pre-converted JPEGs live here
WEIGHTS_DIR = os.path.join(SCRIPT_DIR, 'weights')
IMG_SIZE    = 380
BATCH_SIZE  = 16
EPOCHS      = 15
LR          = 1e-4
THRESHOLD   = 0.7
DEVICE      = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

os.makedirs(WEIGHTS_DIR, exist_ok=True)
os.makedirs(CACHE_DIR, exist_ok=True)
print(f'Device: {DEVICE}')
if torch.cuda.is_available():
    print(f'GPU: {torch.cuda.get_device_name(0)}')
    print(f'VRAM: {torch.cuda.get_device_properties(0).total_memory / 1e9:.1f} GB')
    torch.cuda.empty_cache()


# ── Step 1: Pre-convert TIFFs → resized JPEGs ────────────────────────────────
def preconvert_tiffs(dataset_dir, cache_dir, size=IMG_SIZE):
    """Convert large TIFFs to small JPEGs once; subsequent runs skip this."""
    for split in ('train_tiff', 'val_tiff', 'test_tiff'):
        src = os.path.join(dataset_dir, split)
        dst = os.path.join(cache_dir, split)
        if not os.path.isdir(src):
            continue
        os.makedirs(dst, exist_ok=True)
        files = [f for f in os.listdir(src) if f.lower().endswith(('.tif', '.tiff'))]
        existing = set(os.listdir(dst))
        to_convert = [f for f in files if os.path.splitext(f)[0] + '.jpg' not in existing]
        if not to_convert:
            print(f'{split}: {len(files)} already cached')
            continue
        print(f'Converting {len(to_convert)} TIFFs in {split}...')
        for fname in tqdm(to_convert, desc=split):
            img = Image.open(os.path.join(src, fname)).convert('RGB')
            img = img.resize((size, size), Image.LANCZOS)
            out = os.path.join(dst, os.path.splitext(fname)[0] + '.jpg')
            img.save(out, 'JPEG', quality=92)

preconvert_tiffs(DATASET_DIR, CACHE_DIR)


# ── Step 2: Dataset ───────────────────────────────────────────────────────────
class FakeImageDataset(Dataset):
    def __init__(self, real_paths, transform=None, synthetic_ratio=1.0):
        n_fake = int(len(real_paths) * synthetic_ratio)
        fake_paths = random.choices(real_paths, k=n_fake)
        self.samples = [(p, 0) for p in real_paths] + [(p, 1) for p in fake_paths]
        random.shuffle(self.samples)
        self.transform = transform

    def _make_synthetic_fake(self, img):
        arr = np.array(img).astype(np.float32)
        w = arr.shape[1]
        noise = np.sin(np.linspace(0, 10 * np.pi, w)) * 10
        arr[:, :, 0] = np.clip(arr[:, :, 0] + noise, 0, 255)
        arr[:, :, 2] = np.clip(arr[:, :, 2] - noise * 0.5, 0, 255)
        img = Image.fromarray(arr.astype(np.uint8))
        return img.filter(ImageFilter.GaussianBlur(radius=0.8))

    def __len__(self): return len(self.samples)

    def __getitem__(self, idx):
        path, label = self.samples[idx]
        img = Image.open(path).convert('RGB')
        if label == 1:
            img = self._make_synthetic_fake(img)
        if self.transform:
            img = self.transform(img)
        return img, label


def get_paths(folder):
    if not os.path.isdir(folder): return []
    return [os.path.join(folder, f) for f in os.listdir(folder)
            if f.lower().endswith(('.jpg', '.jpeg', '.png'))]


train_tf = transforms.Compose([
    transforms.RandomHorizontalFlip(),
    transforms.ColorJitter(0.2, 0.2, 0.2),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])
val_tf = transforms.Compose([
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])

train_paths = get_paths(os.path.join(CACHE_DIR, 'train_tiff'))
val_paths   = get_paths(os.path.join(CACHE_DIR, 'val_tiff'))
if not train_paths:
    sys.exit('ERROR: No cached training images found.')

train_ds = FakeImageDataset(train_paths, train_tf, synthetic_ratio=1.0)
val_ds   = FakeImageDataset(val_paths,   val_tf,   synthetic_ratio=1.0)
train_loader = DataLoader(train_ds, BATCH_SIZE, shuffle=True,  num_workers=0,
                          pin_memory=torch.cuda.is_available())
val_loader   = DataLoader(val_ds,   BATCH_SIZE, shuffle=False, num_workers=0,
                          pin_memory=torch.cuda.is_available())
print(f'Train: {len(train_ds)}  Val: {len(val_ds)}')


# ── Step 3: Model ─────────────────────────────────────────────────────────────
model = timm.create_model('efficientnet_b4', pretrained=True, num_classes=2).to(DEVICE)
for name, p in model.named_parameters():
    p.requires_grad = 'classifier' in name
print(f'Params: {sum(p.numel() for p in model.parameters()):,}  '
      f'Trainable: {sum(p.numel() for p in model.parameters() if p.requires_grad):,}')


# ── Step 4: Training ──────────────────────────────────────────────────────────
criterion = nn.CrossEntropyLoss()
optimizer = torch.optim.AdamW(filter(lambda p: p.requires_grad, model.parameters()), lr=LR)
scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS)
scaler    = torch.amp.GradScaler('cuda') if torch.cuda.is_available() else None

best_acc = 0.0
for epoch in range(EPOCHS):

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
            imgs, labels = imgs.to(DEVICE), labels.to(DEVICE)
            preds = model(imgs).argmax(1)
            correct += (preds == labels).sum().item()
            total   += labels.size(0)

    acc = correct / total
    scheduler.step()
    if torch.cuda.is_available(): torch.cuda.empty_cache()
    print(f'Epoch {epoch+1:2d}: loss={total_loss/len(train_loader):.4f}  val_acc={acc:.4f}')

    if acc > best_acc:
        best_acc = acc
        torch.save(model.state_dict(), os.path.join(WEIGHTS_DIR, 'fake_image_detector.pth'))
        print(f'  [SAVED] best acc={best_acc:.4f}')

print(f'\nDone. Best val_acc={best_acc:.4f}')
print(f'Weights: {os.path.join(WEIGHTS_DIR, "fake_image_detector.pth")}')
