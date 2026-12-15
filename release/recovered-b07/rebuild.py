from hashlib import sha256
from pathlib import Path
import json,sys,zipfile
DIGEST='d3b027b70b022b21aa8383813be8657569f2a7dbfc93b65363940d1557188360'
ENTRY_DIGEST='a902c42cecb7a9f6ba49499893994fab05d53bf0af6ef0af3b5a250fa9b0e223'
ENTRY='explore/atlas-explore.html'
base,out=map(Path,sys.argv[1:3])
assert not out.exists() and base.resolve()!=out.resolve()
assert sha256(base.read_bytes()).hexdigest()==DIGEST
with zipfile.ZipFile(base) as source:
    assert len(source.namelist())==47 and source.testzip() is None
    data=source.read(ENTRY)
    assert sha256(data).hexdigest()==ENTRY_DIGEST
    s=data.decode()
    def once(a,b):
        global s
        assert s.count(a)==1,a
        s=s.replace(a,b,1)
    code=Path(__file__).with_name('b07-runtime.js').read_text()
    assert '</script' not in code.lower()
    once('<script defer>','<script>\n'+code+'</script>\n<script defer>')
    a='}var Ja=document.getElementById("explore-canvas");'
    once(a,'''}const recovered=globalThis.ATLAS_B07_RECOVERED.install(T_,l8,{
        Scene:Ii,Camera:ri,Group:le,Vector:R,Mesh:ee,Box:Pi,Torus:vt,Standard:ut,Basic:Le,
        Point:mn,Hemi:Xs,anchor:E_,orient:mg,scale:S_});
      T_=recovered.makePort;l8=recovered.bind;var Ja=document.getElementById("explore-canvas");''')
    once('<span><b>A03</b>','<span><b id="recovery-station">A03</b>')
    hud='<aside id="recovery-b07" aria-label="B07 接驳" hidden><b id="recovery-title"></b><p id="recovery-desc"></p><small id="recovery-status" role="status"></small><nav>'
    for action,label in [('select','呼叫 B07 接驳'),('cancel','取消 B07'),('board','登车 · B07'),('off','下车'),('lookout','走向线路板'),('inspect','核对冰料去向'),('reserve','预约 A03 回程'),('door','回到车门'),('return','登车 · 返回 A03')]:
        hud+=f'<button type="button" data-b07="{action}" hidden>{label}</button>'
    hud+='</nav></aside>\n'
    once('<div id="ring-rail-hud"',hud+'<div id="ring-rail-hud"')
    css="""#recovery-b07{position:fixed;z-index:24;left:max(11px,env(safe-area-inset-left));bottom:max(171px,calc(165px + env(safe-area-inset-bottom)));max-width:min(350px,calc(100vw - 24px));box-sizing:border-box;padding:9px 11px;color:#e7f6fb;background:#091a2beb;border:1px solid #7196a0;border-radius:9px;font:500 13px/1.35 system-ui,sans-serif}
    #recovery-b07 p{margin:4px 0}#recovery-b07 small{display:block;color:#ffd09a}#recovery-b07 nav{display:flex;flex-wrap:wrap;gap:4px}
    #recovery-b07 button{min-height:44px;border-radius:6px;border:1px solid #829ea5;background:#132d42;color:#f3f9ff;padding:5px 8px}
    #recovery-b07[hidden],#recovery-b07 button[hidden],#recovery-b07 small:empty{display:none}
    @media(max-height:580px){#recovery-b07{left:auto;right:11px;bottom:92px;max-width:46vw}}"""
    once('</head>','<style>'+css+'</style>\n</head>')
    with zipfile.ZipFile(out,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=5) as target:
        for name in source.namelist():
            target.writestr(name,s.encode() if name==ENTRY else source.read(name))
    with zipfile.ZipFile(out) as target:
        assert not target.testzip() and target.namelist()==source.namelist()
        assert [n for n in source.namelist() if source.read(n)!=target.read(n)]==[ENTRY]
print(json.dumps({'inputSHA256':DIGEST,'inputEntrySHA256':ENTRY_DIGEST,'candidateSHA256':sha256(out.read_bytes()).hexdigest(),
                  'candidateEntrySHA256':sha256(s.encode()).hexdigest(),'unchangedOriginalFiles':46,'changes':[ENTRY]},indent=2))
