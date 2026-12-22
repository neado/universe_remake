"""Procedural transport coefficients only (no photos, artist screenshots or pre-rendered lighting).
R: low-deck pigment, G: optical depth/relief of rolled bands, B: elevated cirrus opacity.
Normally run offline. The WebGL shader advects these coefficients at each latitude, then shades the scene.
"""
from pathlib import Path
import base64,io
import numpy as np
from scipy.ndimage import map_coordinates
from PIL import Image
W,H=2048,1024
seed=np.random.default_rng(4807); tab=seed.random((193,256)).astype('float32')
def noise(x,y,sx,sy,offset=0):
    xx=(x+np.pi)/(2*np.pi)*sx+offset; yy=y/np.pi*sy+offset*1.73
    return map_coordinates(tab,np.array([yy%192,xx%256]),order=1,mode='grid-wrap',prefilter=False)-.5
def cyc(x):return np.arctan2(np.sin(x),np.cos(x))
def sat(a):return np.clip(a,0,1)
# Periodic spherical waves + optically deep jets, using seeded low and fine fields.
def grain(x,y,k):
    return .57*noise(x,y,256,50,k)+.28*noise(x,y,512,115,k+13)+.15*noise(x,y,1024,384,k+21)

def fields(x,y):
    # Seamless periodic domain warp: helical streamlines collapse near each asymmetrical vortex.
    X=x.copy();Y=y.copy();eye=x*0;walls=x*0
    for cx,cy,a,b,rot,turn in [(0,.314,.47,.20,-.13,3.4),(-.43,-.49,.33,.102,.10,-2.6),(1.9,.35,.24,.10,.17,2.3),(-2.5,-.31,.49,.15,-.12,3.),(2.7,.78,.25,.13,.2,-1.7),(.65,-.18,.14,.08,-.19,2.4),(-1.45,.17,.16,.08,.17,2.8)]:
        dx=cyc(X-cx);dy=Y-cy;u=dx/a;v=(dy-rot*dx)/b
        r=np.hypot(u+.19*v*v/(1+v*v),v*(1+.16*np.tanh(u)))
        theta=turn*np.exp(-.72*r*r)*(1+.18*np.tanh(v));c=np.cos(theta);s=np.sin(theta)
        X+=a*(u*c-v*s-u);Y+=b*(v*c+u*s-v)
        hole=np.hypot((u+.12+.10*np.sin(2*v))*1.3,(v-.07)*(1.14+.27*np.tanh(u)))
        eye=np.maximum(eye,np.exp(-8*hole**2)*(1 if cx==0 else .66))
        # Break the bright windward rim; avoid a complete annular outline.
        walls+=np.exp(-((hole-.70-.11*np.sin(2.7*u+v))/.27)**2)*sat(.49+.64*u-.43*v)
    q=grain(X,Y,7);lf=.034*np.sin(3*X+8*Y)+.018*np.sin(5*X-12*Y)+.035*np.sin(2*X+11*Y)**3
    v=Y+lf+.028*q; g=grain(X,v,42);v+=.009*g
    bands=.42+.19*np.sin(13*v+1.35*np.sin(6*v))+.11*np.sin(32*v+1.7*np.sin(8*v))+.07*np.sin(88*v+3.3*g)+.035*np.sin(180*v+3*g)+.051*q
    low=sat(bands-.67*eye-.11*walls)
    roll=sat(.45+.21*np.sin(53*v+1.9*np.sin(16*v)+2.7*g)+.12*np.sin(117*v+2*q)+.06*np.sin(265*v+7*g)+.16*g+.32*walls-.48*eye)
    # Broken tapered elevated streamers; sparse, feathered, intersect bands instead of outlining eyes.
    streak=np.sin(89*v+2.4*np.sin(X*3+9*Y)+17*lf+3.8*g)
    coverage=sat((.26*np.sin(7*X+19*v)+.29*np.sin(2*X-38*v)+.34*q+.08)*2.1)
    veil=sat((streak-.45)*1.9)*coverage*(1-.87*eye)
    return low,roll,veil

# Only the principal storm is magnified in the tour. Integrate the rolled-wall
# depth and elevated filaments over their texture footprint inside that storm.
# Leave pigment, outer deck, resolution, polar layout and the JPEG codec alone.
def core_weight(x,y):
    r=np.hypot(cyc(x)/.61,(y-.314)/.26)
    k=np.clip((1.30-r)/.45,0.,1.)
    return k*k*(3-2*k)

def bake(legacy=False):
    out=np.empty((H,W,3),dtype=np.uint8)
    for row in range(0,H,24):
        x,y=np.meshgrid((np.arange(W)+.5)*2*np.pi/W-np.pi,np.pi/2-(np.arange(row,min(row+24,H))+.5)*np.pi/H)
        low,roll,veil=fields(x,y)
        if not legacy:
            weight=core_weight(x,y); m=weight>0
            if np.any(m):
                xc,yc=x[m],y[m]
                depth=np.zeros_like(xc);high=np.zeros_like(xc)
                for sy in [-.375,-.125,.125,.375]:
                    for sx in [-.375,-.125,.125,.375]:
                        _,g,b=fields(xc+sx*2*np.pi/W,yc+sy*np.pi/H)
                        depth+=g;high+=b
                k=weight[m]
                roll[m]+=k*(depth/16-roll[m]);veil[m]+=k*(high/16-veil[m])
        out[row:row+x.shape[0]]=np.uint8(np.dstack([low,roll,veil])*255)
    return out

if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument('--legacy',action='store_true',help='reproduce V1, for regression checks')
    parser.add_argument('--output',type=Path,default=Path(__file__).with_name('coefficients.mjs'))
    args=parser.parse_args()
    packed=Image.fromarray(bake(args.legacy))
    buf=io.BytesIO();packed.save(buf,format='JPEG',quality=94,subsampling=0)
    args.output.write_text("// Generated scalar fields; reproduce with bake-deck.py. No camera, illumination, or UI pixels.\nexport const packedDeck='data:image/jpeg;base64,"+base64.b64encode(buf.getvalue()).decode()+"';\n")
