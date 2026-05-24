import json, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')

nb_path = r'd:\Projects\SE\claimguard-app\ml-service\notebooks\03_tamper_segmentation.ipynb'
with open(nb_path, encoding='utf-8') as f:
    nb = json.load(f)

# Fix DATASET_DIR and WEIGHTS_DIR to absolute paths in config cell
for cell in nb['cells']:
    src = ''.join(cell['source'])
    if 'DATASET_DIR' in src and 'tamper-segmentation' in src:
        new_src = src.replace(
            "DATASET_DIR = '../../datasets/tamper-segmentation-dataset'",
            "DATASET_DIR = r'd:/Projects/SE/claimguard-app/datasets/tamper-segmentation-dataset'"
        ).replace(
            "WEIGHTS_DIR = '../weights'",
            "WEIGHTS_DIR = r'd:/Projects/SE/claimguard-app/ml-service/weights'"
        )
        cell['source'] = new_src.splitlines(keepends=True)
        print('Fixed DATASET_DIR + WEIGHTS_DIR to absolute paths')
        break

# Add verification cell at end
verify_src = '''\
# Verification — confirm weights were saved successfully
import os, torch

weights_path = r'd:/Projects/SE/claimguard-app/ml-service/weights/tamper_segmentation.pth'
if os.path.exists(weights_path):
    size_mb = os.path.getsize(weights_path) / 1e6
    state = torch.load(weights_path, map_location='cpu')
    n_params = sum(v.numel() for v in state.values())
    print(f'[OK] tamper_segmentation.pth saved ({size_mb:.1f} MB)')
    print(f'     Parameter tensors: {len(state)}')
    print(f'     Total parameters : {n_params:,}')
    print('     Training completed successfully!')
else:
    print('[WARN] Weights file not found — re-run training cell')
'''

verify_cell = {
    'cell_type': 'code',
    'id': 'verify-nb03',
    'metadata': {},
    'source': verify_src.splitlines(keepends=True),
    'outputs': [],
    'execution_count': None,
}
nb['cells'].append(verify_cell)
print('Added verification cell')

with open(nb_path, 'w', encoding='utf-8') as f:
    json.dump(nb, f, indent=1, ensure_ascii=False)
print('Saved notebook 03.')
