"""Local mobile checks. Run after node build-web.cjs with Python Playwright.
Set ATLAS_CHROMIUM_CHANNEL=msedge to use an installed Edge browser.
"""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(os.environ.get("ATLAS_DIST", Path(__file__).resolve().parents[1])).resolve()
LABELS = {"zh-Hans":"副技能组合概率", "zh-Hant":"副技能組合機率", "en":"Sub skill odds",
          "ja":"サブスキルの確率", "ko":"서브 스킬 확률"}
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
    page.goto(URL + "#rt-odds")
    page.wait_for_selector("#rt-odds[open]")
    config = page.evaluate("getRating().config")
    if page.locator("#ls-reset").is_enabled():
        page.tap("#ls-reset")
    for skill in ["fruitS", "speedM"]:
        page.tap(f"#ls-skills [data-odds-skill={skill}]")
    for lang, title in LABELS.items():
        assert page.evaluate("l=>AtlasLocale.change(l)", lang)
        page.locator("#rt-odds summary", has_text=title).wait_for()
        assert "26.42%" in page.locator("#ls-chance").inner_text()
        assert page.locator("#ls-skills [aria-pressed=true]").count() == 2
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
    page.select_option("#ls-locks", "3")
    assert page.locator("#ls-chance td[colspan]").count() == 3
    page.fill("#ls-trials", "0")
    page.wait_for_selector("#ls-trials[aria-invalid=true]")
    page.fill("#ls-trials", "１００")
    assert page.locator("#ls-chance tbody tr").count() == 5
    for skill in ["ingS", "helperBonus", "speedS"]:
        page.tap(f"#ls-skills [data-odds-skill={skill}]")
    assert page.locator("#ls-skills :disabled").count() == 12
    page.tap("#ls-reset")
    assert page.locator("#ls-skills :disabled").count() == 0
    assert page.evaluate("getRating().config") == config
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
