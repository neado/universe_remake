# Offscreen evidence renderer: EGL/OpenGL ES, actual Remnant I candidate shading code.
# Input JSON on stdin. Emits one PNG per line with SHA-256 and base64 bytes.
# No file writes and no network. Environment: Linux Mesa EGL + Pillow.
import base64, ctypes as C, hashlib, io, json, os, sys
from array import array
from PIL import Image, ImageDraw, ImageFont
from time import perf_counter
from statistics import median

os.environ.setdefault("EGL_PLATFORM", "surfaceless")
os.environ.setdefault("LIBGL_ALWAYS_SOFTWARE", "1")
os.environ.setdefault("MESA_SHADER_CACHE_DISABLE", "true")
os.environ.setdefault("LP_NUM_THREADS", "3")
E=C.CDLL("libEGL.so.1")
G=C.CDLL("libGLESv2.so.2")
P,U,I,F=C.c_void_p,C.c_uint,C.c_int,C.c_float
def bind(lib,name,ret,*args):
    fn=getattr(lib,name); fn.restype=ret; fn.argtypes=list(args); return fn
def ints(*a): return (I*len(a))(*a)
getdisplay=bind(E,"eglGetDisplay",P,P)
initialize=bind(E,"eglInitialize",U,P,P,P)
choose=bind(E,"eglChooseConfig",U,P,P,P,I,P)
surface=bind(E,"eglCreatePbufferSurface",P,P,P,P)
context=bind(E,"eglCreateContext",P,P,P,P,P)
api=bind(E,"eglBindAPI",U,U)
current=bind(E,"eglMakeCurrent",U,P,P,P,P)
egldestroyc=bind(E,"eglDestroyContext",U,P,P)
egldestroys=bind(E,"eglDestroySurface",U,P,P)
terminate=bind(E,"eglTerminate",U,P)
job=json.load(sys.stdin)
vert=job["vertex"]
OUT_W,OUT_H=job.get("width",800),job.get("height",520)
SS=1 if job.get("benchmark") else 2
W,H=OUT_W*SS,OUT_H*SS
dis=getdisplay(None)
cfg=P()
cnt=I()
assert dis and initialize(dis,None,None), "EGL initialize"
assert choose(dis,ints(0x3033,1,0x3040,0x40,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038),C.byref(cfg),1,C.byref(cnt)) and cnt.value == 1, "EGL config"
sur=surface(dis,cfg,ints(0x3057,W,0x3056,H,0x3038))
assert sur and api(0x30A0), "EGL pbuffer/API"
ctx=context(dis,cfg,None,ints(0x3098,3,0x3038))
assert ctx and current(dis,sur,sur,ctx), "EGL context"
create=bind(G,"glCreateShader",U,U)
source=bind(G,"glShaderSource",None,U,I,P,P)
compile=bind(G,"glCompileShader",None,U)
query=bind(G,"glGetShaderiv",None,U,U,P)
shaderlog=bind(G,"glGetShaderInfoLog",None,U,I,P,P)
def shader(kind,txt):
    s=create(kind); buf=C.c_char_p(txt.encode())
    source(s,1,C.byref(buf),None); compile(s)
    ok=I(); query(s,0x8B81,C.byref(ok))
    if not ok.value:
        b=C.create_string_buffer(12000); shaderlog(s,len(b),None,b)
        raise RuntimeError(b.value.decode())
    return s
prog=bind(G,"glCreateProgram",U)()
attach=bind(G,"glAttachShader",None,U,U)
attach(prog,shader(0x8B31,vert))
attach(prog,shader(0x8B30,job["fragment"]))
bind(G,"glLinkProgram",None,U)(prog)
ok=I(); bind(G,"glGetProgramiv",None,U,U,P)(prog,0x8B82,C.byref(ok))
if not ok.value:
    b=C.create_string_buffer(12000)
    bind(G,"glGetProgramInfoLog",None,U,I,P,P)(prog,len(b),None,b)
    raise RuntimeError(b.value.decode())
bind(G,"glUseProgram",None,U)(prog)
bind(G,"glViewport",None,I,I,I,I)(0,0,W,H)
loc=bind(G,"glGetUniformLocation",I,U,C.c_char_p)
f1=bind(G,"glUniform1f",None,I,F)
fi=bind(G,"glUniform1i",None,I,I)
f2=bind(G,"glUniform2f",None,I,F,F)
f3=bind(G,"glUniform3f",None,I,F,F,F)
f4=bind(G,"glUniform4f",None,I,F,F,F,F)
# Same latitude / longitude vertices, triangle order and displacement as
# THREE.SphereGeometry. A single indexed draw renders both preview sky and
# moon. Depth resolves self-occlusion near grazing ridges.
cols,rows=job["grid"]
indices=array("I",[0,1,2])
for j in range(rows):
    for i in range(cols):
        b=3+j*(cols+1)+i
        a=b+1
        c=b+cols+1
        d=c+1
        if j: indices.extend((a,b,d))
        if j+1<rows: indices.extend((b,c,d))
