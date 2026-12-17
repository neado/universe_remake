from pathlib import Path
from PIL import Image
from hashlib import sha256
import json
base=Path(__file__).resolve().parent.parent
folder=base/'technical-replay'
orig=base
obj=lambda path:json.loads(path.read_text())
m=obj(folder/'native-proof.json')
prev=obj(orig/'native-proof.json')
r=obj(folder/'report.json')
h=lambda b:sha256(b).hexdigest()
assert m['sourceCommit']==prev['sourceCommit']=='c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b'
assert m['build']==prev['build']=='553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d'
for p,a in m['products'].items():assert h((folder/p).read_bytes())==h((orig/p).read_bytes())==a['sha256']==prev['products'][p]['sha256']
assert r['completed'] and r['closed'] and not r.get('failure') and not r['errors']
assert all(i['trusted'] for i in r['inputs'])
assert {i.get('code') for i in r['inputs']}>={'Escape','KeyX','KeyG','Digit4','Home','End'}
assert r['reset']['initial']==r['reset']['again']==r['unrelatedControls']['resetButton']
assert r['unrelatedControls']['min']==r['unrelatedControls']['minAgain']
entries={s['tag']:s for s in r['samples']}
assert entries['escape']['focusLaunch']==entries['button-close']['focusLaunch']=='sirius-2'
assert entries['return-map']['view']=='solar' and entries['return-map']['parent']=='sirius-2'
assert entries['neighbor-instrument']['launches']==['sirius-3'] and entries['neighbor-instrument']['dialog']=='sirius-3'
for itm in [*m['frames'],*[s['capture'] for s in r['samples'] if s.get('capture')]]:
 p=folder/itm['file']
 assert h(p.read_bytes())==itm['sha256']
 im=Image.open(p);im.load();assert im.size==(1536,864) and im.format=='PNG'
rect=(760,280,1080,568)
image=lambda p: Image.open(p).convert('RGB').crop(rect).tobytes()
a,b,c,d=[image(folder/f['file']) for f in m['frames'][:4]]
oldA,oldB,oldD=[image(orig/prev['frames'][i]['file']) for i in [0,1,7]]
def diff(a,b):
 assert len(a)==len(b)==320*288*3
 mae=sum(abs(x-y) for x,y in zip(a,b))/len(a)
 l=[sum(sum(v[ch::3])*w for ch,w in enumerate((.2126,.7152,.0722)))/(len(v)//3) for v in (a,b)]
 changed=sum(max(abs(x-y) for x,y in zip(a[i:i+3],b[i:i+3]))>=8 for i in range(0,len(a),3))
 return dict(mae_8bit=mae,changed_rgb_at_least8=changed,mean_Y709=l,delta_Y709=l[1]-l[0],before_rgb_sha=h(a),after_rgb_sha=h(b))
out=dict(source=m['sourceCommit'],build=m['build'],viewport=[1536,864],roi_xywh=[760,280,320,288],type='Cloud independent technical re-run; not remote coordinator signoff',route='atlas-orbit:sirius-2',channel='instrument-renderer',n_frames=len(m['frames']),n_inputs=len(r['inputs']),all_trusted=True,errors=r['errors'],warnings=r['warnings'],tests={'71_to_0':diff(a,b),'0_to_180':diff(b,c),'71_to_relief':diff(a,d),'home_recover':diff(b,image(folder/'checks/home-recovery.png')),'button_recover':diff(a,image(folder/'checks/button-recovery.png')),'reopen_recover':diff(a,image(folder/'checks/reset.png')),'old_71_to_new_71':diff(oldA,a),'old_home_to_new_home':diff(oldB,b),'old_relief_to_new_relief':diff(oldD,d)})
print(json.dumps(out,ensure_ascii=False,indent=2))
