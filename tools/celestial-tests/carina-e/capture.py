"""Exact Carina e component states and one actual native Atlas near-orbit observation."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright
import json, os, re

p=ArgumentParser()
p.add_argument("--freeze",required=True,type=Path)
p.add_argument("--chromium",required=True,type=Path)
p.add_argument("--output",required=True,type=Path)
p.add_argument("--prior-report",type=Path)
a=p.parse_args()
a.output.mkdir(parents=True,exist_ok=True)
src=a.freeze/"source/src/celestial-observers/carina-e"
atlas=a.freeze/"atlas-drift.html"
explore=a.freeze/"explore/atlas-explore.html"
sha=lambda p:sha256(p.read_bytes()).hexdigest()
report={"id":"carina-e","atlas_sha256":sha(atlas),"explore_sha256":sha(explore),
        "module_sha256":sha(src/"index.js"),"image_module_sha256":sha(src/"reference-spectra.js"),"shell_sha256":sha(src.parent/"_shared/shell.js"),
        "frames":[],"errors":[],"webgl_errors":[]}
if a.prior_report:
    prior=json.loads(a.prior_report.read_text())
    for f in ("atlas_sha256","explore_sha256","module_sha256","image_module_sha256","shell_sha256"):
        assert prior[f]==report[f]
    report["frames"]=[f for f in prior["frames"] if f["origin"]=="component-capture"]
    report["component"]=prior["component"]
    report["browser"]=prior["browser"]

def save():
    (a.output/"capture-report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")

def sheet():
    frames=report["frames"]
    cols=5 if len(frames)==10 else 3
    rows=(len(frames)+cols-1)//cols
    cw,ch=700,658
    out=Image.new("RGB",(42+cols*cw,116+rows*ch),"#101728")
    draw=ImageDraw.Draw(out)
    family="/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
    title=ImageFont.truetype(family,37); caption=ImageFont.truetype(family,22)
    draw.text((30,13),"Carina e · 甲烷线心与线翼   /   ATLAS DRIFT",font=title,fill="#fff0e1")
    draw.text((31,69),"虚构冰巨星光谱实验 · 真实冰巨星观测单独标记",font=caption,fill="#bfcee6")
    for i, p in enumerate(frames):
        x,y=21+(i%cols)*cw,111+(i//cols)*ch
        draw.rounded_rectangle((x,y,x+684,y+636),12,fill="#070f1e")
        with Image.open(p["file"]) as rendered:
            rendered.thumbnail((673,580),Image.Resampling.LANCZOS)
            out.paste(rendered,(x+(684-rendered.width)//2,y+(582-rendered.height)//2))
        draw.text((x+12,y+589),f"{i+1:02}  {p['caption']}",font=caption,fill="#ffe0aa")
    f=a.output/"carina-e-sheet.jpg"
    out.save(f,quality=93,subsampling=0)
    report["sheet"]={"file":str(f),"sha256":sha(f)}

def config(page):
    page.set_default_timeout(60000)
    page.on("pageerror",lambda e:report["errors"].append(str(e)))
    page.on("console",lambda m:report["webgl_errors"].append(m.text) if any(x in m.text for x in ("Shader Error","CONTEXT_LOST","GL_INVALID","VALIDATE_STATUS")) else None)
    page.route("https://**/*",lambda route:route.abort())
    page.route("http://**/*",lambda route:route.abort())
    return page.locator("dialog[data-atlas-observation-panel=carina-e]")

def settle(page):
    page.evaluate("() => new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))")

def change(dialog,id,touch=False):
    locator=dialog.locator(f"[data-ce-mode={id}]")
    (locator.tap if touch else locator.click)()
    assert locator.get_attribute("aria-pressed")=="true"

def photo(page,d):
    page.wait_for_function("document.querySelector('.ce-paper-figure')?.naturalWidth>900")
    s=d.locator("[data-ce-reference]").inner_text()
    assert "Irwin 等 2022" in s and "CC BY 4.0" in s and "虚构 Carina e" in s

def snap(page,d,caption,origin,timeout=26000):
    f=a.output/f"{1+len(report['frames']):02}.png"
    d.screenshot(path=f,timeout=timeout,animations="disabled")
    report["frames"].append({"file":str(f),"caption":caption,"origin":origin,"sha256":sha(f),"viewport":page.viewport_size})

def component(pw,flags,env):
    b=pw.chromium.launch(executable_path=str(a.chromium),headless=True,args=flags+["--disable-gpu"],env=env)
    report["browser"]=b.version
    q=b.new_page(viewport={"width":1060,"height":905},has_touch=True,device_scale_factor=1)
    d=config(q)
    js=(src.parent/"_shared/shell.js").read_text()+"\n"+(src/"reference-spectra.js").read_text()+"\n"+re.sub(r"^import [^\n]+\n","",(src/"index.js").read_text(),flags=re.M)
    q.set_content('''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><main id="app"></main><script type="module">'''+js+
      'syncCarinaESpectrum(document.getElementById("app"),"carina","carina-e",()=>{});</script></html>')
    entry=q.locator("[data-atlas-observation=carina-e]");entry.click();d.wait_for(state="visible")
    out=d.locator("[data-ce-readout]")
    def take(name):
        settle(q);snap(q,d,name,"component-capture")
    assert "虚构冰巨星" in d.inner_text()
    take("合成观测 · 默认甲烷吸收线和谱条")
    d.locator("[data-ce-pressure]").fill("2.55")
    take("增大相对压力 · 线翼向外扩展")
    d.locator("[data-ce-haze]").fill("0.34")
    take("提高霾光 · 补浅线心")
    d.locator("[data-ce-preset=match]").click()
    assert "Δ线心 0.0" in out.inner_text() or "Δ线心 -0.0" in out.inner_text() or "Δ线心 +0.0" in out.inner_text()
    take("匹配参考线心 · 两套参数叠看")
    d.locator("[data-ce-preset=wing]").click()
    take("移动到线翼 · 相同线心，线翼不同")
    change(d,"detector")
    take("探测器模糊 · 对照原始输入谱")
    d.locator("[data-ce-pressure]").fill("0.2");d.locator("[data-ce-haze]").fill("0.06");d.locator("[data-ce-column]").fill("0.44")
    d.locator("[data-ce-preset=core]").click()
    take("低压力窄线 · 同一模糊核更难分辨")
    change(d,"reference");photo(q,d)
    take("真实观测 · 天王星与海王星的反射光谱")
    q.keyboard.press("Escape");d.wait_for(state="detached");assert entry.evaluate("e=>e===document.activeElement")
    q.set_viewport_size({"width":390,"height":844})
    entry.tap();change(d,"matched",True)
    t=d.locator("[data-ce-pressure]");t.focus();q.keyboard.press("Home");assert float(t.input_value())==.10
    t.fill("1.35");assert d.evaluate("e=>e.scrollWidth<=e.clientWidth")
    take("390×844 触屏模拟 · 模型光谱与实体控制")
    d.locator("[data-atlas-observation-close=carina-e]").tap();d.wait_for(state="detached")
    assert len(report["frames"])==len({f["sha256"] for f in report["frames"]})==9
    report["component"]={"isolated":True,"mobile_horizontal_overflow_px":0}
    sheet();save();b.close()
    print("CARINA-E 9 exact component states PASS",flush=True)

def native(pw,flags,env):
    b=pw.chromium.launch(executable_path=str(a.chromium),headless=True,args=flags+
      ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"],env=env)
    q=b.new_page(viewport={"width":865,"height":677},reduced_motion="reduce",device_scale_factor=1)
    d=config(q); n={"quality":"low","reduced_motion":True}
    report["native"]=n
    q.add_init_script("""(() => {
      const request=window.requestAnimationFrame.bind(window);
      const pending=[]; let pause=false;
      window.requestAnimationFrame=callback=>request(ts=>pause?pending.push(callback):callback(ts));
      window.__edmFreezeForEvidence=value=>{
        pause=Boolean(value);
        if(!pause)for(const callback of pending.splice(0))request(callback);
      };
    })()""")
    try:
        q.goto(atlas.resolve().as_uri()+"#galaxy",wait_until="load",timeout=105000)
        q.wait_for_timeout(600);q.evaluate('document.querySelector("[data-quality=low]")?.click()')
        q.keyboard.press("g")
        q.locator("[data-warp-mode=interstellar][data-warp-id=carina]").click()
        q.wait_for_function("""document.querySelector('[data-view=solar][aria-pressed=true]') &&
          document.querySelector('#location').textContent.includes('船底座') &&
          document.querySelector('#atlas-warp-banner').hidden""",timeout=115000)
        print("CARINA-E native Carina system reached",flush=True)
        q.keyboard.press("g")
        target=q.locator("[data-warp-mode=intra][data-warp-id=carina-e]")
        n["menu"]=target.inner_text();assert "深蓝冰巨星" in n["menu"]
        target.click()
        entry=q.locator("[data-atlas-observation=carina-e]")
        entry.wait_for(state="visible",timeout=105000)
        assert entry.count()==1
        n["entry"]=True;save()
        print("CARINA-E native exact near orbit reached",flush=True)
        entry.click(force=True);d.wait_for(state="visible")
        assert "虚构冰巨星" in d.inner_text()
        out=d.locator("[data-ce-readout]");n["initial_readout"]=out.inner_text()
        d.locator("[data-ce-pressure]").fill("2.4")
        d.locator("[data-ce-haze]").fill("0.34")
        d.locator("[data-ce-preset=match]").click(force=True)
        d.locator("[data-ce-preset=wing]").click(force=True)
        settle(q);n["matched_wing_readout"]=out.inner_text()
        assert "Δ线心" in n["matched_wing_readout"] and "线翼" in n["matched_wing_readout"] and n["matched_wing_readout"]!=n["initial_readout"]
        q.evaluate("window.__edmFreezeForEvidence(true)")
        try:
            q.wait_for_timeout(330)
            snap(q,d,"游戏实机 · Carina e 原生近轨比对线翼","game-capture",28000)
        finally:
            q.evaluate("window.__edmFreezeForEvidence(false)")
        n["visual"]=True;n["capture_method"]="native near-orbit dialog, paused animation only while capturing";save()
        change(d,"reference");photo(q,d);n["observed_label"]=d.inner_text();n["observation"]=True
        q.keyboard.press("Escape");d.wait_for(state="detached");assert entry.evaluate("e=>e===document.activeElement")
        entry.click(force=True);d.wait_for(state="visible")
        assert d.locator("[data-ce-mode=single]").get_attribute("aria-pressed")=="true"
        assert float(d.locator("[data-ce-pressure]").input_value())==.75
        d.locator("[data-atlas-observation-close=carina-e]").click(force=True);d.wait_for(state="detached")
        q.keyboard.press("x");entry.wait_for(state="detached",timeout=45000)
        n["return"]=True
        print("CARINA-E native observation, capture and exit PASS",flush=True)
    except Exception as exc:
        n["failure"]=str(exc);raise
    finally:
        sheet();save();b.close()

with sync_playwright() as pw:
    flags=["--no-sandbox","--no-zygote","--disable-dev-shm-usage"]
    env={**os.environ,"LD_LIBRARY_PATH":str(a.chromium.parent)}
    if not a.prior_report:component(pw,flags,env)
    native(pw,flags,env)
assert len(report["frames"])==len({f["sha256"] for f in report["frames"]})==10
assert not report["errors"] and not report["webgl_errors"],report
