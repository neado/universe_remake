"""Nine source-matched instrument views plus actual Atlas close-orbit route."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright
import json, os, re

cli=ArgumentParser()
cli.add_argument("--freeze",type=Path,required=True)
cli.add_argument("--chromium",type=Path,required=True)
cli.add_argument("--output",type=Path,required=True)
cli.add_argument("--native-only",action="store_true")
cli.add_argument("--prior-report",type=Path)
cli.add_argument("--pause-for-native-shot",action="store_true")
args=cli.parse_args()
source=args.freeze/"source"/"src"/"celestial-observers"/"alpha-cen-ab"
arg_atlas=args.freeze/"atlas-drift.html"
arg_explore=args.freeze/"explore"/"atlas-explore.html"
sha=lambda p:sha256(p.read_bytes()).hexdigest()
args.output.mkdir(parents=True,exist_ok=True)
capture=args.output/"capture-report.json"
base={"id":"alpha-cen-ab","atlas_sha256":sha(arg_atlas),"explore_sha256":sha(arg_explore),
      "module_sha256":sha(source/"index.js"),"image_module_sha256":sha(source/"galileo-jupiter.js"),
      "frames":[],"errors":[],"webgl_errors":[]}
report=base
if args.native_only:
    report=json.loads((args.prior_report or capture).read_text())
    for key in ("atlas_sha256","explore_sha256","module_sha256","image_module_sha256"):
        assert report[key]==base[key],key
    report["frames"]=[f for f in report["frames"] if f["origin"]=="component-capture"]

def save():
    capture.write_text(json.dumps(report,ensure_ascii=False,indent=2))

def assemble():
    tiles=report["frames"]
    cols=3
    rows=(len(tiles)+cols-1)//cols
    image=Image.new("RGB",(2550,115+675*rows),"#0d1728")
    g=ImageDraw.Draw(image)
    face="/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
    title=ImageFont.truetype(face,35); small=ImageFont.truetype(face,23)
    g.text((35,14),"Cen 外轨气巨星 · 云隙与深层热窗   /   ATLAS DRIFT",font=title,fill="#ebf4ff")
    g.text((35,65),"虚构天体 · 独立科学仪器状态、真实木星参照；飞行入口单独标明",font=small,fill="#b8cef2")
    for i, tile in enumerate(tiles):
        x,y=24+(i%cols)*841,113+(i//cols)*675
        g.rounded_rectangle((x,y,x+822,y+656),12,fill="#071122")
        with Image.open(tile["file"]) as view:
            view.thumbnail((807,607),Image.Resampling.LANCZOS)
            image.paste(view,(x+(822-view.width)//2,y+(618-view.height)//2))
        g.text((x+13,y+616),f"{1+i:02}  {tile['caption']}",font=small,fill="#ffe3b5")
    out=args.output/"alpha-cen-ab-sheet.jpg"
    image.save(out,quality=93,subsampling=0)
    report["sheet"]={"file":str(out),"sha256":sha(out)}

def config(page):
    page.set_default_timeout(60000)
    page.on("pageerror",lambda e:report["errors"].append(str(e)))
    page.on("console",lambda m:report["webgl_errors"].append(m.text) if any(q in m.text for q in ("Shader Error","CONTEXT_LOST","GL_INVALID","VALIDATE_STATUS")) else None)
    page.route("https://**/*",lambda r:r.abort())
    page.route("http://**/*",lambda r:r.abort())
    return page.locator("dialog.acen-panel")

def capture_frame(page,kind,caption,dialog=None,timeout=35000):
    f=args.output/f"{1+len(report['frames']):02}.png"
    (dialog or page).screenshot(path=f,timeout=timeout,animations="disabled")
    report["frames"].append({"file":str(f),"caption":caption,"sha256":sha(f),"origin":kind,
        "viewport":page.viewport_size})

def frames_settle(page):
    page.evaluate("() => new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))")

def mode(dialog,name,touch=False):
    tab=dialog.locator(f"[data-acen-mode={name}]")
    (tab.tap if touch else tab.click)()
    assert tab.get_attribute("aria-pressed")=="true"

def photo(page,dialog):
    page.wait_for_function("document.querySelector('.acen-photo')?.naturalWidth===960 && document.querySelector('.acen-photo')?.naturalHeight===438")
    text=dialog.locator("[data-acen-reference]").inner_text()
    assert "NASA/JPL-Caltech" in text and "1996 年" in text and "不是本图的第三波段" in text

def component(pw,flags,env):
    browser=pw.chromium.launch(executable_path=str(args.chromium),headless=True,args=flags+["--disable-gpu"],env=env)
    report["browser"]=browser.version
    p=browser.new_page(viewport={"width":1090,"height":820},has_touch=True,device_scale_factor=1)
    d=config(p)
    js=(source/"galileo-jupiter.js").read_text()+"\n"+re.sub(r"\Aimport\s*\{[\s\S]*?\}\s*from\s*['\"][^'\"]+['\"];\s*","",(source/"index.js").read_text(),count=1)
    p.set_content('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><main id="app"></main><script type="module">'+js+'''
        syncAlphaCenOuterObservation(document.getElementById('app'),'alpha-centauri','alpha-cen-ab',()=>{});</script></html>''')
    launch=p.locator("[data-acen-observation=alpha-cen-ab]")
    launch.click()
    d.wait_for(state="visible")
    note=d.locator("[data-acen-readout]")
    def shot(caption):
        frames_settle(p)
        capture_frame(p,"component-capture",caption,d)
    assert "虚构气巨星" in d.inner_text()
    shot("模型 · 可见反射中北赤道云隙偏暗")
    mode(d,"methane");d.locator("[data-acen-probe=bank]").click()
    shot("模型 · 886 nm 下北部较高云层较亮")
    mode(d,"thermal");d.locator("[data-acen-probe=gap]").click()
    shot("模型 · 4.7 μm 同一云隙透出深层热辐射")
    before=note.inner_text()
    d.locator("[data-acen-opacity]").fill("210")
    frames_settle(p);assert note.inner_text()!=before
    shot("模型 · 加厚云层，同一位置热信号减弱")
    d.locator("[data-acen-opacity]").fill("100")
    mode(d,"compare");d.locator("[data-acen-split]").fill("44")
    shot("模型 · 同位反射暗处与热窗亮处")
    d.locator("[data-acen-meridian]").fill("75");d.locator("[data-acen-probe=storm]").click()
    shot("模型 · 旋转盘面追踪同一南部涡流")
    canvas=d.locator("canvas");r=canvas.bounding_box()
    canvas.click(position={"x":r["width"]*.56,"y":r["height"]*.46})
    frames_settle(p);assert "自由取样" in note.inner_text()
    d.locator("[data-acen-split]").fill("68")
    shot("模型 · 自由取样与新分界，仍用同一云场")
    mode(d,"actual");photo(p,d)
    shot("真实木星 · 伽利略号实测两个甲烷反射波段")
    p.keyboard.press("Escape");d.wait_for(state="detached")
    assert launch.evaluate("e=>e===document.activeElement")
    p.set_viewport_size({"width":390,"height":844})
    launch.tap();mode(d,"methane",True)
    m=d.locator("[data-acen-meridian]");m.focus();p.keyboard.press("Home")
    assert m.input_value()=="-120"
    m.fill("-82");assert d.evaluate("e=>e.scrollWidth<=e.clientWidth")
    shot("390×844 模拟触屏 · 另一经线的高空云带")
    d.locator("[data-acen-close]").tap();d.wait_for(state="detached")
    assert len(report["frames"])==len({f["sha256"] for f in report["frames"]})==9
    report["component"]={"isolated":True,"mobile_horizontal_overflow_px":0}
    assemble();save();browser.close()
    print("ACEN component nine states PASS",flush=True)

def native(pw,flags,env):
    all_flags=flags+["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"]
    b=pw.chromium.launch(executable_path=str(args.chromium),headless=True,args=all_flags,env=env)
    p=b.new_page(viewport={"width":860,"height":650 if args.pause_for_native_shot else 720},reduced_motion="reduce",device_scale_factor=1)
    d=config(p);e={"quality":"low","reduced_motion":True}
    report["native"]=e
    if args.pause_for_native_shot:
        p.add_init_script("""(() => {
          const request=window.requestAnimationFrame.bind(window);
          const pending=[]; let paused=false;
          window.requestAnimationFrame=callback=>request(ts=>paused?pending.push(callback):callback(ts));
          window.__atlasProofFreezeFrame=value=>{
            paused=!!value;
            if(!paused)for(const callback of pending.splice(0))request(callback);
            return paused;
          };
        })()""")
    def native_frame(caption,dialog=None):
        if not args.pause_for_native_shot:
            capture_frame(p,"game-capture",caption,dialog)
            return
        p.evaluate("window.__atlasProofFreezeFrame(true)")
        try:
            p.wait_for_timeout(300)
            capture_frame(p,"game-capture",caption,dialog,12000)
            e["viewport_capture_method"]="production viewport, requestAnimationFrame paused after UI settled"
        finally:
            p.evaluate("window.__atlasProofFreezeFrame(false)")
    try:
        p.goto(arg_atlas.resolve().as_uri()+"#galaxy",wait_until="load",timeout=115000)
        p.wait_for_timeout(600)
        p.evaluate('document.querySelector("[data-quality=low]")?.click()')
        p.keyboard.press("g")
        p.locator("[data-warp-mode=interstellar][data-warp-id=alpha-centauri]").click()
        p.wait_for_function("""document.querySelector('[data-view=solar][aria-pressed=true]') &&
          document.querySelector('#location').textContent.includes('半人马座') &&
          document.querySelector('#atlas-warp-banner').hidden""",timeout=115000)
        print("ACEN actual system reached",flush=True)
        p.keyboard.press("g")
        entry=p.locator("[data-warp-mode=intra][data-warp-id=alpha-cen-ab]")
        e["menu"]=entry.inner_text()
        assert "气巨星 · 虚构" in e["menu"]
        entry.click()
        launch=p.locator("[data-acen-observation=alpha-cen-ab]")
        launch.wait_for(state="visible",timeout=110000)
        assert not p.locator("[data-binary-observation=alpha-centauri-star]").count()
        e["entry"]=True;e["visual"]=True;save()
        print("ACEN actual giant near orbit reached",flush=True)
        try:
            native_frame("游戏实机 · Cen 虚构气巨星近轨与仪器入口")
        except Exception as image_error:
            e["optional_viewport_capture_failure"]=str(image_error)
        launch.click(force=True);d.wait_for(state="visible")
        mode(d,"thermal");frames_settle(p)
        e["thermal_before"]=d.locator("[data-acen-readout]").inner_text()
        d.locator("[data-acen-opacity]").fill("200")
        frames_settle(p)
        e["thermal_after"]=d.locator("[data-acen-readout]").inner_text()
        assert e["thermal_after"]!=e["thermal_before"] and "热窗" in e["thermal_after"]
        mode(d,"actual");photo(p,d)
        e["model_label"]=d.inner_text();e["observation"]=True;save()
        if args.pause_for_native_shot and not any(f["origin"]=="game-capture" for f in report["frames"]):
            mode(d,"compare");frames_settle(p)
            try:
                native_frame("游戏实机 · 已进入近轨后打开的原生同位热窗",d)
            except Exception as err:
                e["optional_dialog_capture_failure"]=str(err)
        p.keyboard.press("Escape");d.wait_for(state="detached")
        launch.click(force=True)
        assert d.locator("[data-acen-mode=visible]").get_attribute("aria-pressed")=="true"
        d.locator("[data-acen-close]").click(force=True);d.wait_for(state="detached")
        p.keyboard.press("x");launch.wait_for(state="detached",timeout=50000)
        e["return"]=True
        print("ACEN Atlas native PASS",flush=True)
    except Exception as error:
        e["failure"]=str(error);raise
    finally:
        assemble();save();b.close()

with sync_playwright() as p:
    f=["--no-sandbox","--no-zygote","--disable-dev-shm-usage"]
    env={**os.environ,"LD_LIBRARY_PATH":str(args.chromium.parent)}
    if not args.native_only:component(p,f,env)
    native(p,f,env)
assert not report["errors"] and not report["webgl_errors"],report
