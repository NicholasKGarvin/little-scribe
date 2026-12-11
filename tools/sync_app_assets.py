"""Copy the web app's pictures and Heart's recordings into the iPad app and write app/src/media.js
(React Native needs a literal require() for every bundled file)."""
import os, shutil, json
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(R, 'app', 'assets')
def copy(src, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copyfile(src, dst)
img = {}
for sub in ['', 'themes', 'words']:
    d = os.path.join(R, 'assets', sub)
    for f in sorted(os.listdir(d)):
        if f.endswith('.png') or f.endswith('.jpg'):
            key = (sub + '/' if sub else '') + f.rsplit('.', 1)[0]
            copy(os.path.join(d, f), os.path.join(A, 'img', sub, f)); img[key] = f'../assets/img/{sub + "/" if sub else ""}{f}'
copy(os.path.join(R, 'icon-180.png'), os.path.join(A, 'img', 'icon.png')); img['icon'] = '../assets/img/icon.png'
voice = {}
for f in sorted(os.listdir(os.path.join(R, 'voice'))):
    if f.endswith('.m4a'):
        copy(os.path.join(R, 'voice', f), os.path.join(A, 'voice', f)); voice[f[:-4]] = f'../assets/voice/{f}'
sfx = {f[:-4]: f'../assets/sfx/{f}' for f in sorted(os.listdir(os.path.join(A, 'sfx'))) if f.endswith('.m4a')}
def block(name, d): return f'export const {name} = {{\n' + ''.join(f'  {json.dumps(k)}: require({json.dumps(v)}),\n' for k, v in d.items()) + '};\n'
open(os.path.join(R, 'app', 'src', 'media.js'), 'w').write('// Written by tools/sync_app_assets.py. Do not edit.\n' + block('IMAGES', img) + block('VOICE', voice) + block('SFX', sfx))
print(len(img), 'images', len(voice), 'clips', len(sfx), 'sfx')
