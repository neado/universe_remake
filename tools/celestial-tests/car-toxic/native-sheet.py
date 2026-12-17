"""Measure and summarize full viewport captures; never annotate an original."""
from hashlib import sha256
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageChops, ImageStat
import json
import subprocess
import sys

root = Path(sys.argv[1])
metadata = json.load(sys.stdin)
frames = metadata['frames']
rect = metadata['roi']
bounds = (rect['x'], rect['y'], rect['x'] + rect['width'], rect['y'] + rect['height'])


def sample(file, region):
    with Image.open(file) as raw:
        assert raw.format == 'PNG'
        assert raw.width >= region[2] and raw.height >= region[3]
        return raw.convert('RGB').crop(region)


def compare(left, right):
    assert left.size == right.size
    diff = ImageChops.difference(left, right)
    changed = sum(any(pixel) for pixel in diff.getdata())
    return dict(before=sha256(left.tobytes()).hexdigest(), after=sha256(right.tobytes()).hexdigest(),
                pixels=diff.width*diff.height, changed=changed, meanAbsRGB=sum(ImageStat.Stat(diff).mean)/3)


comparison = compare(*(sample(root / (name + '.png'), bounds) for name in ['04-start', '05-end']))
assert comparison['changed'] > comparison['pixels'] * .25
assert comparison['meanAbsRGB'] > 1.0

# Diagnostic only: reproducing the old independent preview after a real player
# action. The old images are never inputs to the game, sheet or native manifest.
prior = Path('docs/celestial/car-toxic/evidence')
old_bounds = (bounds[0], bounds[1]-30, bounds[2], bounds[3]-30)
archive = {}
for frame in frames:
    if 'legacy' in frame and (prior / frame['legacy']).is_file():
        archive[frame['file']] = compare(sample(prior / frame['legacy'],old_bounds),
                                          sample(root / frame['file'],bounds))
fontpath = subprocess.check_output(['fc-match', 'Noto Sans CJK SC:lang=zh-cn', '-f', '%{file}'],text=True)
title = ImageFont.truetype(fontpath, 32)
body = ImageFont.truetype(fontpath, 20)
sheet = Image.new('RGB',(2040,96+476*((len(frames)+2)//3)), '#06111c')
draw = ImageDraw.Draw(sheet)
draw.text((20,16),'船底座   /   琥珀毒雾外行星     ·     云迹测风      ATLAS  EXPLORE',fill='#ffdda4',font=title)
draw.text((20,60),'原生观测仪 · 试接线构建 · 模型推演，非主景升级     /     Deep approach     /     '+metadata['build'][:16],fill='#a8c7d8',font=body)
for i,frame in enumerate(frames):
    x,y = 20+(i%3)*674, 98+(i//3)*476
    with Image.open(root/frame['file']) as view:
        assert view.size == tuple(frame['viewport'])
        view.thumbnail((654,420), Image.Resampling.LANCZOS)
        sheet.paste(view,(x,y))
    label = '%02d   %s' % (i+1,frame['caption'])
    assert draw.textlength(label,font=body)<654
    draw.text((x,y+423),label,font=body,fill='#d5e9f5')
sheet.save(root/'contact.png')
print(json.dumps(dict(comparison=comparison,oldPreviewDiagnostics=archive)))
