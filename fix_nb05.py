import json, sys

nb_path = r'd:\Projects\SE\claimguard-app\ml-service\notebooks\05_severity_classification.ipynb'
with open(nb_path, encoding='utf-8') as f:
    nb = json.load(f)

for cell in nb['cells']:
    src = ''.join(cell['source'])

    # Cell 2 — add env var + Agg backend
    if 'import os, sys, torch' in src and 'PYTORCH_CUDA_ALLOC_CONF' not in src:
        new_src = src.replace(
            'import os, sys, torch',
            'import os, sys, torch\nos.environ["PYTORCH_CUDA_ALLOC_CONF"] = "expandable_segments:True"'
        ).replace(
            'import matplotlib.pyplot as plt',
            'import matplotlib\nmatplotlib.use("Agg")\nimport matplotlib.pyplot as plt'
        )
        cell['source'] = new_src.splitlines(keepends=True)
        print('Patched Cell 2: env var + Agg backend')

    # Cell 3 — absolute paths
    if 'DATASET_DIR' in src and 'CarDD' in src:
        new_src = src.replace(
            "WEIGHTS_DIR = '../weights'",
            "WEIGHTS_DIR = r'd:/Projects/SE/claimguard-app/ml-service/weights'"
        ).replace(
            "DATASET_DIR = '../../datasets/Car Damage Severity Detection-CarDD.v3i.coco'",
            "DATASET_DIR = r'd:/Projects/SE/claimguard-app/datasets/Car Damage Severity Detection-CarDD.v3i.coco'"
        ).replace(
            'BATCH_SIZE  = 16',
            'BATCH_SIZE  = 8'
        )
        cell['source'] = new_src.splitlines(keepends=True)
        print('Patched Cell 3: absolute paths, batch=8')

    # Cell 4 — fix img_dirs to also check root dataset dir
    if 'img_dirs' in src and 'CarDDDataset' in src:
        new_src = src.replace(
            "    img_dirs = [\n        os.path.join(DATASET_DIR, 'train'),\n        os.path.join(DATASET_DIR, 'test'),\n    ]",
            "    img_dirs = [\n        os.path.join(DATASET_DIR, 'train'),\n        os.path.join(DATASET_DIR, 'test'),\n        os.path.join(DATASET_DIR, 'valid'),\n        DATASET_DIR,\n    ]"
        )
        cell['source'] = new_src.splitlines(keepends=True)
        print('Patched Cell 4: added valid/ and root dir to img_dirs')

    # Cell 6 — remove backbone unfreeze at epoch 5 (causes CUDA OOM)
    if 'epoch == 5' in src and 'Backbone unfrozen' in src:
        lines = src.splitlines(keepends=True)
        new_lines = []
        skip = False
        for line in lines:
            if 'if epoch == 5:' in line:
                skip = True
                continue
            if skip:
                # skip all indented lines under the if block
                if line.startswith('            ') or line.strip() == '':
                    if 'Backbone unfrozen' in line or 'p.requires_grad' in line or \
                       'optimizer' in line or 'scheduler' in line or 'empty_cache' in line or \
                       '_train_loader' in line or '_val_loader' in line or 'print' in line and 'Backbone' in line:
                        continue
                skip = False
            new_lines.append(line)
        # Also keep _train_loader and _val_loader pointing to the originals outside loop
        new_src = ''.join(new_lines)
        cell['source'] = new_src.splitlines(keepends=True)
        print('Patched Cell 6: removed backbone unfreeze at epoch 5')

with open(nb_path, 'w', encoding='utf-8') as f:
    json.dump(nb, f, indent=1, ensure_ascii=False)
print('Saved notebook 05.')
