"""Optional local offline integration check (Python Playwright and Chromium)."""
from argparse import ArgumentParser
from pathlib import Path
import hashlib
import json
import os

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright


SYSTEMS = {
    "imp-star": "imperial-core",
    "ori-star": "ancient-gate",
    "arr-star": "arrakis-dune",
    "bet-star": "betelgeuse-supergiant",
}
TITLES = {
    "imp-star": "帝国主序恒星 · 虚构 G2V",
    "ori-star": "猎户座蓝超巨星 · 虚构 B1 Ia",
    "arr-star": "沙丘星域主星 · 虚构 K1V",
    "bet-star": "参宿四 · 红超巨星",
}
VIEW_LABELS = {
    "imp-star": ("450 nm 可见光球", "17.1 nm 极紫外日冕"),
    "ori-star": ("可见光球 · 热星连续谱", "紫外下的辐射星风示意"),
    "arr-star": ("450 nm · 冷斑蓝绿对比", "850 nm · 同一冷斑近红外对比"),
}


def write_sheet(target, items, directory):
    width, height = 2000, 2456
    out = Image.new("RGB", (width, height), "#101826")
    draw = ImageDraw.Draw(out)
    font_path = Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc")
    font = ImageFont.truetype(str(font_path), 32) if font_path.is_file() else ImageFont.load_default(30)
    small = ImageFont.truetype(str(font_path), 24) if font_path.is_file() else ImageFont.load_default(22)
    draw.text((33, 16), TITLES[target] + "  /  ATLAS DRIFT", font=font, fill="#ebf0fd")
    for index, item in enumerate(items):
        left, top = 26 + index % 2 * 983, 78 + index // 2 * 590
        draw.rounded_rectangle((left, top, left + 965, top + 569), radius=10, fill="#07101b")
        with Image.open(item["file"]) as screenshot:
            screenshot.thumbnail((959, 526), Image.Resampling.LANCZOS)
            out.paste(screenshot, (left + (965 - screenshot.width) // 2, top + (532 - screenshot.height) // 2))
        draw.text((left + 14, top + 532), f"{index + 1:02}  {item['caption']}", font=small, fill="#ffe1a4")
    sheet = directory / (target + "-sheet.png")
    out.save(sheet)
    return str(sheet)

parser = ArgumentParser()
parser.add_argument("explore_html", type=Path)
parser.add_argument("--chromium", required=True, type=Path)
parser.add_argument("--output", required=True, type=Path)
parser.add_argument("--target", choices=SYSTEMS, action="append")
args = parser.parse_args()
args.output.mkdir(parents=True, exist_ok=True)
errors = []
report = {}
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        headless=True, executable_path=str(args.chromium),
        args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
              "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"],
        env={**os.environ, "LD_LIBRARY_PATH": str(args.chromium.parent)},
    )
    for target in args.target or SYSTEMS:
        directory = args.output / target
        directory.mkdir(exist_ok=True)
        size = {"width": 1100, "height": 760}
        frames = []
        page = browser.new_page(viewport=size, has_touch=True)
        page.set_default_timeout(55000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text) if (
            message.type == "error" or any(
                p in message.text for p in ("Shader Error", "WebGL: INVALID", "CONTEXT_LOST")
            )) else None)
        page.route("https://**/*", lambda route: route.abort())
        page.route("http://**/*", lambda route: route.abort())
        uri = args.explore_html.resolve().as_uri()
        page.goto(uri + "?system=" + SYSTEMS[target], wait_until="load", timeout=120000)
        page.evaluate("window.__ATLAS_EXPLORE__.setQuality('perf')")

        def shot(caption):
            file = directory / f"{1 + len(frames):02}.png"
            page.screenshot(path=file, timeout=55000)
            frames.append({"file": str(file), "caption": caption, "viewport": page.viewport_size,
                           "sha256": hashlib.sha256(file.read_bytes()).hexdigest()})

        page.locator("#btn-colony").click()
        page.locator("[data-body-id=" + target + "]").wait_for(state="visible")
        shot("正式天体导览 · 现有星系环境与观测入口")
        page.locator("[data-body-id=" + target + "]").click()
        page.wait_for_function("(id) => window.__ATLAS_EXPLORE__.getStatus().wonderDiveBodyId === id", arg=target)
        page.wait_for_timeout(800)
        shot("原有近轨巡礼 · 初次掠入")
        page.wait_for_timeout(2300)
        shot("原有近轨巡礼 · 沿星缘转向")
        page.evaluate("""() => {
          window.__ATLAS_EXPLORE__.stopWonderDive();
          window.__ATLAS_EXPLORE__.setCameraMode('system');
        }""")
        button = page.locator("[data-stellar-for=" + target + "]")
        assert button.count() == 1
        button.focus()
        page.keyboard.press("Enter")
        dialog = page.locator("dialog.stellar-observatory")
        dialog.wait_for(state="visible")
        assert dialog.evaluate("(el) => el.scrollWidth <= el.clientWidth")

        def sample(wave):
            dialog.locator("input[type=range]").evaluate("""(el, v) => {
              el.value = String(v);
              el.dispatchEvent(new Event('input', { bubbles: true }));
            }""", wave)

        def canvas_hash():
            return dialog.locator("canvas").evaluate("canvas => canvas.toDataURL()")

        if target == "bet-star":
            page.wait_for_function(
                "document.querySelector('.stellar-observatory img').naturalWidth === 1280"
            )
            assert "ESO/M. Montargès" in dialog.locator("figcaption").inner_text()
            shot("ESO／VLT 实拍 · 四期 SPHERE 图像，保留天文台署名")
            variants = []
            for mode, label in [
                (1, "独立重建 · 未加冷斑或尘幕"),
                (2, "局部降温示意 · 南部光球转暗"),
                (3, "叠加尘幕示意 · 对照实拍，不拟合亮度"),
            ]:
                page.locator(f'[data-stellar-mode="{mode}"]').click()
                assert not dialog.locator("img").is_visible()
                variants.append(canvas_hash())
                shot(label)
            assert len(set(variants)) == 3
        else:
            assert dialog.locator("canvas").is_visible()
            first, second = VIEW_LABELS[target]
            sample(450)
            shot(first)
            before = canvas_hash()
            page.locator('[data-stellar-mode="1"]').click()
            sample(850 if target == "arr-star" else 155)
            assert before != canvas_hash()
            shot(second)
            page.locator('[data-stellar-mode="0"]').click()
            sample(300)
            shot("300 nm · 紫外连续谱对照，非合成谱线")
            sample(1300)
            shot("1300 nm · 近红外连续谱尾部")

        dialog.locator("input[type=range]").focus()
        page.keyboard.press("Home")
        assert dialog.locator("output").inner_text() == "100 nm · 紫外"
        page.keyboard.press("End")
        assert dialog.locator("output").inner_text() == "1500 nm · 近红外"
        page.keyboard.press("Escape")
        dialog.wait_for(state="detached")
        page.set_viewport_size({"width": 390, "height": 844})
        button.tap()
        dialog.wait_for(state="visible")
        page.locator('[data-stellar-mode="1"]').tap()
        sample(690)
        page.locator("[data-close]").scroll_into_view_if_needed()
        assert dialog.evaluate("(el) => el.scrollWidth <= el.clientWidth")
        shot("390×844 触控模拟 · 波段／模型切换与读数")
        dialog.locator("[data-close]").tap()
        dialog.wait_for(state="detached")
        assert page.locator("[data-body-id=" + target + "]").is_visible()
        assert len(frames) == len({x["sha256"] for x in frames}) == 8
        report[target] = {"mode_switch": True, "guide_restored": True, "frames": frames,
                          "screenshot_sheet": write_sheet(target, frames, directory)}
        print(target, "PASS", flush=True)
        page.close()
    browser.close()
(args.output / "stellar-browser-result.json").write_text(
    json.dumps({"report": report, "errors": errors}, ensure_ascii=False, indent=2)
)
assert not errors, errors
