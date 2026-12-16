# Offscreen evidence renderer: EGL/OpenGL ES, actual candidate shading code.
# Input JSON on stdin. Emits one PNG per line with SHA-256 and base64 bytes.
# No file writes and no network. Environment: Linux Mesa EGL + Pillow.
import base64, ctypes as C, hashlib, io, json, os, sys
from PIL import Image, ImageDraw, ImageFont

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
vert="#version 300 es\nvoid main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(2.*p-1.,0.,1.);}"
job=json.load(sys.stdin)
W,H=job.get("width",800),job.get("height",520)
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
f2=bind(G,"glUniform2f",None,I,F,F)
f3=bind(G,"glUniform3f",None,I,F,F,F)
f4=bind(G,"glUniform4f",None,I,F,F,F,F)
draw=bind(G,"glDrawArrays",None,U,I,I)
finish=bind(G,"glFinish",None)
read=bind(G,"glReadPixels",None,I,I,I,I,U,U,P)
err=bind(G,"glGetError",U)
renderer=bind(G,"glGetString",C.c_char_p,U)(0x1F01).decode()
pix=C.create_string_buffer(W*H*4)
f2(loc(prog,b"resolution"),W,H)
for v in job["views"]:
    f3(loc(prog,b"illumination"),*v["light"])
    f4(loc(prog,b"pose"),v["az"],v["el"],v["distance"],v["tan"])
    f2(loc(prog,b"shift"),*v["offset"])
    f1(loc(prog,b"planetshine"),v.get("fill",0))
    draw(4,0,3); finish()
    read(0,0,W,H,0x1908,0x1401,pix)
    assert err()==0, "GL draw/read error"
    img=Image.frombytes("RGBA",(W,H),pix.raw).transpose(Image.Transpose.FLIP_TOP_BOTTOM).convert("RGB")
    d=ImageDraw.Draw(img)
    d.rectangle((0,H-48,W,H),fill=(7,12,21))
    d.line((0,H-49,W,H-49),fill=(60,83,111))
    d.text((20,H-41),"CEN-MOON I   //   "+v["title"],font=ImageFont.load_default(size=15),fill=(221,232,246))
    d.text((20,H-22),"ATLAS DRIFT  /  FICTIONAL  /  COMPONENT RENDER, NOT NATIVE GAMEPLAY",font=ImageFont.load_default(size=11),fill=(139,160,192))
    out=io.BytesIO()
    img.save(out,format="PNG",compress_level=8)
    data=out.getvalue()
    print(json.dumps({"slug":v["slug"],"renderer":renderer,"size":[W,H],"bytes":len(data),
      "sha256":hashlib.sha256(data).hexdigest(),"b64":base64.b64encode(data).decode()}),flush=True)
current(dis,None,None,None)
egldestroyc(dis,ctx)
egldestroys(dis,sur)
terminate(dis)
