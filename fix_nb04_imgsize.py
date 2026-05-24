import json

nb_path = r'd:\Projects\SE\claimguard-app\ml-service\notebooks\04_damage_detection.ipynb'
with open(nb_path, encoding='utf-8') as f:
    nb = json.load(f)

for cell in nb['cells']:
    src = ''.join(cell['source'])

    # Reduce IMG_SIZE in config cell
    if 'IMG_SIZE' in src and 'BATCH_SIZE' in src:
        new_src = src.replace('IMG_SIZE     = 640', 'IMG_SIZE     = 416')
        if new_src != src:
            cell['source'] = new_src.splitlines(keepends=True)
            print('Set IMG_SIZE = 416')

    # Disable memory-heavy augmentations in train() call
    if 'model.train(' in src and 'DATA_YAML' in src:
        new_src = src.replace(
            "        mosaic=0.0,\n        close_mosaic=0,\n    )",
            "        mosaic=0.0,\n        close_mosaic=0,\n        scale=0.0,\n        degrees=0.0,\n        shear=0.0,\n        translate=0.0,\n        perspective=0.0,\n    )"
        )
        if new_src != src:
            cell['source'] = new_src.splitlines(keepends=True)
            print('Disabled scale/degrees/shear/translate/perspective augmentations')

with open(nb_path, 'w', encoding='utf-8') as f:
    json.dump(nb, f, indent=1, ensure_ascii=False)
print('Saved notebook 04.')
