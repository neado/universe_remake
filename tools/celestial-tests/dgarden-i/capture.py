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
    0x3023,8,0x3022,8,0x3021,8,0x3038),C.byref(cfg),1,C.byref(count)) or count.value<1:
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
if req.get('adapter'):
    make_program(req['adapter']['vert'],req['adapter']['frag'])
program=make_program(req['vertex'],req['fragment'])
gl('UseProgram',None,U)(program)
gl('Viewport',None,I,I,I,I)(0,0,W,H)
def uniform(n):return gl('GetUniformLocation',I,U,S)(program,n.encode())
gl('Uniform2f',None,I,F,F)(uniform('size'),W,H)
for name,vals in [('cam',req['position']),('aim',req['aim']),('light',req['light'])]:
    gl('Uniform3f',None,I,F,F,F)(uniform(name),*vals)
gl('Uniform1i',None,I,I)(uniform('mode'),req['mode'])
draw=gl('DrawArrays',None,U,I,I)
draw(0x0004,0,3)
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
raw=bytes(pixels); rows=[]
for y in range(H-1,-1,-1):
    row=raw[y*W*4:(y+1)*W*4]
    color=bytearray(W*3)
    for c in range(3):color[c::3]=row[c::4]
    rows.append(b'\0'+color)
def chunk(tag,data):
    return struct.pack('!I',len(data))+tag+data+struct.pack('!I',zlib.crc32(tag+data))
png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!2I5B',W,H,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(rows),7))+chunk(b'IEND',b'')
if len(sys.argv)==2:Path(sys.argv[1]).write_bytes(png)
else:
    import base64, hashlib
    print(json.dumps({'renderer':renderer,'width':W,'height':H,'sha256':hashlib.sha256(png).hexdigest(),
        'sample_unique_rgb':len({raw[i:i+3] for i in range(0,len(raw),28)}),**profile,'png':base64.b64encode(png).decode()}))
