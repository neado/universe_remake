from pathlib import Path
from PIL import Image
from hashlib import sha256
import json
base=Path(__file__).resolve().parent.parent
folder=base/'technical-replay'
orig=base
obj=lambda path:json.loads(path.read_text())
m=obj(folder/'native-proof.json')
old=obj(orig/'native-proof.json')
r=obj(folder/'report.json')
h=lambda b:sha256(b).hexdigest()
assert r['sourceCommit']==m['sourceCommit']==old['sourceCommit']=='c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b'
assert r['build']==m['build']==old['build']=='553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d'
for p,a in m['products'].items():
 assert h((folder/p).read_bytes())==h((orig/p).read_bytes())==a['sha256']==old['products'][p]['sha256']
assert r['completed'] and r['closed'] and not r.get('failure') and not r['errors'] and not r['warnings']
assert all(i['trusted'] for i in r['inputs'])
assert {i.get('code') for i in r['inputs']}>={'Escape','KeyX','KeyG','Digit4'}
assert len([i for i in r['inputs'] if i['type']=='click' and i.get('cls')=='cross'])==2
assert r['reset']['initial']==r['reset']['again']==r['reverseTest']['first']==r['reverseTest']['recovered']
entries={s['tag']:s for s in r['samples']}
assert entries['escape']['focusLaunch']==entries['button-close']['focusLaunch']=='sirius-3'
assert entries['return-map']['view']=='solar' and entries['return-map']['parent']=='sirius-3'
assert entries['neighbor-instrument']['launches']==['sirius-2'] and entries['neighbor-instrument']['dialog']=='sirius-2'
for itm in [*m['frames'],*[s['capture'] for s in r['samples'] if s.get('capture')]]:
 p=folder/itm['file']
 assert h(p.read_bytes())==itm['sha256']
 im=Image.open(p);im.load();assert im.size==(1536,864) and im.format=='PNG'
r1=(1160,270,140,307)
r2=(1020,225,320,418)
def im(p,geom):
 x,y,w,h=geom
 return Image.open(p).convert('RGB').crop((x,y,x+w,y+h)).tobytes()
def diff(p,q,geom):
 a,b=im(p,geom),im(q,geom)
 assert len(a)==len(b)==geom[2]*geom[3]*3
 mae=sum(abs(x-y) for x,y in zip(a,b))/len(a)
 l=[sum(sum(v[ch::3])*w for ch,w in enumerate((.2126,.7152,.0722)))/(len(v)//3) for v in (a,b)]
 changed=sum(max(abs(x-y) for x,y in zip(a[i:i+3],b[i:i+3]))>=8 for i in range(0,len(a),3))
 return dict(roi_xywh=geom,mae_8bit=mae,changed_rgb_at_least8=changed,mean_Y709=l,delta_Y709=l[1]-l[0],before_rgb_sha=h(a),after_rgb_sha=h(b),before_file_sha=h(p.read_bytes()),after_file_sha=h(q.read_bytes()))
a,b=[folder/f['file'] for f in m['frames'][:2]]
c=folder/'checks/north-reverse.png'
prevA,prevB=[orig/old['frames'][i]['file'] for i in (0,2)]
out=dict(source=m['sourceCommit'],build=m['build'],viewport=[1536,864],type='Cloud independent technical re-run; not remote coordinator signoff',route='atlas-orbit:sirius-3',channel='instrument-renderer',n_frames=len(m['frames']),n_inputs=len(r['inputs']),all_trusted=True,errors=r['errors'],warnings=r['warnings'],tests={})
for geom,label in [(r1,'ring_side'),(r2,'original_field')]:
 for p,q,k in [(a,b,'17_to_neg17'),(b,c,'neg17_to_17'),(a,c,'north_recovery'),(prevA,a,'original_north_to_replay'),(prevB,b,'original_south_to_replay'),(a,folder/'checks/reset.png','g_reopen_reset')]:
  rec=diff(p,q,geom);out['tests'][label+'_'+k]=rec
  if k in ('17_to_neg17','neg17_to_17'):assert rec['mae_8bit']>30
  else:assert rec['mae_8bit']==0
print(json.dumps(out,ensure_ascii=False,indent=2))
