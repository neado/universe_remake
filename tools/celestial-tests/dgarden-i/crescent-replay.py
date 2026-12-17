"""Replay the packaged Aurelia-D route using player controls. Never imports a preview.

Use an isolated --out (must not exist). Requires Python 3, Playwright, Pillow,
a CJK font and a Chromium executable. Pair with tools/celestial-native-proof.mjs.
"""
import argparse
import base64
import hashlib
import json
import re
import shutil
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageStat
from playwright.sync_api import sync_playwright, expect

TARGET, ROUTE = "dgarden-i", "atlas-orbit:dgarden-i"
PARENT, SYSTEM = "dyson-garden", "dyson-horizon"
WIDTH, HEIGHT = 960, 640
ROI = (385, 152, 730, 425)  # centered on the first aligned site before A/B
KEYS = ("atlas-drift.html", "explore/atlas-explore.html")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--freeze", required=True, type=Path)
parser.add_argument("--source-commit", required=True)
parser.add_argument("--out", required=True, type=Path)
parser.add_argument("--chromium", default="/usr/bin/chromium")
parser.add_argument("--font", default="/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc")
a = parser.parse_args()
if not re.fullmatch(r"[0-9a-f]{40}(?:[0-9a-f]{24})?", a.source_commit):
    parser.error("Provide the exact commit ID used to build the products")
if not __debug__:
    raise RuntimeError("Do not disable assertions")
out = a.out.resolve()
out.mkdir(exist_ok=False, parents=True)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def artifact(name):
    return {"file": name, "sha256": sha((out / name).read_bytes())}


def dump(name, obj):
    (out / name).write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return artifact(name)


products = {}
for key in KEYS:
    name = "products/" + key
    (out / name).parent.mkdir(exist_ok=True, parents=True)
    shutil.copyfile(a.freeze / key, out / name)
    products[key] = artifact(name)
build = sha("".join(key + " " + products[key]["sha256"] + "\n" for key in KEYS).encode())
frames = []
trial = {
    "id": TARGET, "route": ROUTE, "kind": "flight-scene", "build": build,
    "sourceCommit": a.source_commit, "products": products,
    "source": {
        "dispatch": "src/main.js / syncAureliaDOrbit, canvas pointer dispatcher and KeyW/KeyD movement",
        "scene": "src/scene.js / exact dgarden-i -> makeAureliaDNativeGlobe on grandOrbit.primary",
        "input": "src/celestial-observers/dgarden-i/bridge.mjs / native uMode, uLight and surface rays",
        "geometry": "src/celestial-observers/dgarden-i/{observer.mjs,terrain.mjs} / vertex terrain displacement and fragment lighting",
    },
    "scope": "Fictional moon and modeled color and light. Desktop software WebGL, not hardware performance. Native entrance reuses the copper crescent preset bearings; exact standalone preview framing is not asserted. No new landing or prewarm test.",
    "startedAtUTC": datetime.now(timezone.utc).isoformat(),
    "errors": [], "steps": [], "trials": {},
}


def step(action, **details):
    trial["steps"].append({"action": action, **details})
    dump("flight.json", trial)
    print(action, flush=True)


def raw_frame(page, name):
    page.evaluate("() => new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")
    png = cdp.send("Page.captureScreenshot", {"fromSurface": True, "format": "png",
                                            "captureBeyondViewport": False, "optimizeForSpeed": True})
    (out / name).write_bytes(base64.b64decode(png["data"]))
    with Image.open(out / name) as f:
        assert f.format == "PNG" and f.size == (WIDTH, HEIGHT)
    return artifact(name)


def capture(page, caption):
    name = f"{len(frames)+1:02}.png"
    entry = raw_frame(page, name)
    assert all(other["sha256"] != entry["sha256"] for other in frames)
    frames.append({**entry, "caption": caption, "route": ROUTE, "build": build,
                   "origin": "game-capture", "captureScope": "viewport", "viewport": [WIDTH, HEIGHT]})
    step("capture " + name, caption=caption, sha256=entry["sha256"])
    return name


