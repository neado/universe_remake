"""Exact Edmunds component states and one actual native Atlas near-orbit observation."""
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
src=a.freeze/"source/src/celestial-observers/gargantua-edmunds"
atlas=a.freeze/"atlas-drift.html"
explore=a.freeze/"explore/atlas-explore.html"
sha=lambda p:sha256(p.read_bytes()).hexdigest()
report={"id":"gargantua-edmunds","atlas_sha256":sha(atlas),"explore_sha256":sha(explore),
        "module_sha256":sha(src/"index.js"),"image_module_sha256":sha(src/"themis.js"),
        "frames":[],"errors":[],"webgl_errors":[]}
if a.prior_report:
    prior=json.loads(a.prior_report.read_text())
    for f in ("atlas_sha256","explore_sha256","module_sha256","image_module_sha256"):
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
    draw.text((30,13),"埃德蒙兹暖岩星 · 白天热沙，夜里暖岩   /   ATLAS DRIFT",font=title,fill="#fff0e1")
    draw.text((31,69),"虚构荒漠热惯量推演 · 实拍为火星，原生进近观测窗口单独标记",font=caption,fill="#bfcee6")
    for i, p in enumerate(frames):
        x,y=21+(i%cols)*cw,111+(i//cols)*ch
        draw.rounded_rectangle((x,y,x+684,y+636),12,fill="#070f1e")
        with Image.open(p["file"]) as rendered:
            rendered.thumbnail((673,580),Image.Resampling.LANCZOS)
            out.paste(rendered,(x+(684-rendered.width)//2,y+(582-rendered.height)//2))
        draw.text((x+12,y+589),f"{i+1:02}  {p['caption']}",font=caption,fill="#ffe0aa")
    f=a.output/"gargantua-edmunds-sheet.jpg"
    out.save(f,quality=93,subsampling=0)
    report["sheet"]={"file":str(f),"sha256":sha(f)}

def config(page):
    page.set_default_timeout(60000)
    page.on("pageerror",lambda e:report["errors"].append(str(e)))
    page.on("console",lambda m:report["webgl_errors"].append(m.text) if any(x in m.text for x in ("Shader Error","CONTEXT_LOST","GL_INVALID","VALIDATE_STATUS")) else None)
    page.route("https://**/*",lambda route:route.abort())
    page.route("http://**/*",lambda route:route.abort())
    return page.locator("dialog.edm-modal")

def settle(page):
    page.evaluate("() => new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))")

def change(dialog,id,touch=False):
    locator=dialog.locator(f"[data-edm-mode={id}]")
    (locator.tap if touch else locator.click)()
    assert locator.get_attribute("aria-pressed")=="true"

def photo(page,d):
    page.wait_for_function("document.querySelector('.edm-mars img')?.naturalWidth===710 && document.querySelector('.edm-mars img')?.naturalHeight===760")
    s=d.locator("[data-edm-observed]").inner_text()
    assert "NASA/JPL/Arizona State University" in s and "未经完整辐射定标" in s and "不是埃德蒙兹影像" in s

def snap(page,d,caption,origin,timeout=26000):
    f=a.output/f"{1+len(report['frames']):02}.png"
    d.screenshot(path=f,timeout=timeout,animations="disabled")
    report["frames"].append({"file":str(f),"caption":caption,"origin":origin,"sha256":sha(f),"viewport":page.viewport_size})

def component(pw,flags,env):
    b=pw.chromium.launch(executable_path=str(a.chromium),headless=True,args=flags+["--disable-gpu"],env=env)
    report["browser"]=b.version
    q=b.new_page(viewport={"width":1060,"height":905},has_touch=True,device_scale_factor=1)
    d=config(q)
    js=(src/"themis.js").read_text()+"\n"+re.sub(r"\Aimport\s*\{[\s\S]*?\}\s*from\s*['\"][^'\"]+['\"];\s*","",(src/"index.js").read_text(),count=1)
    q.set_content('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><main id="app"></main><script type="module">'+js+'''
           syncEdmundsThermalObservation(document.getElementById('app'),'gargantua','gargantua-edmunds',()=>{});</script></html>''')
    entry=q.locator("[data-edm-observation=gargantua-edmunds]");entry.click();d.wait_for(state="visible")
    out=d.locator("[data-edm-readout]")
    def take(name):
        settle(q);snap(q,d,name,"component-capture")
    assert "虚构行星" in d.inner_text()
    take("模型 · 同一荒漠，午后与黎明前冷热反转")
    change(d,"thermal");d.locator("[data-edm-time='15']").click()
    take("模型热像 · 15:00 沙丘比裸岩暖")
    d.locator("[data-edm-time='4']").click();d.locator("[data-edm-site=rock]").click()
    take("模型热像 · 04:00 裸岩滞后散热")
    d.locator("[data-edm-time='21']").click()
    take("模型热像 · 21:00 入夜过渡")
    before=out.inner_text()
    d.locator("[data-edm-dust]").fill("85");settle(q);assert out.inner_text()!=before
    take("模型热像 · 增加尘盖后裸岩留热变弱")
    d.locator("[data-edm-dust]").fill("0");change(d,"inertia");d.locator("[data-edm-site=fan]").click()
    take("模型热惯量 · 模拟裸岩、风沙和碎屑坡脚")
    change(d,"terrain");d.locator("[data-edm-hour]").fill("8")
    cv=d.locator("canvas.edm-map");r=cv.bounding_box()
    cv.click(position={"x":r["width"]*.57,"y":r["height"]*.42})
    settle(q);assert "自由取样" in out.inner_text()
    take("程序地貌 · 斜照风成砂纹与沟谷取样")
    change(d,"mars");photo(q,d)
    take("真实火星 · Mars Odyssey 同一峡谷昼夜实测")
    q.keyboard.press("Escape");d.wait_for(state="detached");assert entry.evaluate("e=>e===document.activeElement")
    q.set_viewport_size({"width":390,"height":844})
    entry.tap();change(d,"thermal",True)
    t=d.locator("[data-edm-hour]");t.focus();q.keyboard.press("Home")
    assert t.input_value()=="0";q.keyboard.press("End");assert t.input_value()=="24"
    t.fill("23.25");assert d.evaluate("e=>e.scrollWidth<=e.clientWidth")
    take("390×844 触屏模拟 · 深夜取样与曲线")
    d.locator("[data-edm-close]").tap();d.wait_for(state="detached")
    assert len(report["frames"])==len({f["sha256"] for f in report["frames"]})==9
    report["component"]={"isolated":True,"mobile_horizontal_overflow_px":0}
    sheet();save();b.close()
    print("EDMUNDS 9 exact component states PASS",flush=True)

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
        q.locator("[data-warp-mode=interstellar][data-warp-id=gargantua]").click()
        q.wait_for_function("""document.querySelector('[data-view=solar][aria-pressed=true]') &&
          document.querySelector('#location').textContent.includes('卡冈图雅') &&
          document.querySelector('#atlas-warp-banner').hidden""",timeout=115000)
        print("EDMUNDS native Gargantua system reached",flush=True)
        q.keyboard.press("g")
        target=q.locator("[data-warp-mode=intra][data-warp-id=gargantua-edmunds]")
        n["menu"]=target.inner_text();assert "埃德蒙兹" in n["menu"]
        target.click()
        entry=q.locator("[data-edm-observation=gargantua-edmunds]")
        entry.wait_for(state="visible",timeout=105000)
        assert entry.count()==1
        n["entry"]=True;save()
        print("EDMUNDS native exact near orbit reached",flush=True)
        entry.click(force=True);d.wait_for(state="visible")
        assert "虚构行星" in d.inner_text()
        out=d.locator("[data-edm-readout]");settle(q);n["day_night_before"]=out.inner_text()
        d.locator("[data-edm-time='21']").click(force=True);settle(q)
        n["day_night_after"]=out.inner_text()
        assert "04:00" in n["day_night_before"] and "21:00" in n["day_night_after"]
        d.locator("[data-edm-site=rock]").click(force=True)
        d.locator("[data-edm-dust]").fill("47")
        settle(q);n["model_readout"]=out.inner_text();assert "裸岩台地" in n["model_readout"]
        q.evaluate("window.__edmFreezeForEvidence(true)")
        try:
            q.wait_for_timeout(330)
            snap(q,d,"游戏实机 · 埃德蒙兹近轨原生昼夜观测窗口","game-capture",28000)
        finally:
            q.evaluate("window.__edmFreezeForEvidence(false)")
        n["visual"]=True;n["capture_method"]="native near-orbit dialog, paused animation only while capturing";save()
        change(d,"mars");photo(q,d);n["observed_label"]=d.inner_text();n["observation"]=True
        q.keyboard.press("Escape");d.wait_for(state="detached")
        entry.click(force=True);d.wait_for(state="visible")
        assert d.locator("[data-edm-hour]").input_value()=="4" and d.locator("[data-edm-dust]").input_value()=="0"
        d.locator("[data-edm-close]").click(force=True);d.wait_for(state="detached")
        q.keyboard.press("x");entry.wait_for(state="detached",timeout=45000)
        n["return"]=True
        print("EDMUNDS native observation, capture and exit PASS",flush=True)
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
