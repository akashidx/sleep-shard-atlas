"""Local mobile checks. Run after node build-web.cjs with Python Playwright.
Set ATLAS_CHROMIUM_CHANNEL=msedge to use an installed Edge browser.
"""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(os.environ.get("ATLAS_DIST", Path(__file__).resolve().parents[1])).resolve()
LANGUAGES = ("zh-Hans", "zh-Hant", "en", "ja", "ko")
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
    page.add_init_script("""localStorage.setItem('sleep-atlas:analytics-optout','1');
        localStorage.setItem('sleep-atlas.kitchen.v1',
            JSON.stringify({inventory:{'5':3},plan:[[1001,3],[2012,1]]}))""")
    page.goto(URL + "#kitchen")
    page.wait_for_selector("#meal-list > *")
    page.fill("#meal-query", "123456")
    before = page.evaluate("localStorage.getItem('sleep-atlas.kitchen.v1')")
    page.tap(".fg-about")
    page.tap('#lg-help [data-try="stock"]')
    page.wait_for_selector(".lg-seed")
    assert page.url == URL + "#learn?topic=stock"
    assert page.inner_text(".lg-form output") == "26"
    page.locator(".lg-form input").nth(1).fill("2")
    for lang in LANGUAGES:
        assert page.evaluate("lang => AtlasLocale.change(lang)", lang)
        assert page.inner_text(".lg-form output") == "19"
        assert "7 × 2 + 8 − 3 = 19" in page.inner_text(".lg-math")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
    page.tap("[data-example-reset]")
    assert page.inner_text(".lg-form output") == "15"
    page.tap("[data-reapply]")
    assert page.inner_text(".lg-form output") == "26"
    page.tap(".lg-article footer a:last-child")
    page.wait_for_url(URL + "#learn?topic=meal-plan")
    page.go_back()
    page.tap(".lg-actions [data-resume-tool]")
    page.wait_for_selector("#meal-query")
    assert page.input_value("#meal-query") == "123456"
    assert page.evaluate("localStorage.getItem('sleep-atlas.kitchen.v1')") == before

    page.evaluate("location.hash = '#recipe-level'")
    page.select_option("#rl-recipe", "1001")
    page.fill("#rl-level", "1")
    page.fill("#rl-xp", "832")
    page.tap(".fg-about")
    page.tap('#lg-help [data-try="recipe-xp"]')
    page.wait_for_selector(".lg-seed")
    assert page.inner_text(".lg-form output") == "2"
    assert "664" in page.inner_text(".lg-math")
    page.locator(".lg-form input").first.fill("400")
    page.tap(".lg-actions [data-resume-tool]")
    assert page.input_value("#rl-xp") == "832"
    # No trial state or input should transfer to a fresh direct link.
    page.goto(URL + "#learn?topic=stock")
    page.reload()
    page.wait_for_selector(".lg-form")
    assert page.inner_text(".lg-form output") == "15"
    assert not page.locator(".lg-seed, [data-resume-tool]").count()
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
