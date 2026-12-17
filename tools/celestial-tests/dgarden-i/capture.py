#!/usr/bin/env python3
"""Surfaceless Mesa GLES component capture. No network or native game launch."""
import ctypes as C
import json, os, statistics, struct, sys, time, zlib
from pathlib import Path

os.environ.setdefault('EGL_PLATFORM', 'surfaceless')
L=C.CDLL('libEGL.so.1'); G=C.CDLL('libGLESv2.so.2')
I=C.c_int; U=C.c_uint; P=C.c_void_p; F=C.c_float; S=C.c_char_p
def fn(lib,name,result,*args):
    f=getattr(lib,name); f.restype=result; f.argtypes=args
    return f
egl=lambda name,result,*args:fn(L,'egl'+name,result,*args)
gl=lambda name,result,*args:fn(G,'gl'+name,result,*args)
d=egl('GetDisplay',P,P)(None); major=I(); minor=I()
if not d or not egl('Initialize',U,P,P,P)(d,C.byref(major),C.byref(minor)):
    raise RuntimeError('Mesa surfaceless EGL initialization failed')
if not egl('BindAPI',U,U)(0x30A0): raise RuntimeError('OpenGL ES unavailable')
A=lambda *v:(I*len(v))(*v)
cfg=P(); count=I()
if not egl('ChooseConfig',U,P,P,P,I,P)(d,A(0x3033,1,0x3040,0x40,0x3024,8,
    0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3038),C.byref(cfg),1,C.byref(count)) or count.value<1:
    raise RuntimeError('No EGL GLES3 pbuffer config')
req=json.load(sys.stdin); W,H=req['size']
surface=egl('CreatePbufferSurface',P,P,P,P)(d,cfg,A(0x3057,W,0x3056,H,0x3038))
ctx=egl('CreateContext',P,P,P,P,P)(d,cfg,None,A(0x3098,3,0x3038))
if not (surface and ctx and egl('MakeCurrent',U,P,P,P,P)(d,surface,surface,ctx)):
    raise RuntimeError('Could not activate EGL GLES3 pbuffer')
renderer=gl('GetString',S,U)(0x1F01).decode()
def checked(obj,method,arg):
    ok=I(); gl('Get'+method+'iv',None,U,U,P)(obj,arg,C.byref(ok))
    if not ok.value:
        buf=C.create_string_buffer(16384)
        gl('Get'+method+'InfoLog',None,U,I,P,P)(obj,len(buf),None,buf)
        raise RuntimeError(buf.value.decode())
def shader(kind,source):
    item=gl('CreateShader',U,U)(kind)
    ptr=(S*1)(source.encode())
    gl('ShaderSource',None,U,I,P,P)(item,1,ptr,None)
    gl('CompileShader',None,U)(item)
    checked(item,'Shader',0x8B81)
    return item
def make_program(v,f):
    program=gl('CreateProgram',U)()
    for kind,src in ((0x8B31,v),(0x8B30,f)):
        gl('AttachShader',None,U,U)(program,shader(kind,src))
    gl('LinkProgram',None,U)(program); checked(program,'Program',0x8B82)
    return program

import numpy as np, hashlib
from PIL import Image
program=make_program(req['adapter']['vert'],req['adapter']['frag'])
gl('UseProgram',None,U)(program)
gl('Viewport',None,I,I,I,I)(0,0,W,H)
def uniform(n):return gl('GetUniformLocation',I,U,S)(program,n.encode())
def mat(n,a):
    b=np.ascontiguousarray(a.T, dtype='f')
    gl('UniformMatrix4fv',None,I,I,U,P)(uniform(n),1,0,b.ctypes.data)
cam=np.array(req['position'])
def unit(v):return v/np.linalg.norm(v)
forward=unit(np.array(req['aim'])-cam)
right=unit(np.cross(forward,[0,1,0]))
up=np.cross(right,forward)
V=np.eye(4)
V[:3,:3]=np.array([right,up,-forward]); V[:3,3]=-V[:3,:3]@cam
f=2/.91
near,far=.02,20
mat('modelMatrix',np.eye(4))
mat('viewMatrix',V)
mat('projectionMatrix',np.array([[f*H/W,0,0,0],[0,f,0,0],
    [0,0,(far+near)/(near-far),2*far*near/(near-far)],[0,0,-1,0]]))
