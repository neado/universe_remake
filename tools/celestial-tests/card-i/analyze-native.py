"""Recompute the instrument ROI comparisons and contact sheet from native viewport PNGs only."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from PIL import Image, ImageDraw, ImageFont, ImageStat, ImageChops


def digest(data):
    return hashlib.sha256(data).hexdigest()


directory = Path(sys.argv[1])
record = json.loads((directory / 'trial.json').read_text())
originals = {}
for frame in record['frames']:
    path = directory / frame['file']
    assert digest(path.read_bytes()) == frame['sha256']
    assert frame['build'] == record['build']
    with Image.open(path) as opened:
        assert opened.format == 'PNG' and list(opened.size) == frame['viewport']
        originals[path.stem.split('-', 1)[1]] = (frame, opened.convert('RGB'))

# All four rectangles lie on the rendered moon, away from text, buttons, the
# native title bar and animated flight HUD. (x, y) are relative to the canvas.
canvas = record['canvas']
assert canvas['width'] > 800 and canvas['height'] > 480
records = []
for effect, left, right, bounds in [
    ('drag', 'edge', 'turn', (.57, .35, .77, .59)),
    ('wheel', 'crater', 'zoom', (.60, .36, .80, .60)),
    ('phase', 'dusk', 'noon', (.56, .36, .78, .60)),
    ('elevation', 'height', 'stone', (.55, .34, .75, .61))
]:
    box = [round(canvas['x'] + x * canvas['width']) if i % 2 == 0
           else round(canvas['y'] + x * canvas['height']) for i, x in enumerate(bounds)]
    def read(name):
        frame, original = originals[name]
        patch = original.crop(box)
        means = ImageStat.Stat(patch).mean
        return patch, {
            'file': frame['file'],
            'rgbSha256': digest(patch.tobytes()),
            'meanRGB': [round(c, 4) for c in means],
            'luma709': round(sum(c * k for c, k in zip(means, (.2126, .7152, .0722))), 4)
        }
    a, before = read(left)
    b, after = read(right)
    diff = ImageChops.difference(a, b)
    total = diff.width * diff.height
    changed = sum(max(pixel) >= 8 for pixel in zip(*[c.tobytes() for c in diff.split()]))
    mae = round(sum(ImageStat.Stat(diff).mean) / 3, 4)
    assert mae >= 2 and changed / total > .05, (effect, mae, changed, total)
    if effect == 'phase':
        assert after['luma709'] - before['luma709'] > 20
    if effect == 'elevation':
        assert before['meanRGB'][1] - before['meanRGB'][0] > 15
    records.append({'effect': effect, 'viewportRectXYXY': box,
                    'before': before, 'after': after, 'meanAbsoluteRGB': mae,
                    'pixels': total, 'pixelsMaxChannelDeltaAtLeast8': changed,
                    'changedPercent': round(100 * changed / total, 3)})
    print(effect, box, mae, changed, total)

record['comparisons'] = records
record['method'] = ('Viewport PNGs, sRGB 8-bit RGB row-major order, left/top included, '
                    'right/bottom excluded; luma709 = .2126 R + .7152 G + .0722 B in code values; '
                    'changed when max(abs(deltaRGB)) >= 8. No annotation in original frames.')
(directory / 'report.json').write_text(json.dumps(record, ensure_ascii=False, indent=2) + '\n')


def font(size):
    file = subprocess.check_output(['fc-match', '-f', '%{file}', 'Noto Sans CJK SC'], text=True)
    return ImageFont.truetype(file, size, index=2)


# Contact sheet only; the viewport PNGs are not rewritten or annotated.
cols = 2
thumb = (620, 380)
margin, gap, top, height = 36, 20, 120, 442
board = Image.new('RGB', (margin*2 + 2*thumb[0] + gap,
                          top + ((len(originals)+1)//2)*height + 12), '#0B0E19')
draw = ImageDraw.Draw(board)
draw.text((margin, 15), 'ARGOS I   /   原生观测仪    ·    Carina d', font=font(30), fill='#f7efe0')
draw.text((margin, 66), 'ATLAS   /   atlas-orbit:card-i     ·     BUILD   ' + record['build'][:20]
          + '     ·     SOURCE   ' + record['sourceCommit'][:14], font=font(16), fill='#98b1d0')
caption = font(19)
for i, (frame, original) in enumerate(originals.values()):
    x = margin + (i % cols) * (thumb[0] + gap)
    y = top + (i // cols) * height
    board.paste(original.resize(thumb, Image.Resampling.LANCZOS), (x, y))
    label = f"{i+1:02d}   /   " + frame['caption']
    assert draw.textlength(label, font=caption) < thumb[0], label
    draw.text((x, y+388), label, font=caption, fill='#ead2ae')
board.save(directory / 'sheet.png')
