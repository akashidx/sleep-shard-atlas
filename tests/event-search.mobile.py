"""Local mobile checks. Run after node build-web.cjs with Python Playwright.
Set ATLAS_CHROMIUM_CHANNEL=msedge to use an installed Edge browser.
"""
from datetime import datetime, timezone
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
    page.clock.set_fixed_time(datetime(2026, 12, 26, 12, tzinfo=timezone.utc))
    page.goto(URL + "#today")
    page.wait_for_selector("#tc-events em")
    page.tap('#tc-days [data-offset="6"]')
    assert "×3" in page.inner_text("#tc-events")
    assert "2027" in page.inner_text("#tc-view")
    page.tap("#all-search")
    page.wait_for_selector('#search-results a[href="#rt-scan"]')
    assert page.locator(".search-tools").count() == 4
    assert "atlas-lookup.js" not in modules and "atlas-lookup-events.js" not in modules
    page.tap('#search-groups [data-scope="dex"]')
    page.wait_for_selector("#search-results .search-rate")
    assert "atlas-lookup.js" in modules and "atlas-lookup-events.js" not in modules
    page.tap('#search-groups [data-scope="event"]')
    page.wait_for_selector("#search-results [data-event]")
    assert "atlas-lookup-events.js" in modules
    page.select_option("#search-window", "now")
    assert page.locator('[data-event="n474663079292960771"]').count() == 1
    assert not page.locator('[data-event="n471800165536104450"]').count()
    assert not page.locator('[data-event="n472178653577347077"]').count()
    page.select_option("#search-window", "week")
    assert page.locator('[data-event="n472178653577347077"]').count()
    page.select_option("#search-window", "day")
    page.fill("#search-day", "2027-01-12")
    item = page.locator('[data-event="new-year-exchange-2027"]')
    assert item.count() == 1
    assert not page.locator('[data-event="n472178653577347077"]').count()
    for lang, words in zip(LANGUAGES, ["美梦币", "美夢幣", "Dream Coins", "ドリームコイン", "드림 코인"]):
        assert page.evaluate("lang => AtlasLocale.change(lang)", lang)
        assert page.input_value("#search-day") == "2027-01-12"
        assert page.input_value("#search-window") == "day"
        assert item.count() == 1
        page.fill("#global-query", words)
        assert item.count() == 1, (lang, words)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        assert page.evaluate("document.querySelector('#site-search').scrollWidth <= document.querySelector('#site-search').clientWidth + 1")

    page.select_option("#search-window", "all")
    page.fill("#global-query", "2027-01-12")
    assert item.count() == 1
    counts = set()
    for name in ("宝可沙布蕾", "寶可沙布蕾", "Poké Biscuit", "POKE BISCUIT", "ポケサブレ", "ぽけさぶれ", "포켓사블레"):
        page.fill("#global-query", name)
        page.wait_for_timeout(60)
        counts.add(page.inner_text("#search-count"))
        assert page.locator(".search-hit").count() > 1
    assert len(counts) == 1, counts
    page.fill("#global-query", "Good Sleep Day Bundle")
    pack = page.locator('[data-event="343731383035373737343933383834393335-1"]')
    assert "22:59" in pack.inner_text()  # Dec 27 11:59 in Beijing
    page.fill("#global-query", "2027-01-12 美夢幣")
    assert item.count() == 1
    assert not page.evaluate("performance.getEntriesByType('resource').some(r => r.name.includes('atlas-history-'))")
    item.tap()
    page.wait_for_selector("dialog[open]:not(#site-search)")
    assert "2027.01.15" in page.inner_text("dialog[open]")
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