buffer=U()
bind(G,"glGenBuffers",None,I,P)(1,C.byref(buffer))
bind(G,"glBindBuffer",None,U,U)(0x8893,buffer)
bind(G,"glBufferData",None,U,C.c_ssize_t,P,U)(0x8893,len(indices)*4,indices.buffer_info()[0],0x88E4)
enable=bind(G,"glEnable",None,U)
enable(0x0B71);enable(0x0B44)
clear=bind(G,"glClear",None,U)
elements=bind(G,"glDrawElements",None,U,I,U,P)
def draw():
    clear(0x4100)
    elements(4,len(indices),0x1405,None)
finish=bind(G,"glFinish",None)
read=bind(G,"glReadPixels",None,I,I,I,I,U,U,P)
err=bind(G,"glGetError",U)
renderer=bind(G,"glGetString",C.c_char_p,U)(0x1F01).decode()
pix=C.create_string_buffer(W*H*4)
f2(loc(prog,b"resolution"),W,H)
if job.get("benchmark"):
    v=job["views"][0]
    f3(loc(prog,b"illumination"),*v["light"])
    f4(loc(prog,b"pose"),v["az"],v["el"],v["distance"],v["tan"])
    f2(loc(prog,b"shift"),*v["offset"])
    fi(loc(prog,b"band"),v.get("band",0))
    q=loc(prog,b"quality")
    results={0:[],1:[]}
    for _ in range(4):
        for level in (1,0):
            f1(q,level); draw(); finish()
    for i in range(12):
        for level in ((1,0) if i % 2 == 0 else (0,1)):
            f1(q,level)
            t=perf_counter(); draw(); finish()
            results[level].append((perf_counter()-t)*1000)
    assert err()==0, "GL benchmark errors"
    print(json.dumps({"size":[W,H],"profile":"displaced mesh + preview sky, not native frame rate",
       "renderer":renderer,"samplesPerTier":12,"lowMedianMs":median(results[0]),"highMedianMs":median(results[1])}))
    current(dis,None,None,None); egldestroyc(dis,ctx); egldestroys(dis,sur); terminate(dis)
    sys.exit(0)
for v in job["views"]:
    f3(loc(prog,b"illumination"),*v["light"])
    f4(loc(prog,b"pose"),v["az"],v["el"],v["distance"],v["tan"])
    f2(loc(prog,b"shift"),*v["offset"])
    fi(loc(prog,b"band"),v.get("band",0))
    f1(loc(prog,b"quality"),v.get("quality",1))
    draw(); finish()
    read(0,0,W,H,0x1908,0x1401,pix)
    assert err()==0, "GL draw/read error"
    img=Image.frombytes("RGBA",(W,H),pix.raw).transpose(Image.Transpose.FLIP_TOP_BOTTOM).convert("RGB")
    if SS>1: img=img.resize((OUT_W,OUT_H),Image.Resampling.LANCZOS)
    d=ImageDraw.Draw(img)
    d.rectangle((0,OUT_H-48,OUT_W,OUT_H),fill=(7,12,21))
    d.line((0,OUT_H-49,OUT_W,OUT_H-49),fill=(60,83,111))
    d.text((20,OUT_H-41),"REMNANT I   //   "+v["title"],font=ImageFont.load_default(size=15),fill=(221,232,246))
    d.text((20,OUT_H-22),"ATLAS DRIFT  /  FICTIONAL  /  COMPONENT RENDER, NOT NATIVE GAMEPLAY",font=ImageFont.load_default(size=11),fill=(139,160,192))
    out=io.BytesIO()
    img.save(out,format="PNG",compress_level=8)
    data=out.getvalue()
    print(json.dumps({"slug":v["slug"],"renderer":renderer,"size":[OUT_W,OUT_H],"supersampling":SS,"bytes":len(data),
      "sha256":hashlib.sha256(data).hexdigest(),"b64":base64.b64encode(data).decode()}),flush=True)
current(dis,None,None,None)
egldestroyc(dis,ctx)
egldestroys(dis,sur)
terminate(dis)
