"""Prepare a compact four-channel texture only from NASA PDS source assets."""
import argparse
import base64
import gzip
import hashlib
import io
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

DEM_SHA = "1845938a0fa54cef96ba6638a507ec24ce17f046bcc152fc4682341c918ba313"
BDR_SHA = "67035c4fb6f6a33748580dd35ba3f97e88d7a57f1b1a45a116974a5a6ac18aa8"

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("dem", type=Path)
parser.add_argument("mosaic", type=Path)
parser.add_argument("module", type=Path)
args = parser.parse_args()
for f,sha in ((args.dem, DEM_SHA), (args.mosaic, BDR_SHA)):
    assert hashlib.sha256(f.read_bytes()).hexdigest() == sha, f"Input hash mismatch: {f.name}"
# Verify source dimensions first, allow the pinned high resolution PDS map,
# and decode its JPEG2000 wavelet pyramid at the nearest native level.
Image.MAX_IMAGE_PIXELS = 270000000
width, height = 1024, 512
im = Image.open(args.dem)
assert (im.size,im.mode) == ((23040,11520),"I;16")
im.reduce = 2
elev = np.asarray(im,dtype="float32")
# OpenJPEG shifts signed samples into unsigned storage. PDS label and physical
# extrema give one-half meter per count and mean radius 2439.4 km.
elev = (elev - 32768.0) * .5
assert -5400 < elev.min() < -4900 and 4300 < elev.max() < 4550
# JP2 longitudes are 0..360 E, sample centres - take common -180..180 grid.
dem360=elev
elev = np.roll(elev, elev.shape[1]//2, axis=1)
elev = np.asarray(Image.fromarray(elev).resize((width,height),Image.Resampling.BOX),dtype="float32").copy()
mosaic_up = Image.open(args.mosaic)
im = mosaic_up
assert (im.size,im.mode) == ((11520,5760),"L")
ref = np.asarray(im.resize((width,height),Image.Resampling.LANCZOS),dtype="float32").copy()
# Official MD3 JPEG has a small number of no-data land pixels; do not brighten
# actual dark terrain, only fill near-zero missing values and retain all others.
void = ref <= 2
if np.any(void):
    _,valid = distance_transform_edt(void, return_indices=True)
    ref[void] = ref[valid[0][void],valid[1][void]]
# Converge the few oversampled polar rows to each pole's zonal mean (not a
# terrain feature), and treat the meridian seam periodically.
lat = np.pi*(.5-(np.arange(height)+.5)/height)
coslat = np.cos(lat)
fade = np.clip((coslat-.020)/.085,0,1)**2
for t in (elev,ref):
    t[:] = t * fade[:,None] + t.mean(axis=1)[:,None] * (1-fade[:,None])
dy = 2439400.0 * np.pi/height
ez = gaussian_filter(elev,.36,mode=("nearest","wrap"))
slopeEast = (np.roll(ez,-1,axis=1)-np.roll(ez,1,axis=1))/(2*dy*np.maximum(coslat[:,None],.10))
slopeNorth = -np.gradient(ez,axis=0)/dy

def byte(a):
    return np.rint(np.clip(a,0,255)).astype(np.uint8)

# The display slope gain is .19 per ±127 codes; real gradients are not
# inferred from grayscale. The last plane is PDS height, plus gain metadata.
def quant(a, step):
    return byte(np.rint(a/step)*step)

packed = np.dstack((
    quant(128+127*slopeEast/.19, 4),
    quant(128+127*slopeNorth/.19, 4),
    quant(np.clip((ref-22)/168,0,1)**.85 * 220+18, 2),
    quant((elev+5500)/10000*255, 2)
))[::-1,:,:].copy()  # OpenGL red/green east/north, south pole at row zero.

def delta_encode(p):
    # Codeword left predictor independently across each channel + row.
    pd = np.empty_like(p)
    pd[:,0]=p[:,0]
    pd[:,1:]=p[:,1:]-p[:,:-1]
    return pd.tobytes()
payloads={name:gzip.compress(raw,compresslevel=9,mtime=0) for name,raw in (("raw",packed.tobytes()),("delta",delta_encode(packed)))}
mode,payload=min(payloads.items(),key=lambda t:len(t[1]))
print("texture",packed.shape,"slopePercentiles",np.percentile(np.abs(slopeEast),[50,90,99]),"total archive",len(payload),"mode",mode,"digest",hashlib.sha256(packed).hexdigest())
b64=base64.b64encode(payload).decode("ascii")
source=(
    "// Derived independently from two NASA PDS files. See docs/MERCURY_NATURAL_STAGE.md.\n"
    f"export const MERCURY_TEXTURE_WIDTH = {width};\n"
    f"export const MERCURY_TEXTURE_HEIGHT = {height};\n"
    f"export const MERCURY_TEXTURE_DELTA = {str(mode=='delta').lower()};\n"
    "export const MERCURY_HEIGHT_RGBA = [\n"
    + "".join(f"  '{b64[k:k+768]}',\n" for k in range(0,len(b64),768))
    + "].join('');\n"
)


# Caloris is re-sampled separately in the same georeferencing, preserving
# the original DEM and mosaic's sub-degree detail under orbital zoom.
# This tile crosses the -180/+180 map seam. Sample source longitude 0..360
# and carry the chosen extent through to the shader.
west, east, south, north = 117, 210, -6, 69
region_w,region_h=1024,768
def region(src,lon0):
    ys=(90-north)/180*src.shape[0]
    ye=(90-south)/180*src.shape[0]
    x0=(west-lon0)%360/360*src.shape[1]
    xe=x0+(east-west)/360*src.shape[1]
    stretch=np.concatenate((src,src[:,:int(np.ceil(xe-src.shape[1]))]),axis=1) if xe>src.shape[1] else src
    return np.asarray(Image.fromarray(stretch).resize((region_w,region_h),Image.Resampling.LANCZOS,box=(x0,ys,xe,ye)),dtype="float32")
ed=region(dem360,0)
rd=region(np.asarray(mosaic_up),-180)
void=rd<=2
if np.any(void):
  _,valid=distance_transform_edt(void,return_indices=True)
  rd=rd.copy()
  rd[void]=rd[valid[0][void],valid[1][void]]
phi=np.deg2rad(north-(np.arange(region_h)+.5)/region_h*(north-south))
step_x=2439400.*np.pi/180*(east-west)/region_w*np.cos(phi)
step_y=2439400.*np.pi/180*(north-south)/region_h
blur=gaussian_filter(ed,.34,mode="nearest")
gx=np.gradient(blur,axis=1)/step_x[:,None]
gy=-np.gradient(blur,axis=0)/step_y
roi=np.dstack((quant(128+127*gx/.19,4),quant(128+127*gy/.19,4),
               quant(np.clip((rd-22)/168,0,1)**.85*220+18,2),quant((ed+5500)/10000*255,2)))[::-1,:,:].copy()
region_payload=gzip.compress(delta_encode(roi),compresslevel=9,mtime=0)
print("Caloris overlay",roi.shape,"gzip",len(region_payload),"sha256",hashlib.sha256(roi).hexdigest())
source+="export const MERCURY_REGION_WIDTH=1024;\nexport const MERCURY_REGION_HEIGHT=768;\n"
source+="export const MERCURY_REGION=Object.freeze([117,210,-6,69]);\n"
b64=base64.b64encode(region_payload).decode("ascii")
region_source="// Caloris tile derived from the same exact NASA PDS files as mercury-pds-data.js.\n"
region_source+="export const MERCURY_REGION_RGBA = [\n"+"".join(f"  '{b64[k:k+768]}',\n" for k in range(0,len(b64),768))+"].join('');\n"
args.module.write_text(source,encoding="utf-8")
args.module.with_name("mercury-pds-caloris.js").write_text(region_source,encoding="utf-8")