def compare(left, right):
    # Only the *metrics* use a crop. The full original viewports are retained.
    def region(name):
        with Image.open(out / name) as frame:
            return frame.convert("RGB").crop(ROI)
    x, y = region(left), region(right)
    delta = ImageChops.difference(x, y)
    r, g, b = delta.split()
    hist = ImageChops.lighter(r, ImageChops.lighter(g, b)).histogram()
    # Compute image deltas without asserting exact animation phase.
    def chroma(img):
        red, green, blue = ImageStat.Stat(img).mean
        return red - blue
    return {"left": left, "right": right, "roiPixelsLTRB": ROI, "channel": "main-renderer",
            "meanRedMinusBlue": [chroma(x), chroma(y)], "chromaDelta": abs(chroma(x) - chroma(y)),
            "metric": "SHA-256 of row-major RGB8 in identical ROI; share where max abs RGB delta >=16",
            "before": sha(x.tobytes()), "after": sha(y.tobytes()),
            "changedShare": sum(hist[16:]) / sum(hist),
            "meanMaxDelta": sum(i * x for i, x in enumerate(hist)) / sum(hist)}


def make_sheet():
    cols, cw, ch = 2, 510, 382
    rows = (len(frames) + cols - 1) // cols
    sheet = Image.new("RGB", (cols*cw+34, rows*ch+165), "#070e1a")
    draw = ImageDraw.Draw(sheet)
    head, small, body = [ImageFont.truetype(a.font, n, index=2 if a.font.endswith(".ttc") else 0) for n in (42, 14, 19)]
    draw.text((30, 15), "AURELIA-D   /   白冠撞击盆地", font=head, fill="#f4e0bd")
    draw.text((32, 88), f"ATLAS  ·  飞行主景   /   虚构卫星   /   G → 戴森阵列 → G → Aurelia-D   /   {WIDTH} × {HEIGHT}   /   {build[:20]}",
              font=small, fill="#a6c7d8")
    for i, item in enumerate(frames):
        x, y = 26+cw*(i%cols), 143+ch*(i//cols)
        with Image.open(out / item["file"]) as native:
            thumb = native.resize((480, 320), Image.Resampling.LANCZOS)
            sheet.paste(thumb, (x, y))
        draw.text((x+2, y+331), f"{i+1:02d}", font=body, fill="#70c8cb")
        draw.text((x+56, y+331), item["caption"], font=body, fill="#efe3cc")
    name = "aurelia-d-native.png"
    sheet.save(out / name)
    return artifact(name)


def replay(page):
    global ROI
    gate = page.locator("[data-dg-orbit=dgarden-i]")
    output = gate.locator("output")
    reticle = page.locator("[data-dg-reticle]")
    meta = page.locator("#mission-meta")
    app = page.locator("#app")
    keys = page.keyboard
    tests = trial["trials"]

    def focus():
        f = page.evaluate("""() => {
          const e=document.activeElement;
          return {tag:e?.tagName, dataset:{...e?.dataset}, document:document.hasFocus(),
             connected:!!e?.isConnected, visible:e===document.body ||
                (!!e?.getClientRects().length && getComputedStyle(e).visibility==='visible') };
        }""")
        assert f["visible"] and f["connected"] and f["document"], f
        return f

    def warp(id, mode="intra"):
        keys.press("g")
        item = page.locator(f'[data-warp-mode="{mode}"][data-warp-id="{id}"]')
        expect(item).to_be_visible()
        label = item.inner_text()
        item.click()
        screen = "#app.flight-mode" if mode == "intra" else '[data-view=solar][aria-pressed=true]'
        page.wait_for_function("""screen => document.querySelector(screen) &&
            document.querySelector('#atlas-warp-banner').hidden &&
            document.querySelector('#atlas-warp-popover').hidden""", arg=screen, timeout=150000)
        step("G → " + id, label=label, location=page.locator("#location").inner_text(), focus=focus())
        return label

    def leave(moon=None, parent=PARENT):
        keys.press("x")
        expect(gate).to_have_count(0)
        expect(reticle).to_have_count(0)
        expect(app).to_have_class(re.compile("solar-mode"))
        if moon:
            expect(page.locator(f"[data-moon={moon}]")).to_have_attribute("aria-pressed","true")
        expect(page.locator(f"[data-system-planet={parent}]")).to_have_attribute("aria-pressed","true")
        result = {"parent":parent, "moon":moon, "focus":focus(), "location":page.locator("#location").inner_text()}
        step("X → " + (moon or parent), **result)
        return result

    def default():
        assert "Aurelia-D" in warp(TARGET)
        expect(gate).to_be_visible()
        expect(page.locator("#location")).to_contain_text("Aurelia-D")
        expect(gate.locator("[data-dg-mode=natural]")).to_have_attribute("aria-pressed","true")
        expect(gate.locator("[data-dg-site][aria-pressed=true]")).to_have_count(0)
        expect(output).to_contain_text("0/4")
        expect(reticle).to_be_hidden()
        expect(meta).to_contain_text("速度 0")
        return {"focus":focus(), "readout":output.inner_text(), "flight":meta.inner_text(),
                "shader":gpu(0)}

    def choose(which, value):
        control=gate.locator(f'[data-dg-{which}="{value}"]')
        control.click()
        expect(control).to_have_attribute("aria-pressed","true")
        expect(control).to_be_focused()
        step(f"{which}={value}", focus=focus(), readout=output.inner_text())

    def reticle_center():
        expect(reticle).to_be_visible()
        spot=reticle.bounding_box()
        assert spot
        return [round(spot["x"]+spot["width"]/2),round(spot["y"]+spot["height"]/2)]

    def sample(count, readout, site, mode):
        x,y=reticle_center()
        assert page.evaluate("({x,y})=>document.elementFromPoint(x,y)?.id==='scene'",{"x":x,"y":y}), (x,y)
        page.mouse.click(x,y)
        expect(gate).to_contain_text("已记录 " + readout)
        expect(output).to_contain_text(f"{count}/4")
        data={"x":x, "y":y, "site":site, "mode":mode, "status":output.inner_text(), "readout":readout}
        step(f"canvas click → {site}/{mode}", **data)
        return data

    def gpu(mode):
        seq=page.evaluate("() => window.__aureliaDrawProbe.arm()")
        result=page.wait_for_function("seq => window.__aureliaDrawProbe.get(seq)",arg=seq,timeout=50000).json_value()
        assert result["mode"] == mode and result["elements"] > 3000, result
        assert abs(sum(x*x for x in result["light"])-1)<.005, result
        return result

    def hud(show):
        keys.press("u")
        if show:
            expect(gate).to_be_visible()
            expect(app).not_to_have_class(re.compile("hud-hidden"))
        else:
            expect(gate).to_be_hidden()
            expect(app).to_have_class(re.compile("hud-hidden"))

    def clean(caption, mode=None):
        hud(False)
        render = gpu(mode) if mode is not None else None
        name = capture(page, caption)
        hud(True)
        return (name,render)

    atlas = out / products[KEYS[0]]["file"]
    page.goto(atlas.as_uri() + "#galaxy", wait_until="load", timeout=150000)
    expect(page.locator("#scene")).to_be_visible()
    keys.press("Escape")
    settings=page.locator("#settings-overlay")
    expect(settings).to_be_visible()
    quality=settings.locator("[data-quality=balanced]")
    quality.click()
    expect(quality).to_have_attribute("aria-pressed","true")
    motion=settings.locator("#setting-reduced-motion")
    if not motion.is_checked():
        motion.check()
    settings.locator('[data-action="close-settings"]').click()
    expect(settings).to_be_hidden()
    trial["quality"]="balanced (player settings)"
    step("Settings → 流畅 and reduced motion")
    warp(SYSTEM, "interstellar")
    tests["entry"]=default()
    tests["disclosure"]=gate.locator("small").inner_text()
    assert "虚构卫星" in tests["disclosure"] and "不是实测" in tests["disclosure"]
    capture(page, "近轨入口 · 虚构说明和零采样")
    ROI=(390,135,690,445)
    copper,copper_draw=clean("铜色弯月 · 默认原生飞行构图",0)
    choose("light","crescent-rake")
    rake,rake_draw=clean("铜色弯月 · 固定机位补光对照",0)
    tests["crescent"]=compare(copper,rake)
    tests["crescentDraw"]={"before":copper_draw,"after":rake_draw}
    assert tests["crescent"]["changedShare"]>.08,tests["crescent"]
    assert copper_draw["elements"] == rake_draw["elements"]
    for key in ("model","view","projection"):
        assert max(abs(a-b) for a,b in zip(copper_draw[key],rake_draw[key]))<1e-4, key
    assert copper_draw["light"] != rake_draw["light"]
    toggle=gate.locator('[data-dg-light="crescent-rake"]')
    toggle.click()
    expect(toggle).to_have_attribute("aria-pressed","false")
    assert gpu(0)["light"]==copper_draw["light"]
    choose("site","bright-crown")
    x,y=reticle_center()
    half_x,half_y=124,94
    ROI=(max(0,x-half_x),max(0,y-half_y),min(WIDTH,x+half_x),min(HEIGHT,y+half_y))
    assert ROI[2]-ROI[0]>=173 and ROI[3]-ROI[1]>=145, ROI
    tests["samples"]=[sample(1,"白冠峰 / 自然色","bright-crown","natural")]
    tests["repeatSample"]=sample(1,"白冠峰 / 自然色","bright-crown","natural")
    choose("site","bright-crown")
    natural, n_draw=clean("白冠峰 · 同一视点的自然色",0)
    choose("mode","relief")
    tests["samples"].append(sample(2,"白冠峰 / 斜照","bright-crown","relief"))
    choose("site","bright-crown")
    r_pos=reticle_center()
    assert abs(x-r_pos[0])<=4 and abs(y-r_pos[1])<=4, ([x,y],r_pos)
    relief,r_draw=clean("白冠峰 · 同一视点的掠射光",1)
    tests["material"]=compare(natural,relief)
    tests["drawing"]={"natural":n_draw,"relief":r_draw,"reticleCenters":[[x,y],r_pos]}
    def same_pose(other):
        assert n_draw["elements"]==other["elements"]
        changes={key:max(abs(v-w) for v,w in zip(n_draw[key],other[key])) for key in ("model","view","projection")}
        assert changes["view"]<1e-4 and changes["projection"]<1e-4, changes
        # Natural grand-orbit auto-spin is not disabled or altered by the harness.
        assert changes["model"]<.018, changes
        return changes
    tests["drawing"]["reliefMatrixDelta"]=same_pose(r_draw)
    assert sum((v-w)**2 for v,w in zip(n_draw["light"],r_draw["light"]))>.06
    assert tests["material"]["changedShare"]>.08,tests["material"]
    choose("site","south-terrace")
    tests["samples"].append(sample(3,"南侧重叠台地 / 斜照","south-terrace","relief"))
    capture(page,"南侧重叠台地 · 实点第 3 项")
    choose("mode","ejecta")
    choose("site","rayed-blanket")
    tests["samples"].append(sample(4,"扇状喷出毯 / 喷出物伪色","rayed-blanket","ejecta"))
    expect(output).to_have_text("4/4 · 本次观测完成")
    tests["ejectaDraw"]=gpu(2)
    assert tests["ejectaDraw"]["light"]==n_draw["light"]
    capture(page,"扇状喷出毯 · 4/4 与伪色")
    choose("site","bright-crown")
    false, f_draw=clean("白冠峰 · 同光照下切换喷出物伪色",2)
    assert f_draw["light"]==n_draw["light"], [f_draw,n_draw]
    tests["drawing"]["ejectaAtCrown"]=f_draw
    tests["drawing"]["ejectaMatrixDelta"]=same_pose(f_draw)
    tests["colorOnly"]=compare(natural,false)
    assert tests["colorOnly"]["changedShare"]>.08, tests["colorOnly"]
    choose("mode","natural")
    choose("site","bright-crown")
    reticle_before=reticle_center()
    hud(False)
    reset_draw=gpu(0)
    repeat=raw_frame(page,"control-natural.png")
    hud(True)
    assert reset_draw["light"]==n_draw["light"]
    tests["repeatNatural"]=compare(natural,repeat["file"])
    assert tests["repeatNatural"]["changedShare"]<tests["material"]["changedShare"]*.35, tests["repeatNatural"]
    tests["beforeMotion"]=meta.inner_text()
    keys.down("w")
    keys.down("d")
    try:
        page.wait_for_function(r"() => /速度 [1-9]/.test(document.querySelector('#mission-meta').textContent)")
    finally:
        keys.up("d")
        keys.up("w")
    tests["afterMotion"]=meta.inner_text()
    assert tests["afterMotion"] != tests["beforeMotion"]
    reticle_after=reticle_center()
    shift=sum((v-w)**2 for v,w in zip(reticle_before,reticle_after))**.5
    assert shift>5, [reticle_before,reticle_after]
    tests["movement"]={"action":"W + D", "projectedSitePixelsBefore":reticle_before,
                       "projectedSitePixelsAfter":reticle_after, "observedPixels":shift}
    capture(page,"W+D 接管 · 飞行速度、目标偏移")
    tests["exit"]=leave(TARGET)
    tests["reentry"]=default()
    assert tests["reentry"]["readout"]==tests["entry"]["readout"]
    assert tests["reentry"]["shader"]["light"]==tests["entry"]["shader"]["light"]
    camera=meta.inner_text()
    keys.press("v")
    expect(meta).not_to_have_text(camera)
    tests["camera"]=[camera,meta.inner_text()]
    capture(page,"G 重开 · 自然色归零后 V 追尾")
    keys.press("v")
    expect(meta).to_have_text(camera)
    tests["secondExit"]=leave(TARGET)
    for id,moon,parent in ((PARENT,None,PARENT),("dice-i","dice-i","dyson-ice-outpost")):
        label=warp(id)
        expect(gate).to_have_count(0)
        expect(reticle).to_have_count(0)
        expect(page.locator("[data-dg-mode]")).to_have_count(0)
        # Independent shader query: no Aurelia draw observed in three actual frames.
        seq=page.evaluate("() => window.__aureliaDrawProbe.arm()")
        page.evaluate("""() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve(true)))))""")
        assert page.evaluate("seq=>window.__aureliaDrawProbe.get(seq)",seq) is None
        tests[id]={"label":label,"exit":leave(moon,parent)}

with sync_playwright() as engine:
    expect.set_options(timeout=40000)
    browser = engine.chromium.launch(executable_path=a.chromium, args=[
        "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"
    ])
    page = browser.new_page(viewport={"width": WIDTH, "height": HEIGHT}, device_scale_factor=1,
                            reduced_motion="reduce", locale="zh-CN")
    cdp = page.context.new_cdp_session(page)
    page.set_default_timeout(90000)
    page.add_init_script("\n(() => {\n  \"use strict\";\n  // Observation only. Do not write any WebGL uniform or game state.\n  const shaders = new WeakSet(), programs = new WeakSet(), current = new WeakMap();\n  const getLocations = new WeakMap();\n  let next = 0, requested=0, last=null;\n  Object.defineProperty(window, \"__aureliaDrawProbe\", {value:Object.freeze({\n    arm(){ requested=++next; return requested; },\n    get(seq){ return last?.seq===seq ? last : null; },\n  })});\n  const wrap=(p,name,callback)=>{\n    const original=p[name]; if (typeof original !== \"function\") return;\n    Object.defineProperty(p,name,{configurable:true,writable:true,value:function(...args) {\n      const result=Reflect.apply(original,this,args);\n      callback(this,args);\n      return result;\n    }});\n  };\n  for(const proto of [window.WebGL2RenderingContext?.prototype,window.WebGLRenderingContext?.prototype]) {\n    if(!proto) continue;\n    wrap(proto,\"shaderSource\", (_, [shader, text]) => {\n      if(text.includes(\"vec3 shadeAureliaD\")&&text.includes(\"uniform int uMode\")&&text.includes(\"dgWorld\"))\n        shaders.add(shader);\n    });\n    wrap(proto,\"attachShader\", (_, [program, shader]) => { if(shaders.has(shader)) programs.add(program) });\n    wrap(proto,\"useProgram\", (gl,[program]) => { current.set(gl,program) });\n    for(const draw of [\"drawElements\",\"drawArrays\",\"drawElementsInstanced\",\"drawArraysInstanced\"]) {\n      wrap(proto,draw,(gl,args)=>{\n        if(!requested || gl.canvas?.id!==\"scene\") return;\n        const program=current.get(gl); if(!programs.has(program)) return;\n        let loc=getLocations.get(program);\n        if(!loc) {\n          loc=[\"uMode\",\"uLight\",\"uTerrain\",\"modelMatrix\",\"viewMatrix\",\"projectionMatrix\"].map(key=>gl.getUniformLocation(program,key));\n          if(loc.some(x=>x===null))return;\n          getLocations.set(program,loc);\n        }\n        const seq=requested;requested=0;\n        last={seq, draw, elements:args[1], mode:gl.getUniform(program,loc[0]),\n             light:Array.from(gl.getUniform(program,loc[1])), texture:gl.getUniform(program,loc[2]),\n             model:Array.from(gl.getUniform(program,loc[3])), view:Array.from(gl.getUniform(program,loc[4])),\n             projection:Array.from(gl.getUniform(program,loc[5]))};\n      })\n    }\n  }\n})();")
    page.route(re.compile("^https?://"), lambda route: route.abort())
    page.on("pageerror", lambda err: trial["errors"].append(str(err)))
    page.on("console", lambda msg: trial["errors"].append(msg.text) if any(s in msg.text for s in (
        "GL_INVALID", "CONTEXT_LOST", "Shader Error", "VALIDATE_STATUS", "frame stopped safely")) else None)
    trial["browser"] = browser.version
    trial["viewport"] = [WIDTH, HEIGHT]
    trial["motion"] = "reduced"
    try:
        replay(page)
        assert not trial["errors"], trial["errors"]
        assert len(frames) == 10
    except BaseException as failure:
        trial["failure"] = str(failure)
        dump("flight.json", trial)
        if not page.is_closed():
            page.screenshot(path=out / "diagnostic.png", timeout=25000)
        raise
    finally:
        browser.close()

# Assemble a native proof only for a completed trial. Keep diagnostic frames
# separate from the eight originals. Never turn a partial recording into a pass.
for key, record in products.items():
    assert record == artifact(record["file"])
tests = trial["trials"]
trial["endedAtUTC"] = datetime.now(timezone.utc).isoformat()
report = dump("flight.json", trial)
change = {k: tests["crescent"][k] for k in ("before", "after", "channel")}
change["action"] = "铜色弯月 → 补光对照，只有 uLight 改变；GPU 几何、材质模式和模型/视图/投影矩阵不变，区域 RGB8 像素差见 flight.json。"
proof = {
    "schema": "ATLAS-NATIVE-PROOF v1", "id": TARGET, "sourceCommit": a.source_commit,
    "build": build, "products": products, "frames": frames, "sheet": make_sheet(),
    "routes": {ROUTE: {
        "kind": "flight-scene", "report": report, "change": change,
        "entry": "atlas-drift.html#galaxy → G → 戴森阵列 → G → Aurelia-D; four actual ray-sampled observations, flight takeover and V",
        "exit": "X after movement → selected dyson-garden / dgarden-i; Aurelia controls and reticle removed.",
        "reset": "G → Aurelia-D → " + tests["reentry"]["readout"] + "; speed zero; natural shader and no selected site; 08 captures chase after these checks.",
        "neighbor": "G → dyson-garden, X, G → dice-i, X: no Aurelia panel, modes, reticle or observed shader draw.",
        "focus": "Native clicked controls retain focus; X → " + tests["exit"]["focus"]["tag"] +
                 ". Re-entry via keyboard G verified; flight.json includes activeElement records.",
    }},
}
dump("native-proof.json", proof)
print(json.dumps({"id": TARGET, "build": build, "changed": tests["material"],
                  "motion": tests["afterMotion"], "reset": tests["reentry"], "motion_pixels": tests["movement"]}, ensure_ascii=False))
