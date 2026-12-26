"""Local mobile checks. Run after node build-web.cjs with Python Playwright.
Set ATLAS_CHROMIUM_CHANNEL=msedge to use an installed Edge browser.
"""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(os.environ.get("ATLAS_DIST", Path(__file__).resolve().parents[1])).resolve()
LANGUAGES = ("zh-Hans", "zh-Hant", "en", "ja", "ko")
URL = "http://127.0.0.1:41863/"


def check(browser, width):
    # Fulfil all requests from this build. No account or network required.
    page = browser.new_page(viewport={"width": width, "height": 700}, has_touch=True,
                            is_mobile=True, timezone_id="America/New_York", service_workers="block")
    page.set_default_timeout(9000)
    errors, writes, modules = [], [], []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def local(route):
        req = route.request
        if req.method != "GET":
            writes.append(req.method)
            return route.abort()
        target = (ROOT / (urlsplit(req.url).path.lstrip("/") or "index.html")).resolve()
        if not req.url.startswith(URL) or ROOT not in target.parents or not target.is_file():
            return route.abort()
        if target.suffix == ".js":
            modules.append(target.name)
        route.fulfill(path=target)

    page.route("**/*", local)
    page.add_init_script("localStorage.setItem('sleep-atlas:analytics-optout','1')")
    page.add_init_script("localStorage.setItem('sleep-atlas.language.v1','en')")
    page.goto(URL + "#today")
    page.wait_for_selector("#tc-days button")
    page.keyboard.press("Control+k")
    page.tap('#search-results a[href="#xp-q-mix"]')
    page.wait_for_selector("#xp-q-mix[open] > summary")
    page.wait_for_function("""() => {
        const el = document.querySelector('#xp-q-mix summary')
        const r = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    }""")
    assert "atlas-lookup.js" not in modules
    page.keyboard.press("Control+k")
    page.tap('#search-results a[href="#strength"]')
    page.tap("#sr-expand")
    page.wait_for_selector('#sr-axes [data-axis="helps"]')
    # Exercise the 740px grid breakpoint and all twelve metric labels.
    for language in LANGUAGES:
        assert page.evaluate("lang => AtlasLocale.change(lang)", language)
        for w in (320, 375, 740, 741, 768, 900, 961, 1024, 1366):
            page.set_viewport_size({"width": w, "height": 810})
            cut = page.eval_on_selector_all("#sr-axes button", """els => els
                .filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)
                .map(e => e.dataset.axis)""")
            assert not cut, (language, w, cut)
    assert not errors and not writes, (errors, writes)
    page.context.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        for engine, width in ((pw.chromium, 320), (pw.webkit, 375)):
            args = {"channel": os.environ.get("ATLAS_CHROMIUM_CHANNEL")} if engine == pw.chromium else {}
            app = engine.launch(**args)
            try:
                check(app, width)
                print(f"{engine.name} {width}px, {len(LANGUAGES)} languages passed")
            finally:
                app.close()
