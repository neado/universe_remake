"""Run the packaged ATLAS game using only player controls. Never imports a preview.

Use an isolated --out (must not exist). Requires Python 3, Playwright, Pillow,
a CJK font and a Chromium executable. Pair with tools/celestial-native-proof.mjs.
"""
import argparse
import base64
import hashlib
import json
import re
import shutil
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageStat
from playwright.sync_api import sync_playwright, expect

TARGET, ROUTE = "acen-i", "atlas-orbit:acen-i"
WIDTH, HEIGHT = 1280, 820
ROI = (412, 173, 933, 526)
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
        "dispatch": "src/main.js / syncCoordinator73 and orbit KeyW/KeyD movement",
        "scene": "src/scene.js / resolveRigilI -> createRigilOrbitGlobe on grandOrbit.primary",
        "input": "src/celestial-observers/_coordinator73/sync.js / syncInline",
        "geometry": "src/celestial-observers/acen-i/rigil-i.mjs / reliefGeometry, setRigilGeology",
    },
    "scope": "Fictional moon and synthetic reflectance, no physical mineral or angle inference. Desktop software WebGL, not hardware performance.",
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
    # The globe continues to rotate at .0038 rad/s of simulated time, even
    # with reduced motion. A/B/A must restore hue, not an identical noise phase.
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
    cols, cw, ch = 3, 670, 482
    rows = (len(frames) + cols - 1) // cols
    sheet = Image.new("RGB", (cols*cw+34, rows*ch+165), "#070e1a")
    draw = ImageDraw.Draw(sheet)
    head, small, body = [ImageFont.truetype(a.font, n, index=2 if a.font.endswith(".ttc") else 0) for n in (46, 22, 25)]
    draw.text((30, 15), "RIGIL I   /   双翼射纹与断阶盆地", font=head, fill="#f4e0bd")
    draw.text((32, 88), f"ATLAS  ·  飞行主景   /   虚构卫星   /   G → 半人马座 α → G → Rigil I   /   {WIDTH} × {HEIGHT}   /   {build[:20]}",
              font=small, fill="#a6c7d8")
    for i, item in enumerate(frames):
        x, y = 26+cw*(i%cols), 143+ch*(i//cols)
        with Image.open(out / item["file"]) as native:
            thumb = native.resize((640, 410), Image.Resampling.LANCZOS)
            sheet.paste(thumb, (x, y))
        draw.text((x+2, y+421), f"{i+1:02d}", font=body, fill="#70c8cb")
        draw.text((x+56, y+421), item["caption"], font=body, fill="#efe3cc")
    name = "rigil-native.png"
    sheet.save(out / name)
    return artifact(name)


def replay(page):
    gate = page.locator("[data-candidate-orbit=acen-i]")
    readout = gate.locator("[data-candidate-readout]")
    meta = page.locator("#mission-meta")
    app = page.locator("#app")
    keys = page.keyboard
    tests = trial["trials"]

    def focus():
        state = page.evaluate("""() => {
          const e = document.activeElement;
          return {tag:e?.tagName, id:e?.id, dataset:{...e?.dataset},
            connected:!!e?.isConnected, visible:e===document.body || (!!e?.getClientRects().length &&
            getComputedStyle(e).visibility === 'visible'), document:document.hasFocus()};
        }""")
        assert state["connected"] and state["document"] and state["visible"], state
        return state

    def choose(attr, value):
        control = gate.locator(f'[data-{attr}="{value}"]')
        control.click()
        expect(control).to_be_focused()
        if attr != "rigil-basin":
            expect(control).to_have_attribute("aria-pressed", "true")
        step(control.inner_text(), readout=readout.inner_text(), focus=focus())

    def warp(target, mode="intra"):
        keys.press("g")
        item = page.locator(f'[data-warp-mode="{mode}"][data-warp-id="{target}"]')
        expect(item).to_be_visible()
        label = item.inner_text()
        item.click()
        destination = "#app.flight-mode" if mode == "intra" else '[data-view=solar][aria-pressed=true]'
        page.wait_for_function("""selector => document.querySelector(selector) &&
            document.querySelector('#atlas-warp-banner').hidden &&
            document.querySelector('#atlas-warp-popover').hidden""", arg=destination, timeout=150000)
        step("G → " + target, label=label, location=page.locator("#location").inner_text(), focus=focus())
        return label

    def leave(target=TARGET):
        keys.press("x")
        expect(gate).to_have_count(0)
        expect(page.locator(f"[data-moon={target}]")).to_have_attribute("aria-pressed", "true")
        expect(page.locator("[data-system-planet=alpha-cen-ab]")).to_have_attribute("aria-pressed", "true")
        expect(app).to_have_class(re.compile("solar-mode"))
        result = {"moon": target, "parent": "alpha-cen-ab", "focus": focus(),
                  "view": app.get_attribute("class"), "location": page.locator("#location").inner_text()}
        step("X → alpha-cen-ab / " + target, **result)
        return result

    def default():
        assert "Rigil I" in warp(TARGET)
        expect(gate).to_be_visible()
        expect(page.locator("#location")).to_contain_text("Rigil I")
        expect(gate.locator("[data-rigil-mode=natural]")).to_have_attribute("aria-pressed", "true")
        expect(gate.locator("[data-rigil-mode=survey]")).to_have_attribute("aria-pressed", "false")
        expect(readout).to_contain_text("入场朝向 · 自然光")
        expect(gate.locator("[data-candidate-turn]")).to_have_count(6)
        expect(meta).to_contain_text("速度 0")
        return {"focus": focus(), "readout": readout.inner_text(), "flight": meta.inner_text()}

    def hud(show):
        keys.press("u")
        if show:
            expect(gate).to_be_visible()
            expect(app).not_to_have_class(re.compile("hud-hidden"))
        else:
            expect(gate).to_be_hidden()
            expect(app).to_have_class(re.compile("hud-hidden"))

    def clean(caption):
        hud(False)
        image = capture(page, caption)
        hud(True)
        return image

    atlas = out / products[KEYS[0]]["file"]
    page.goto(atlas.as_uri() + "#galaxy", wait_until="load", timeout=150000)
    expect(page.locator("#scene")).to_be_visible()
    trial["quality"] = page.locator("[data-quality][aria-pressed=true]").get_attribute("data-quality")
    warp("alpha-centauri", "interstellar")
    tests["entry"] = default()
    tests["disclosure"] = gate.locator("[data-candidate-disclosure=acen-i]").inner_text()
    assert "虚构卫星" in tests["disclosure"]
    tests["references"] = gate.locator("a").evaluate_all("links=>links.map(link=>link.href)")
    assert len(tests["references"]) == 2
    capture(page, "近轨入口 · 主景控制和虚构说明")
    choose("candidate-turn", "front")
    natural = clean("自然光 · 非对称喷出层与坑底")
    choose("rigil-mode", "survey")
    expect(readout).to_contain_text("青=暗坑底")
    choose("candidate-turn", "front")
    survey = clean("同机位伪彩 · 青色坑底与金色射纹")
    tests["material"] = compare(natural, survey)
    assert tests["material"]["changedShare"] > .08, tests["material"]
    assert tests["material"]["chromaDelta"] > 6, tests["material"]
    choose("rigil-mode", "natural")
    choose("candidate-turn", "front")
    hud(False)
    back = raw_frame(page, "control-natural.png")
    hud(True)
    tests["repeatNatural"] = compare(natural, back["file"])
    assert tests["repeatNatural"]["chromaDelta"] < tests["material"]["chromaDelta"]*.2, tests
    choose("rigil-basin", "1")
    expect(readout).to_contain_text("前景主坑")
    oblique = clean("盆地斜视 · 阶壁、中心脊与塌陷带")
    tests["attitude"] = compare(natural, oblique)
    assert tests["attitude"]["changedShare"] > .08, tests["attitude"]
    choose("rigil-mode", "survey")
    clean("斜视伪彩 · 分辨翼状喷出物")
    choose("rigil-mode", "natural")
    for which, text in (("east", "东转 · 背光山脊和旧坑群"),
                        ("west", "西转 · 射纹向弧面收窄"),
                        ("north", "北斜 · 从上方横越盆地"),
                        ("south", "南斜 · 低角度看层状坡壁"),
                        ("reverse", "背面 · 古撞击地形")):
        choose("candidate-turn", which)
        clean(text)
    choose("candidate-turn", "front")
    camera = meta.inner_text()
    keys.press("v")
    expect(meta).not_to_have_text(camera)
    tests["camera"] = [camera, meta.inner_text()]
    clean("V 切换视角 · 近轨构图对照")
    keys.press("v")
    expect(meta).to_have_text(camera)
    choose("rigil-mode", "survey")
    choose("rigil-basin", "1")
    tests["beforeMotion"] = meta.inner_text()
    keys.down("w")
    keys.down("d")
    try:
        page.wait_for_function(r"() => /速度 [1-9]/.test(document.querySelector('#mission-meta').textContent)")
    finally:
        keys.up("d")
        keys.up("w")
    tests["afterMotion"] = meta.inner_text()
    assert tests["afterMotion"] != tests["beforeMotion"]
    capture(page, "W + D 接管 · 速度与方向变化")
    tests["exit"] = leave()
    tests["reentry"] = default()
    assert tests["reentry"]["readout"] == tests["entry"]["readout"]
    hud(False)
    reset = raw_frame(page, "control-reset.png")
    hud(True)
    tests["resetPixels"] = compare(natural, reset["file"])
    assert tests["resetPixels"]["chromaDelta"] < tests["material"]["chromaDelta"]*.2, tests
    tests["secondExit"] = leave()
    for neighbor in ("acen-ii", "acen-iii"):
        label = warp(neighbor)
        expect(gate).to_have_count(0)
        expect(page.locator("[data-rigil-mode]")).to_have_count(0)
        expect(page.locator("[data-rigil-basin]")).to_have_count(0)
        name = "Toliman II" if neighbor == "acen-ii" else "Toliman III"
        expect(page.locator("#location")).to_contain_text(name)
        other = "[data-candidate-orbit=acen-ii]" if neighbor == "acen-ii" else "[data-toliman-iii-geology]"
        expect(page.locator(other)).to_be_visible()
        tests[neighbor] = {"label": label, "activeControl": other, "exit": leave(neighbor)}

with sync_playwright() as engine:
    expect.set_options(timeout=40000)
    browser = engine.chromium.launch(executable_path=a.chromium, args=[
        "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"
    ])
    page = browser.new_page(viewport={"width": WIDTH, "height": HEIGHT}, device_scale_factor=1,
                            reduced_motion="reduce", locale="zh-CN")
    cdp = page.context.new_cdp_session(page)
    page.set_default_timeout(90000)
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
        assert len(frames) == 12
    except BaseException as failure:
        trial["failure"] = str(failure)
        dump("flight.json", trial)
        if not page.is_closed():
            page.screenshot(path=out / "diagnostic.png", timeout=25000)
        raise
    finally:
        browser.close()

# Assemble a native proof only for a completed trial. Keep diagnostic frames
# separate from the 12 originals. Never turn a partial recording into a pass.
for key, record in products.items():
    assert record == artifact(record["file"])
tests = trial["trials"]
report = dump("flight.json", trial)
change = {k: tests["material"][k] for k in ("before", "after", "channel")}
change["action"] = "02 → 03: U, 地层伪彩, 入场朝向, U; identical hidden-HUD viewports. The globe auto-spins, so measure RGB8 hash and mean R minus B; A/B/A and reset controls in flight.json."
proof = {
    "schema": "ATLAS-NATIVE-PROOF v1", "id": TARGET, "sourceCommit": a.source_commit,
    "build": build, "products": products, "frames": frames, "sheet": make_sheet(),
    "routes": {ROUTE: {
        "kind": "flight-scene", "report": report, "change": change,
        "entry": "atlas-drift.html#galaxy → G → 半人马座 α → G → Rigil I; 6 directions, survey, basin, V, W+D",
        "exit": "X after movement → selected alpha-cen-ab / acen-i; Rigil controls removed.",
        "reset": "G → Rigil I → " + tests["reentry"]["readout"] + "; speed zero; full-image control-reset.png.",
        "neighbor": "G → acen-ii, X, G → acen-iii, X: own control present; no Rigil panel, modes or basin.",
        "focus": "Native clicked controls retain focus; X → " + tests["exit"]["focus"]["tag"] +
                 ". Re-entry via keyboard G verified; flight.json includes activeElement records.",
    }},
}
dump("native-proof.json", proof)
print(json.dumps({"id": TARGET, "build": build, "changed": tests["material"],
                  "motion": tests["afterMotion"], "reset": tests["resetPixels"]}, ensure_ascii=False))
