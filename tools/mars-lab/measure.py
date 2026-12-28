"""Measure synchronized panels and control experiments in test.cjs screenshots."""
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image

folder = Path(sys.argv[1])
report = json.loads((folder/'result.json').read_text(encoding='utf-8'))
assert report['success'] and not report['errors'] and not report['external']

def read(name):
    image = np.asarray(Image.open(folder/(name+'.png')).convert('RGB'),dtype=np.float32)
    assert image.shape == (940,1500,3)
    return image

y,x=np.ogrid[:940,:500]
disc=(x-250)**2+(y-475)**2 < 220**2
results = {}
for name in ['01-all','13-grazing','14-front']:
    a,b,c = [panel[disc] for panel in np.split(read(name),3,axis=1)]
    assert all(panel.std()>12 for panel in [a,b,c])
    results[name]={key:round(float(np.abs(surface-c).mean()),3) for key,surface in [('A-C',a),('B-C',b)]}
    assert results[name]['B-C'] < results[name]['A-C']

def compare(first,second):
    diff = np.abs(read(first)[219:790,68:1430]-read(second)[219:790,68:1430])
    return dict(mean=round(float(diff.mean()),4),max=int(diff.max()),changed=int((diff.max(axis=2)>2).sum()))

results['impact']=compare('07-superposed','08-neutral')
pure=np.split(read('01-pure'),3,axis=1)
results['pure_vs_C']=round(float(np.abs(pure[1][disc]-pure[2][disc]).mean()),3)
results['bright_vs_dark']=compare('06-bright','06-synthetic')
results['zero_vs_reference']=compare('08-neutral','09-reference')
results['reset']=compare('01-all','12-reset')
if len(sys.argv)>2:
    directory=Path(sys.argv[2])
    single=json.loads((directory/'result.json').read_text(encoding='utf-8'))
    assert single['success'] and not single['errors'] and not single['external']
    assert single['startup']['pureOnly']
    # Exclude labels, menus, coordinates and the surrounding background.
    def interior(path):
        data=np.asarray(Image.open(path).convert('RGB'),dtype=np.int16)
        assert data.shape==(940,1500,3)
        y,x=np.ogrid[:940,:1500]
        return data[(x-750)**2+(y-475)**2<300**2]
    solo=interior(directory/'globe.png')
    assert solo.std()>12
    for label,other in [('solo_vs_lab',folder/'b-only.png'),('solo_reset',directory/'reset.png')]:
        delta=np.abs(solo-interior(other))
        results[label]=dict(mean=float(delta.mean()),max=int(delta.max()),pixels=len(solo))
        assert results[label]['max']<=1,results[label]
results['flat_header_shots']=[]
for name in report['shots']:
    im = np.asarray(Image.open(folder/(name+'.png')))
    if (im[:70,:,:3]==0).all(axis=-1).mean()>.2:
        results['flat_header_shots'].append(name)
print(json.dumps(results))
assert results['impact']['changed']>5000
assert results['pure_vs_C']>results['01-all']['B-C']
assert results['bright_vs_dark']['changed']>1000
assert results['zero_vs_reference']['max']<=1
assert results['reset']['max']<=1
assert not results['flat_header_shots']
