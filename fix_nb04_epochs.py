import json

nb_path = r'd:\Projects\SE\claimguard-app\ml-service\notebooks\04_damage_detection.ipynb'
with open(nb_path, encoding='utf-8') as f:
    nb = json.load(f)

for cell in nb['cells']:
    src = ''.join(cell['source'])
    # Fix EPOCHS in config cell
    if 'EPOCHS' in src and 'BATCH_SIZE' in src and 'IMG_SIZE' in src:
        new_src = src.replace('EPOCHS       = 50', 'EPOCHS       = 15')
        if new_src != src:
            cell['source'] = new_src.splitlines(keepends=True)
            print('Set EPOCHS = 15')

with open(nb_path, 'w', encoding='utf-8') as f:
    json.dump(nb, f, indent=1, ensure_ascii=False)
print('Saved.')
