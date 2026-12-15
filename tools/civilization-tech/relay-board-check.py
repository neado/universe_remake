"""Verify rendered Far Tide controls in an isolated headless Chromium.
Optional: pass a directory to keep new rendered PNG evidence. Never serves game files.
"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

HERE = Path(__file__).resolve().parent
p = argparse.ArgumentParser()
p.add_argument("--evidence", type=Path)
p.add_argument("--chromium", help="optional Chromium executable; defaults to Playwright's browser")
args = p.parse_args()
shots = args.evidence
if shots:
    shots.mkdir(parents=True, exist_ok=True)


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def test_board(browser, url):
    desktop = browser.new_context(viewport={"width": 1440, "height": 1000})
    page = desktop.new_page()
    failures, traffic = [], []
    page.on("pageerror", lambda e: failures.append(str(e)))
    page.on("request", lambda r: traffic.append(r.url))
    page.goto(url)
    expect(page.locator("#available")).to_have_text("9")
    # Native keyboard starts the delivery; disabled travel is an explanation action.
    page.keyboard.press("Tab")
    expect(page.get_by_role("link", name="跳到调度操作")).to_be_focused()
    page.keyboard.press("Tab")
    expect(page.locator("#reset")).to_be_focused()
    page.keyboard.press("Tab")
    expect(page.locator('[data-command="jump"]')).to_be_focused()
    page.keyboard.press("Enter")
    expect(page.get_by_text("单站 · 疑似")).to_be_visible()
    expect(page.locator('[data-command="check"]')).to_be_focused()
    cmd(page, "tow").click()
    expect(page.get_by_role("status")).to_contain_text("旧导航作废")
    expect(page.locator("#shift")).to_have_text("第 0 班")
    expect(page.locator("#available")).to_have_text("9")
    expect(page.locator('#route [aria-current="step"]')).to_contain_text("邻河枢纽")
    if shots:
        page.screenshot(path=shots / "far-tide-01-stale-route.png", full_page=True)

    act(page, "check", "mark", "wait")
    cmd(page, "tow").click()
    expect(page.get_by_role("status")).to_contain_text("旧导航作废")
    act(page, "mark", "tow", "land")
    expect(page.locator("#receipt")).to_have_text("本地见证")
    expect(page.locator("#authority")).to_have_text("本站临时处置")
    expect(page.locator("#handover")).to_have_text("0 轮")
    expect(page.locator("#link")).to_have_text("远汐失联")
    cmd(page, "verify").click()
    expect(page.get_by_role("status")).to_contain_text("缺少永久中继")
    page.reload()
    expect(page.locator("#receipt")).to_have_text("本地见证")
    if shots:
        page.screenshot(path=shots / "far-tide-02-local-receipt.png", full_page=True)

    act(page, "fit")
    expect(page.locator("#authority")).to_have_text("已交还临时权限")
    expect(page.locator("#handover")).to_have_text("1 轮")
    expect(page.locator("#main-route")).to_contain_text("待复测")
    act(page, "verify")
    expect(page.get_by_role("status")).to_contain_text("不会扩大管辖")
    expect(page.locator("#main-route")).to_contain_text("轮换恢复")
    expect(page.locator("#events li").first).to_contain_text("星区复测通过")
    page.reload()
    expect(page.locator("#main-route")).to_contain_text("轮换恢复")
    if shots:
        page.screenshot(path=shots / "far-tide-03-rotation-resumes.png", full_page=True)
    page.get_by_role("button", name="重开演练").click()
    expect(cmd(page, "jump")).to_be_focused()
    act(page, "jump", *["wait"] * 9)
    expect(page.locator("#available")).to_have_text("0")
    cmd(page, "wait").click()
    expect(page.get_by_role("status")).to_contain_text("封存待援")
    act(page, "hold")
    expect(page.get_by_role("status")).to_contain_text("不承诺自动脱困")
    expect(page.locator("#keep-life")).to_have_text("2 格")
    expect(page.locator("#keep-rescue")).to_have_text("1 格")
    assert all(r.startswith(url.rsplit("/", 1)[0] + "/") for r in traffic), traffic
    assert not failures, failures

    mobile = browser.new_context(
        viewport={"width": 390, "height": 844}, device_scale_factor=1,
        is_mobile=True, has_touch=True, reduced_motion="reduce",
    )
    phone = mobile.new_page()
    phone.goto(url)
    for name in ["jump", "check", "relay", "tow", "land"]:
        expect(cmd(phone, name)).to_have_attribute("data-allowed", "true")
        cmd(phone, name).tap()
    expect(phone.locator("#shift")).to_have_text("第 5 班")
    expect(phone.locator("#receipt")).to_have_text("已归档")
    expect(phone.locator("#available")).to_have_text("4")
    expect(phone.locator("#events")).to_contain_text("轮值平安信")
    expect(phone.locator("#temporary")).to_contain_text("第 8 班到期")
    if shots:
        phone.screenshot(path=shots / "far-tide-04-mobile-relay.png", full_page=True)
    for width in [390, 320]:
        phone.set_viewport_size({"width": width, "height": 844})
        assert phone.evaluate("document.documentElement.scrollWidth === innerWidth"), width
        assert cmd(phone, "fit").bounding_box()["height"] >= 44
    act(phone, "fit", "verify")
    expect(phone.locator("#available")).to_have_text("1")
    expect(phone.locator("#main-route")).to_contain_text("轮换恢复")
    print("Browser: independent beacon and relay routes, zero-cost denial, genuine expiry, save replay,"
          " keyboard focus, reserve stop and 390/320px mobile verified.")


def cmd(page, name):
    return page.locator(f'[data-command="{name}"]')


def act(page, *actions):
    for name in actions:
        control = cmd(page, name)
        expect(control).to_have_attribute("data-allowed", "true")
        control.click()


with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=HERE)) as server:
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        with sync_playwright() as pw:
            chromium = pw.chromium.launch(executable_path=args.chromium)
            print(f"Chromium {chromium.version} · isolated port {server.server_port}")
            test_board(chromium, f"http://127.0.0.1:{server.server_port}/relay-board.html")
            chromium.close()
    finally:
        server.shutdown()
        thread.join()
