"""Reproduce the bounded SANDR18 PDS survey tile; requires numpy and scipy."""
import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path
import numpy as np
from scipy.ndimage import distance_transform_edt, map_coordinates

ROOT = 'MSGR_DEM_ASU_EQ_SANDR18_'
SOURCES = {
 'DM_160_I_V06.IMG':'4cfeb21bd0e9ada8cdd6bf2f69474073f6063c9ca45c89369f7f3b6c7d35b9bb',
 'CF_160_I_V06.IMG':'a2ab101854cfa363b1a42f29bedc35616e4952629ac5fe43953e87919d95fa04',
 'O1_54_I_V06.IMG':'eb60170f3e75746b1679e0818e2769d25b730ff391d0bbdae934ef853738f6cc',
 'O2_54_I_V06.IMG':'8512ef4f2f3cc8e45772d1c0480d57d5d97b96d3ed0fcf949a721934e35cc2b5',
}
E1, E2, N1, N2 = 29, 185, 37, 209
GRID = (N2-N1, E2-E1)

def fetch(root, name, dtype, shape):
 raw=(root/(ROOT+name)).read_bytes()
 if hashlib.sha256(raw).hexdigest()!=SOURCES[name]:
  raise ValueError(f'Unexpected SANDR18 release: {name}')
 return np.frombuffer(raw,dtype).reshape(shape)

def descriptor(pixels):
 raw=pixels.tobytes()
 d=pixels.copy()
 d[:,1:,:]=pixels[:,1:,:]-pixels[:,:-1,:]
 return dict(width=pixels.shape[1],height=pixels.shape[0],delta=True,
             encoded=base64.b64encode(gzip.compress(d.tobytes(),mtime=0)).decode()), hashlib.sha256(raw).hexdigest()

def build(root):
 # PC_REAL contains elevation IN METERS: exact extremes -290.404968/2013.254883.
 # The PDS label states their equivalent extrema in kilometers.
 raw=fetch(root,'DM_160_I_V06.IMG','<f4',(267,215))[N1:N2,E1:E2]
 cf=fetch(root,'CF_160_I_V06.IMG','u1',(267,215))[N1:N2,E1:E2]
 good=np.isfinite(raw) & (raw>-350) & (raw<2100)
 if not np.all(good): raise ValueError('survey geometry must be physically covered by DEM samples')
 q=np.rint((raw + 350)*10).astype('uint16')
 dem=np.stack((q >> 8,q & 255,cf,np.full(q.shape,255)),axis=2).astype('uint8')
 # Both supporting orthomosaics at ~54 m/px. Sample corresponding map-projection
 # cell centers in the 160 m tile; only imagery is normalized, never elevation.
 h,w=GRID[0]*3,GRID[1]*3
 sy=N1+(np.arange(h)+.5)*(N2-N1)/h
 sx=E1+(np.arange(w)+.5)*(E2-E1)/w
 ortho=[]
 for name in ('O1','O2'):
  data=fetch(root,f'{name}_54_I_V06.IMG','<u2',(791,637)).astype('float32')
  ok=data>0
  iy,ix=distance_transform_edt(~ok,return_distances=False,return_indices=True)
  data=data[iy,ix]
  yy,xx=np.meshgrid(sy*791/267-.5,sx*637/215-.5,indexing='ij')
  sample=map_coordinates(data,[yy,xx],order=1)
  low,high=np.percentile(sample,[1,99])
  ortho.append(np.clip((sample-low)/(high-low),0,1))
 avg=np.rint(np.clip(.55*ortho[0]+.45*ortho[1],0,1)*255).astype('uint8')
 rgba=np.zeros((*avg.shape,4),dtype='uint8')
 rgba[...,0]=avg
 rgba[...,3]=255
 ds,dh=descriptor(dem);os,oh=descriptor(rgba)
 meta=dict(terrainSHA256=dh,faceSHA256=oh,xSpacingKm=.16,zSpacingKm=.16,heightBiasM=-350,
           quantUnitsPerM=10,dataset='SANDR18 V06',dataPoint='Sander crater',
           keptDemErraticPercent=round(np.mean(cf<10)*100,2))
 out='// Generated from NASA PDS SANDR18. Reproduce with tools/bake-mercury-sander-survey.py.\n'
 out+='export const surveyMetadata='+json.dumps(meta,separators=(',',':'))+';\n'
 out+='export const surveyTile='+json.dumps([ds,os],separators=(',',':'))+';\n'
 print(f'{GRID}: measured m={float(raw.min()):.1f} to {float(raw.max()):.1f}; ortho {h}×{w}; {len(out)} JS chars; hashes: {dh} {oh}')
 return out

if __name__=='__main__':
 ap=argparse.ArgumentParser()
 ap.add_argument('pds_downloads',type=Path)
 ap.add_argument('--output',type=Path,default=Path('src/scene/mercury-sander-tile.js'))
 ap.add_argument('--check',action='store_true')
 x=ap.parse_args(); out=build(x.pds_downloads)
 if x.check:
  if x.output.read_text()!=out: raise SystemExit('The packed tile differs')
 else: x.output.write_text(out)
