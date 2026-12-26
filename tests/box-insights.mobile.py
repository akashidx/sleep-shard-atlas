"""Local mobile checks. Run after node build-web.cjs with Python Playwright.
Set ATLAS_CHROMIUM_CHANNEL=msedge to use an installed Edge browser.
"""
import json
import os
import re
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(os.environ.get("ATLAS_DIST", Path(__file__).resolve().parents[1])).resolve()
LABELS = {"zh-Hans": "盒子分析", "zh-Hant": "盒子分析", "en": "Box insights",
          "ja": "ボックス分析", "ko": "박스 분석"}
URL = "http://127.0.0.1:41862/"
KEY = "sleep-atlas.helpers.v1"


def check(browser, width):
    # Route all requests to local files. Only this new browser context
    # receives the synthetic box, and no local server or account is needed.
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
    fixture = [{"id": ["25", "3", "6", "9", "700", "149"][i % 6],
                "name": "Private <name>" if i == 2 else "",
                "uid": f"helper-{i}",
                "config": {"level": [25, 30, 44, 60, 75, 80][i % 6],
                           "slots": [0, 1, 2], "subskills": ["helperBonus", "fruitS"]}}
               for i in range(36)]
    page.add_init_script("localStorage.setItem('sleep-atlas:analytics-optout','1');"
                         f"localStorage.setItem('{KEY}',{json.dumps(json.dumps(fixture))})")
    page.goto(URL + "#box")
    page.tap("#lb-toggle-analysis")
    panel = page.locator("#lb-analysis")
    for lang, title in LABELS.items():
        assert page.evaluate("l=>AtlasLocale.change(l)", lang)
        page.locator("#lb-toggle-analysis strong", has_text=title).wait_for()
        for view in ["overview", "tags", "berry", "food"]:
            panel.locator(f"button[data-view='{view}']").tap()
            page.wait_for_timeout(150)
            assert "Private" not in panel.inner_text()
            assert panel.evaluate("""node=>node.scrollWidth<=node.clientWidth+1 &&
                [...node.querySelectorAll('button')].filter(b=>b.offsetWidth)
                .every(b=>b.scrollWidth<=b.clientWidth+2 && b.clientHeight>=38)"""), (lang, view)
            if lang in ("en", "ko"):
                assert not re.search(r"[\u3400-\u9fff]", panel.inner_text()), (lang, view)
            if view == "overview":
                assert panel.locator(".lb-insights b").first.inner_text() == "36"
            if view == "berry":
                panel.locator("select").select_option("2")
                assert panel.locator(".lb-resource").count() == 3
                panel.locator("select").select_option("")
        panel.locator('[data-trait="later:11"]').tap()
        page.locator("#lb-grid .lb-selected-slot").first.wait_for()
        assert page.locator("#lb-matched").inner_text() == "6 / 36"
        page.tap("#lb-back-analysis")
        assert panel.locator('[data-view="food"]').get_attribute("aria-pressed") == "true"
    page.tap('#lb-analysis [data-gap="food:14"]')
    assert page.evaluate("typeof openDexResource==='undefined'")
    page.locator(".lb-providers button").first.tap()
    page.wait_for_selector("#dex-sheet[open]")
    assert page.evaluate("location.hash") == "#box"
    page.keyboard.press("Escape")
    panel.locator('[data-trait="later:11"]').tap()
    page.fill("#lb-query", "no-matching-species-12345")
    page.tap("#lb-back-analysis")
    page.fill("#lb-query", "")
    page.select_option("#lb-role", index=1)
    panel.locator("button[data-view=overview]").tap()
    assert panel.locator(".lb-insights b").first.inner_text() == page.locator("#lb-matched").inner_text().split()[0]
    page.tap("#lb-reset-filters")
    page.tap("#lb-combine")
    page.select_option("#lb-by-band", "80-100")
    page.tap('#lb-refine [data-skill="helperBonus"]')
    page.tap('#lb-refine [data-skill="fruitS"]')
    assert page.locator("#lb-matched").inner_text() == "6 / 36"
    page.tap("#lb-results")
    page.tap("#lb-build")
    page.wait_for_selector("#te-build")
    assert "6 / 36" in page.locator("#te-basis").inner_text()
    page.tap("#te-lock-panel summary")
    assert page.locator("#te-pool [data-lock]").count() == 6
    page.tap("#te-build")
    page.wait_for_selector("#te-results .tb-roster")
    assert page.locator("#te-results .tb-roster").first.locator("img").count() == 5
    assert "Private" not in page.locator("#te-results").inner_text()
    assert json.loads(page.evaluate("key=>localStorage.getItem(key)", KEY)) == fixture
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
