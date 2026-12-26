"""After node build-web.cjs, run with Python Playwright + Chromium and WebKit.
Use ATLAS_CHROMIUM_CHANNEL=msedge for a system Edge install.
"""
import json
import os
import re
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(os.environ.get("ATLAS_DIST", Path(__file__).resolve().parents[1])).resolve()
URL = "http://127.0.0.1:41865/"


def check(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 820}, has_touch=width < 500,
                            is_mobile=width < 500, service_workers="block")
    page.set_default_timeout(9500)
    errors, writes = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def local(route):
        req = route.request
        if req.method != "GET":
            writes.append(req.method)
            return route.abort()
        target = (ROOT / (urlsplit(req.url).path.lstrip("/") or "index.html")).resolve()
        if not req.url.startswith(URL) or ROOT not in target.parents or not target.is_file():
            return route.abort()
        route.fulfill(path=target)

    page.route("**/*", local)
    page.add_init_script("localStorage.setItem('sleep-atlas:analytics-optout','1')")
    page.goto(URL + "#dex")
    page.click('#dex-grid [data-pick="1"]')
    assert page.evaluate("!window.AtlasBaseStats")
    page.goto(URL + "#base-stats")
    page.wait_for_selector("#bs-query")
    panel = page.locator("#base-stats-body")

    def verify(lang):
        page.wait_for_timeout(160)
        assert panel.evaluate("""el=>el.scrollWidth<=el.clientWidth+1 &&
            [...el.querySelectorAll("button,input,select")].filter(b=>b.offsetWidth)
            .every(b=>b.scrollWidth<=b.clientWidth+2&&b.clientHeight>=38)"""), lang
        if lang in ("en", "ko"):
            assert not re.search(r"[\u3400-\u9fff]", panel.inner_text()), lang

    page.click(".bs-tray-top button:not(.bs-clear)")
    assert panel.locator(".bs-card").count() == 1
    for form in ["149", "9001-2", "711-4"]:
        page.fill("#bs-query", form)
        page.click("#bs-choice-" + form)
    page.click("#bs-base-149")
    page.fill("#bs-query", "")
    assert panel.locator(".bs-card").count() == 4
    assert panel.locator(".bs-choice-btn:disabled").count() > 0
    for lang in ["zh-Hans", "en", "ja", "ko", "zh-Hant"]:
        assert page.evaluate("l=>AtlasLocale.change(l)", lang)
        verify(lang)
        assert page.get_attribute('#bs-base-149', 'aria-pressed') == "true"
        panel.locator(".bs-pages button").last.click()
        assert panel.locator(".bs-pages select").input_value() == "1"
        panel.locator(".bs-pages select").select_option("0")
        panel.locator("#bs-same-149").click()
        expected = page.evaluate("AtlasDex.find(p=>p.id==='149').skill")
        assert page.input_value("#bs-skill") == expected
        page.select_option("#bs-type", page.evaluate("AtlasDex.find(p=>p.id==='149').type"))
        page.select_option("#bs-stage", "final")
        page.select_option("#bs-specialty", page.evaluate("AtlasDex.find(p=>p.id==='149').specialty"))
        page.fill("#bs-query", "#149")
        assert page.is_visible("#bs-choice-149")
        assert panel.locator("tbody tr").count() == 1
        verify(lang)
        page.click("#bs-comparison + .bs-summary button")
        for metric in ["carry", "foodRate", "skillRate", "seconds"]:
            page.select_option("#bs-sort", metric)
            for direction in ["desc", "asc"]:
                page.select_option("#bs-direction", direction)
                numbers = panel.locator('td.bs-sorted b').all_text_contents()
                values = [float(n.replace(":", "").replace("%", "")) for n in numbers]
                assert len(values) == 12 and values == sorted(values, reverse=direction == "desc")
        if width >= 1024:
            page.click('[data-bs-column="seconds"]')
            assert page.input_value("#bs-direction") == "desc"
    page.click("#bs-remove-9001-2")
    assert panel.locator(".bs-card").count() == 3
    assert page.locator("#dex-picks [data-drop]").count() == 1
    page.click("#bs-ref-name-149")
    page.wait_for_selector("#dex-sheet[open]")
    assert "#149" in page.locator("#dex-sheet-title").inner_text()
    page.click("#dex-close")
    page.click("#bs-ref-rate-149")
    page.wait_for_selector("#rating .rt-form")
    assert page.evaluate("getRating().id") == "149"
    assert not errors and not writes, (errors, writes)
    page.context.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        for engine, width in ((pw.chromium, 1280), (pw.webkit, 320)):
            args = {"channel": os.environ.get("ATLAS_CHROMIUM_CHANNEL")} if engine == pw.chromium else {}
            app = engine.launch(**args)
            try:
                check(app, width)
                print(f"{engine.name} {width}px, five languages passed")
            finally:
                app.close()
