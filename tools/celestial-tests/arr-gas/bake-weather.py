"""Seeded dimensionless fictional tracer/ice-veil atlas. No photo or planetary observation used as texture.
Bake in row stripes to bound memory. Seamless longitude by periodic noise tiles."""
import base64, numpy as np
from scipy.ndimage import map_coordinates
from pathlib import Path
rng=np.random.default_rng(42917)
N=48
tables=[rng.random((N,N)).astype('f') for _ in range(5)]
def noise(x,y,k=0):
    x,y=np.broadcast_arrays(x,y)
    return map_coordinates(tables[k],np.array([y,x]),order=1,mode='grid-wrap')-.5
def mix(a,b,t): return (1-t)*a+t*b
def sig(a,b,x):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)
W,H=2048,1024
out=np.empty((H,W,2),np.uint8)
# A sparse population of sheared arcs on the main vortex wall. Longitudinal
# extent, radial rise, thickness and azimuthal start are independent draws.
# Each arc has a real end; no periodic dashes or equal angular cell spacing.
fib=np.random.default_rng(15937)
arcs=[]
for i in range(192):
    rad=fib.uniform(.34,2.05)
    mid=fib.uniform(-np.pi,np.pi)
    span=fib.uniform(.12,.68) if i%4 else fib.uniform(.75,1.65)
    arcs.append((rad,mid,span,fib.uniform(.015,.065),fib.uniform(-.27,.27),
                 fib.uniform(.12,.68),fib.uniform(-3.,3.)))
