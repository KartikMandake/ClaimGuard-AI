import json

nb_path = r'd:\Projects\SE\claimguard-app\ml-service\notebooks\04_damage_detection.ipynb'
with open(nb_path, encoding='utf-8') as f:
    nb = json.load(f)

for cell in nb['cells']:
    src = ''.join(cell['source'])
    if 'model.train(' in src and 'DATA_YAML' in src:
        new_src = src.replace(
            "        cache=False,\n        workers=0,\n    )",
            "        cache=False,\n        workers=0,\n        mosaic=0.0,\n        close_mosaic=0,\n    )"
        )
        cell['source'] = new_src.splitlines(keepends=True)
        print('Added mosaic=0.0 to train() call')
        print('New train() args snippet:')
        for line in new_src.splitlines():
            if 'mosaic' in line or 'workers' in line or 'cache' in line:
                print(' ', line)
        break

with open(nb_path, 'w', encoding='utf-8') as f:
    json.dump(nb, f, indent=1, ensure_ascii=False)
print('Saved notebook 04.')
