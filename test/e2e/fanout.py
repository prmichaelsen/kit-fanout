"""Browser check of the demo: both gestures, re-centring, Back, clipping.

Serves demo-dist/ (run `pnpm demo:build` first) and opens it in Chromium
at the phone, desktop, ultrawide and portrait sizes. At each size it:
taps Kit open; checks every drawn bubble is inside the window and there
is no sideways scroll; taps Saved Tracks and checks the hexagon
re-centred on it with Back on the old centre; taps Auditors and checks
the same; then closes, presses Kit and slides through Saved Tracks and
Auditors (resting on each) to security-auditor, lifts, and checks the
demo says it is opening security-auditor. On the phone it also taps
with a touch screen and opens Edit.

Usage (Python with playwright installed):
    python test/e2e/fanout.py [--shots DIR]
Writes kit-fanout-<step>-<W>x<H>.png into DIR when given.
Exit code 0 when every check passes.
"""
import argparse
import functools
import http.server
import pathlib
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
DIST = ROOT / "demo-dist"
SIZES = [(390, 844), (1440, 900), (3440, 1440), (1080, 1920)]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(Quiet, directory=str(DIST))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


BUBBLES = """() => [...document.querySelectorAll('.hf-bub')].map(b => ({
  label: b.getAttribute('aria-label'), role: b.dataset.hfRole,
  x: parseFloat(b.style.left), y: parseFloat(b.style.top),
  box: (r => [r.left, r.top, r.right, r.bottom])(b.querySelector('.hf-disc').getBoundingClientRect()),
}))"""


def run(shots):
    failures = []
    httpd = serve()
    url = f"http://127.0.0.1:{httpd.server_address[1]}/"

    def fail(msg):
        failures.append(msg)
        print("FAIL", msg)

    with sync_playwright() as p:
        browser = p.chromium.launch()
        for w, h in SIZES:
            phone = w < 1024
            ctx = browser.new_context(viewport={"width": w, "height": h}, has_touch=phone)
            page = ctx.new_page()
            page.goto(url)
            tag = f"{w}x{h}"
            kit = page.locator(".kit-btn:visible")
            kb = kit.bounding_box()
            kx, ky = kb["x"] + kb["width"] / 2, kb["y"] + kb["height"] / 2

            def bubbles():
                # Let the pop-in animation finish before reading boxes.
                page.wait_for_timeout(260)
                return page.evaluate(BUBBLES)

            def find(bs, label):
                return next((b for b in bs if b["label"] == label), None)

            def tap_at(x, y):
                page.mouse.move(x, y)
                page.mouse.down()
                page.mouse.up()

            def check_inside(bs, step):
                if page.evaluate("document.documentElement.scrollWidth > innerWidth"):
                    fail(f"{tag} {step}: sideways scroll")
                for b in bs:
                    l, t, r, btm = b["box"]
                    if l < 0 or t < 0 or r > w + 0.5 or btm > h + 0.5:
                        fail(f"{tag} {step}: {b['label']} outside the window {b['box']}")

            def shot(step):
                if shots:
                    page.screenshot(path=str(pathlib.Path(shots) / f"kit-fanout-{step}-{tag}.png"))

            # Tap through.
            tap_at(kx, ky)
            root = bubbles()
            if len(root) != 6:
                fail(f"{tag} root: {len(root)} bubbles")
            check_inside(root, "root")
            shot("root")
            saved = find(root, "Saved Tracks")
            centre0 = next(b for b in root if b["role"] == "control")
            tap_at(saved["x"], saved["y"])
            lvl1 = bubbles()
            c1 = next(b for b in lvl1 if b["role"] == "centre")
            back1 = next(b for b in lvl1 if b["role"] == "back")
            if (c1["x"], c1["y"]) != (saved["x"], saved["y"]):
                fail(f"{tag} Saved Tracks did not re-centre where it was drawn")
            # The root centre is two dy above the bottom control.
            if abs(back1["x"] - centre0["x"]) > 0.5 or abs(back1["y"] - (centre0["y"] - 100)) > 0.5:
                fail(f"{tag} Back is not on the root centre: {back1}")
            check_inside(lvl1, "saved")
            shot("saved")
            aud = find(lvl1, "Auditors")
            tap_at(aud["x"], aud["y"])
            lvl2 = bubbles()
            c2 = next(b for b in lvl2 if b["role"] == "centre")
            back2 = next(b for b in lvl2 if b["role"] == "back")
            if (c2["x"], c2["y"]) != (aud["x"], aud["y"]) or (back2["x"], back2["y"]) != (saved["x"], saved["y"]):
                fail(f"{tag} Auditors: centre or Back misplaced")
            check_inside(lvl2, "auditors")
            print(tag, "auditors level draws", len(lvl2) - 1, "positions around the centre")
            shot("auditors")

            # Press, slide and lift, resting on each category.
            for _ in range(3):
                page.keyboard.press("Escape")
            page.mouse.move(kx, ky)
            page.mouse.down()
            page.mouse.move(kx - 20, ky - 60, steps=4)
            page.mouse.move(saved["x"], saved["y"] + 4, steps=6)
            page.wait_for_timeout(500)
            page.mouse.move(aud["x"] - 3, aud["y"] + 3, steps=6)
            page.wait_for_timeout(500)
            sec = find(bubbles(), "security-auditor")
            if not sec:
                fail(f"{tag} slide: Auditors did not open")
            else:
                page.mouse.move(sec["x"] + 6, sec["y"] + 6, steps=6)
                page.mouse.up()
                page.wait_for_timeout(100)
                toast = page.locator(".toast").inner_text()
                if toast != "Opening security-auditor":
                    fail(f"{tag} slide: toast says {toast!r}")
                if page.locator(".hf-layer").count():
                    fail(f"{tag} slide: fan still open after the pick")

            if phone:
                page.touchscreen.tap(kx, ky)
                tb = bubbles()
                if len(tb) != 6:
                    fail(f"{tag} touch tap: {len(tb)} bubbles")
                edit = find(tb, "Edit")
                page.touchscreen.tap(edit["x"], edit["y"])
                page.wait_for_timeout(300)
                if page.locator(".rm").count() != 3:
                    fail(f"{tag} edit: {page.locator('.rm').count()} remove badges")
                shot("edit")
            ctx.close()
        browser.close()
    httpd.shutdown()
    print("failures:", len(failures))
    return 1 if failures else 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--shots")
    sys.exit(run(ap.parse_args().shots))