for n,v in [('cameraPosition',cam),('uLight',req['light'])]:
    gl('Uniform3f',None,I,F,F,F)(uniform(n),*v)
gl('Uniform1i',None,I,I)(uniform('uMode'),req['mode'])
tex=U()
gl('GenTextures',None,I,P)(1,C.byref(tex))
gl('BindTexture',None,U,U)(0x0DE1,tex.value)
gl('Uniform1i',None,I,I)(uniform('uTerrain'),0)
for par,val in [(0x2802,0x2901),(0x2803,0x812f),(0x2800,0x2601),(0x2801,0x2703)]:
    gl('TexParameteri',None,U,U,I)(0x0DE1,par,val)
with open(req['terrain'],'rb') as raw:
    for lev in range(12):
        w,h=2048>>lev,max(1,1024>>lev)
        data=raw.read(w*h*8)
        gl('TexImage2D',None,U,I,I,I,I,I,U,U,S)(0x0DE1,lev,0x881a,w,h,0,0x1908,0x140b,data)
    assert not raw.read(1)
A,B=req['grid']
theta,phi=np.mgrid[0:np.pi:complex(0,B+1),0:np.pi*2:complex(0,A+1)]
verts=np.array([-np.cos(phi)*np.sin(theta),np.cos(theta),np.sin(phi)*np.sin(theta)])
verts=np.ascontiguousarray(verts.reshape((3,-1)).T,dtype='f')
b=(np.arange(A)[None,:]+np.arange(B)[:,None]*(A+1)).ravel()
a,c,d=b+1,b+A+1,b+A+2
idx=np.ascontiguousarray(np.stack([a,b,d,b,c,d],axis=1),dtype='uint32')
def buffer(target,data):
    name=U()
    gl('GenBuffers',None,I,P)(1,C.byref(name))
    gl('BindBuffer',None,U,U)(target,name)
    gl('BufferData',None,U,C.c_ssize_t,P,U)(target,data.nbytes,data.ctypes.data,0x88E4)
buffer(0x8892,verts)
for att in (b'position',b'normal'):
    loc=gl('GetAttribLocation',I,U,S)(program,att)
    gl('EnableVertexAttribArray',None,U)(loc)
    gl('VertexAttribPointer',None,U,I,U,U,I,P)(loc,3,0x1406,0,12,None)
buffer(0x8893,idx)
gl('Enable',None,U)(0x0B71)
gl('Enable',None,U)(0x0B44)
gl('ClearColor',None,F,F,F,F)(.018,.024,.039,1.)
clear=gl('Clear',None,U)
drawCall=gl('DrawElements',None,U,I,U,P)
def draw(*args):
    clear(0x4100)
    drawCall(4,idx.size,0x1405,None)
draw()
profile={}
if req.get('profile'):
    finish=gl('Finish',None)
    for _ in range(3):
        draw(0x0004,0,3)
        finish()
    samples=[]
    for _ in range(9):
        start=time.perf_counter()
        draw(0x0004,0,3)
        finish()
        samples.append((time.perf_counter()-start)*1000)
    profile={'component_ms_median_min_max':[round(v,3) for v in (
        statistics.median(samples),min(samples),max(samples))]}
pixels=(C.c_ubyte*(W*H*4))()
gl('ReadPixels',None,I,I,I,I,U,U,P)(0,0,W,H,0x1908,0x1401,pixels)
error=gl('GetError',U)()
if error: raise RuntimeError('OpenGL error: '+hex(error))

raw=bytes(pixels)
im=Image.frombytes('RGBA',(W,H),raw).convert('RGB').transpose(Image.Transpose.FLIP_TOP_BOTTOM)
unique=len({raw[i:i+3] for i in range(0,len(raw),32)})
if unique<128: raise RuntimeError('Low detail')
im.save(req['output'],quality=93,subsampling=0,optimize=True)
print(json.dumps({'renderer':renderer,'width':W,'height':H,'sha256':hashlib.sha256(Path(req['output']).read_bytes()).hexdigest(),
        'sample_unique_rgb':unique,**profile}))
