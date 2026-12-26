"""Local mobile checks. Run after node build-web.cjs with Python Playwright.
Set ATLAS_CHROMIUM_CHANNEL=msedge to use an installed Edge browser.
"""
import os
import json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(os.environ.get("ATLAS_DIST", Path(__file__).resolve().parents[1])).resolve()
LABELS = {"zh-Hans":"快龙", "zh-Hant":"快龍", "en":"Dragonite", "ja":"カイリュー", "ko":"망나뇽"}
URL = "http://127.0.0.1:41862/"


def check(browser, width):
    # Fulfil all requests from this build. No account or network required.
    page = browser.new_page(viewport={"width": width, "height": 700}, has_touch=True,
                            is_mobile=True, service_workers="block")
    page.set_default_timeout(9000)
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
    page.locator("#dex-query").fill("#147")
    page.tap('#dex-grid [data-entry="147"]')
    page.tap('#dex-sheet [data-evo-to="148"]')
    page.wait_for_selector("#xp-budget[open] .xb-evolve")
    assert page.input_value(".xb-evolve") == "148"
    page.select_option(".xb-evolve", "149")
    page.locator(".xb-fields input[type=number]").first.fill("5")
    page.fill(".xb-pools input", "50")
    page.tap(".xb-editor .xb-primary")
    page.wait_for_selector(".xb-output .xb-route")
    for lang, name in LABELS.items():
        assert page.evaluate("l=>AtlasLocale.change(l)", lang)
        page.locator(".xb-fields .xb-route", has_text=name).wait_for()
        assert "41" in page.locator(".xb-fields .xb-route").inner_text()
        assert page.input_value(".xb-evolve") == "149"
        assert "90" in page.locator(".xb-stock-report").inner_text()
        assert "50 / 140" in page.locator(".xb-output .xb-route").first.inner_text()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    key = "sleep-atlas.training-batch.v1"
    assert page.evaluate("k=>localStorage.getItem(k)", key) is None
    page.tap(".xb-editor .xb-primary+button")
    plan = json.loads(page.evaluate("k=>localStorage.getItem(k)", key))
    assert plan["rows"][0]["evolution"] == "149"
    assert plan["rows"][0]["goal"] == "10"
    assert plan["stocks"]["dex:147"] == "50"
    page.reload()
    page.tap(".xb-body > .xb-buttons > button:nth-child(3)")
    page.wait_for_selector(".xb-row")
    page.locator(".xb-row summary").first.tap()
    assert page.input_value(".xb-evolve") == "149"
    assert not errors and not writes, (errors, writes)
    page.context.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        for engine, width in ((pw.chromium, 320), (pw.webkit, 375)):
            args = {"channel": os.environ.get("ATLAS_CHROMIUM_CHANNEL")} if engine == pw.chromium else {}
            app = engine.launch(**args)
            try:
                check(app, width)
                print(f"{engine.name} {width}px, {len(LABELS)} languages passed")
            finally:
                app.close()