for j in range(0,H,32):
    X=((np.arange(W)[None,:]+.5)/W-.5)*2*np.pi
    Y=((np.arange(j,j+32)[:,None]+.5)/H-.5)*np.pi
    X,Y=np.broadcast_arrays(X,Y)
    x=X/(2*np.pi)*48; y=Y*8
    f=noise(x,y*.9)+.39*noise(2*x,2*y,2)
    g=noise(x,y*.95,1)+.43*noise(2*x,2*y,3)
    topX=X+.022*f; topY=Y+.018*g
    qx=topX.copy();qy=topY.copy()
    # Warped elliptical flow cells with a compressed upstream shoulder and downstream lobes.
    hero=None
    for i,(cx,cy,wx,wy,turn) in enumerate([(.42,.29,.48,.128,4.0),(-.34,.17,.23,.07,-3.1),(-.74,.13,.145,.06,2.2),(1.88,-.39,.29,.105,-2.9),(-2.1,.40,.34,.092,3.6),(.98,-.12,.17,.075,-2.9),(-1.63,-.36,.28,.09,2.6),(2.42,.21,.13,.05,-1.8)]):
        dx=np.arctan2(np.sin(qx-cx),np.cos(qx-cx))/wx
        dy=(qy-cy-.023*np.sin(2*(qx-cx)))/wy
        dx+=.095*dy*dy*np.exp(-.17*dx*dx)
        rr=dx*dx+dy*dy
        if i==0:hero=rr.copy()
        angle=turn*np.exp(-.81*rr)*(1+.11*np.tanh(dy))
        C,S=np.cos(angle),np.sin(angle)
        qx=qx+wx*(C*dx-S*dy-dx)
        qy=qy+wy*(S*dx+C*dy-dy)
    # Break the otherwise smooth eye/wall with a rolling chain of compact secondary eddies.
    # These are part of the tracer source before advection, not noise pasted onto a screen.
    preX,preY=qx.copy(),qy.copy()
    for cx,cy,rx,ry,direction in [(.20,.32,.076,.052,1.9),(.34,.29,.11,.038,-2.5),(.50,.28,.085,.046,2.8),(.62,.305,.11,.039,-2.2),(.37,.36,.102,.033,2.1),(.25,.23,.07,.034,-2.7),(.80,.30,.08,.028,2.4)]:
        dx=np.arctan2(np.sin(qx-cx),np.cos(qx-cx))/rx;dy=(qy-cy)/ry
        ang=direction*np.exp(-.62*(dx*dx+dy*dy))
        co,si=np.cos(ang),np.sin(ang)
        qx=qx+rx*(co*dx-si*dy-dx);qy=qy+ry*(si*dx+co*dy-dy)
    # Cascade of nested elongated flow displacements: irregular folds, not pure sine stripes.
    a=qx/(2*np.pi)*N;b=qy*9.
    w0=noise(a,b*1.4)+.45*noise(2*a,b*2.8,1)
    w1=noise(2*a+.91*w0,b*3.9+1.2*w0,3)
    w2=noise(4*a+1.3*w1,b*9.1+3*w0+1.4*w1,4)
    z=qy+.043*w0+.019*w1+.009*w2
    low=.45+.094*np.sin(13*z+.55*np.cos(5*z))+.09*np.sin(29*z+1.2*np.sin(9*z))
    low+=.19*w0+.13*w1+.057*w2
    # Long uneven banks and intermittent narrow crowded strands on deeper shaded cloud floors.
    f0=noise(a,b*5+3.2*w0+1.1*w1,2)
    fine=noise(4*a+1.9*w1,b*18+7.1*w0+3.2*w1,3)
    thread=sig(.10,.34,f0+.39*fine)*sig(-.33,.23,w0+w1*.55)
    low+=.17*f0+.07*fine+.117*thread
    low-=.11*np.exp(-((z+.21+.045*np.sin(3*qx))/.064)**2)
    almond=np.exp(-2.8*hero)
    low=mix(low,.39+.11*w0+.10*f0,np.clip(.91*almond,0,1))
    # Distorted high-frequency parcels vary on both axes (soft/fragmented along streamer).
    hx=qx/(2*np.pi)*N;hy=qy*32.
    cross=noise(3*hx+1.3*w0,hy*2+1.3*w1,1)
    curl=noise(8*hx+4.4*cross,hy*4.6+3.5*w0+2.7*cross,3)
    fold=noise(8*hx+4.7*curl+1.8*w1,hy*9+6.4*cross+3.6*curl,2)
    cap=noise(16*hx+2.6*cross,hy*11+3.*curl,4)
    pocket=.40+.60*sig(-.39,.28,cross+.7*w1)
    turbulence=(.31*cross+.265*curl+.155*fold+.075*cap)*pocket
    low+=turbulence*(.68+.52*np.exp(-.48*hero))
    # Broad leading flank opens into a cooler deep window; it is not a bright whole-ellipse rim.
    gap=np.exp(-((X-.445)/.21)**2-((Y-.313+.02*np.sin(X*12))/.054)**2)
    low-=.105*gap*sig(-.33,.24,cross+.58*fold)
    relief=sig(.08,.34,fold+.52*cap)*sig(-.20,.21,curl+.48*cross)
    low-=.043*relief
    veil=sig(.06,.35,f0+.31*fine+.21*w1)*sig(-.03,.28,w0+.32*w2)
    veil*=.66+.34*np.sin(7*qy+.45*np.sin(2*qx))**2
    # Broken bright downstream bank, deep offset shadow; avoid a uniform circular halo.
    bank=np.exp(-((hero-1.12)/.30)**2)*sig(-.22,.33,np.sin(4*X-9*Y)+.95*w2)
    low+=.075*bank
    veil=np.clip(.62*veil*(.54+.46*pocket)+.27*bank*sig(-.28,.21,f0)+.63*relief*pocket,0,1)
    # Long high filaments with intermittent clear lanes. The bent coordinate
    # follows the dark storm's shear rather than stamping parcels at grid cells.
    vdx=np.arctan2(np.sin(X-.42),np.cos(X-.42))/.48
    vdy=(Y-.29-.023*np.sin(2*(X-.42)))/.128
    vdx+=.11*vdy*vdy*np.exp(-.17*vdx*vdx)
    rad=np.sqrt(vdx*vdx+vdy*vdy);theta=np.arctan2(vdy,vdx)
    radial=rad+.078*np.sin(2*theta+1.25*rad)*sig(.2,.65,rad)+.038*np.sin(5*theta-.8*rad)*sig(.3,.8,rad)
    phase=theta+3.1*np.exp(-.61*rad*rad)
    # Grazing light on a low broad folded storm shoulder, with fraying ends.
    wall=1-sig(1.63,2.2,rad)
    smooth=.46+.13*np.sin(6.8*radial+.75*np.sin(phase+2*rad))+.09*f0+.075*w1
    smooth-=.12*np.exp(-((radial-.64-.09*np.sin(phase))/.15)**2)
    low=mix(low,smooth,.87*wall)
    # Outside the local storm use advected winding anisotropic noise: its
    # long dimension follows jet divergence, its thickness has a broad range.
    stretch=noise(hx,hy*2.2+2.3*w0+w1,2)
    mid=noise(hx+.75*w0,hy*4.1+4.5*stretch+2*w1,3)
    fade=sig(-.13,.34,noise(hx,hy*.41,1)+.36*w0)
    outside=sig(-.02,.37,mid+.56*stretch)*fade
    veil=outside*(1-wall)
    if np.any(rad<2.5):
        mask=rad<2.49; rv=radial[mask]; ph=phase[mask]; small=np.zeros_like(rv)
        for radius,angle,halfwidth,sigma,slope,bright,jit in arcs:
            near=np.abs(rv-radius)<sigma*3+abs(slope)*halfwidth+.13
            if not np.any(near):continue
            delta=(ph[near]-angle+np.pi)%(2*np.pi)-np.pi
            t=delta/halfwidth; envelope=np.maximum(0.,1-t*t)
            bend=radius+slope*delta+.053*np.sin(jit+2.7*delta)+.023*np.sin(6*delta+jit)
            e=(rv[near]-bend)/(sigma*(.35+.65*envelope))
            opacity=bright*np.exp(-e*e*1.6)*envelope**1.1
            small[near]+=opacity*(1-small[near])
        veil[mask]+=wall[mask]*small
    # A transverse (Cartesian tangent-plane) cap chart: both coordinates
    # converge smoothly at the pole. Several offset circulation pockets
    # interact; no longitude is involved anywhere inside the cap.
    px=np.cos(Y)*np.cos(X);py=np.cos(Y)*np.sin(X)
    xx=px.copy();yy=py.copy()
    for cx,cy,rr,spin in [(.13,.16,.23,2.8),(-.22,.11,.25,-2.2),(.06,-.28,.19,2.0),(.34,-.08,.14,-1.9)]:
        dx=xx-cx;dy=yy-cy;ang=spin*np.exp(-(dx*dx+dy*dy)/rr**2)
        co=np.cos(ang);si=np.sin(ang);xx=cx+co*dx-si*dy;yy=cy+si*dx+co*dy
    h=noise(xx*10+7,yy*9+18)+.4*noise(xx*21+10,yy*19+6,4)
    k=noise(xx*14+2*h,yy*31+2.5*h,1)
    band=np.sin(22*yy+7.5*xx+2.5*h+.62*k)
    caplow=.47+.123*band+.15*h+.115*k
    capveil=sig(.12,.63,.58*band+k+.33*h)*sig(-.22,.25,noise(xx*7,yy*8,3))
    polar=sig(.91,1.23,np.abs(Y))
    low=mix(low,caplow,polar);veil=mix(veil,capveil,polar)
    out[j:j+32,:,0]=np.uint8(np.clip(low,0,1)*255+.5)
    out[j:j+32,:,1]=np.uint8(veil*255+.5)

# Advect the precomputed V3 cloud forms on a local tangent shear chart. Work
# from a separate source buffer; each point takes the same result regardless of
# traversal order. Outside the compact wall support, retain the exact V3 bytes.
clouds=out[:,:,1].astype(np.float32)/255.
for j in range(480,736,32):
    X=((np.arange(W)[None,:]+.5)/W-.5)*2*np.pi
    Y=((np.arange(j,j+32)[:,None]+.5)/H-.5)*np.pi
    X,Y=np.broadcast_arrays(X,Y)
    vdx=np.arctan2(np.sin(X-.42),np.cos(X-.42))/.48
    vdy=(Y-.29-.023*np.sin(2*(X-.42)))/.128
    bend=.11*vdy*vdy*np.exp(-.17*vdx*vdx)
    vdx+=bend
    rad=np.hypot(vdx,vdy)
    # Local wall entrainment in the same atlas coordinates as the weather.
    # Irregular circulation knots roll the veil; gaps expose the lower deck
    # and some thin lee wisps descend into that deck.
    wx,wy=vdx.copy(),vdy.copy()
    for cx,cy,sx,sy,spin in [(-.80,.65,.34,.42,-1.32),(-.21,1.16,.28,.28,1.61),
        (.28,1.55,.30,.34,1.24),(.92,1.24,.35,.37,-1.47),
        (1.26,.67,.37,.31,1.58),(-.55,-.88,.42,.30,-1.13),
        (1.19,-.43,.34,.30,.83),(-1.42,.31,.36,.28,1.51),(.77,.56,.24,.19,-.95)]:
        u=(wx-cx)/sx;v=(wy-cy)/sy;ang=spin*np.exp(-(u*u+v*v)*.84)
        cs,sn=np.cos(ang),np.sin(ang)
        wx+=sx*(cs*u-sn*v-u);wy+=sy*(sn*u+cs*v-v)
    # Roll real source coordinates, not only brightness. Differentiate the
    # compact upper-right roll from fading on the lee side.
    mix_x=.57*(wx-vdx);mix_y=.71*(wy-vdy)
    X2=X+.48*mix_x
    Y2=Y+.128*mix_y+.023*(np.sin(2*(X2-.42))-np.sin(2*(X-.42)))
    veil=clouds[j:j+32]
    curled=map_coordinates(clouds,[(Y2/np.pi+.5)*H-.5,(X2/(2*np.pi)+.5)*W-.5],order=1,mode='grid-wrap')
    low=out[j:j+32,:,0].astype(np.float32)/255.
    roll=noise(wx*5.6+19,wy*6.7+37,0)
    mass=noise(wx*5.8+2.8*roll,wy*8.3+.71*roll+27,3)
    whorl=noise(wx*11.4+2.4*mass+3.3*roll,wy*15.1+2*mass+12,2)
    wisps=noise(wx*13.2+5*mass,wy*23.+5*mass+3.6*roll,4)
    breath=.68*mass+.61*roll+.29*whorl
    breaks=sig(-.195,.205,breath+.09*wisps)
    shade=.30+.70*sig(-.32,.19,whorl+.43*roll)
    extent=sig(.38,.72,rad)*(1-sig(1.93,2.48,rad))
    # Preserve the receiving (baked) jet deck with minor lee-side entrainment.
    daughter=sig(-.35,.22,mass+.57*roll-.41*whorl)*sig(-.16,.27,wisps-.29*whorl)
    leak=veil*(1-breaks)*shade
    low+=extent*(.076*daughter*leak+.029*whorl*sig(.12,.62,veil))
    high=curled*(.06+.94*breaks)*(1+.09*sig(.65,.98,breaks))
    extra=.243*daughter*sig(.09,.40,curled)*sig(.0,.33,whorl+.81*roll)*breaks
    veil=mix(veil,np.clip(high+extra,0,1),extent)
    out[j:j+32,:,0]=np.uint8(np.clip(low,0,1)*255+.5)
    out[j:j+32,:,1]=np.uint8(veil*255+.5)

dest=Path(__file__).resolve().parents[3]/'src/celestial-observers/arr-gas/weather-map.mjs'
enc=base64.b64encode(out.tobytes()).decode()
dest.write_text('// Generated by bake-weather.py; two scalar fields, not an observation.\nexport const width=2048,height=1024,fields="'+enc+'";\n')
