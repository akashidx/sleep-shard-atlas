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
URL = "http://127.0.0.1:41863/"
FOUND = "sleep-atlas.styles.collected.v1"
GOALS = "sleep-atlas.styles.goals.v1"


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

    def value(key):
        return page.evaluate("key=>localStorage.getItem(key)", key)

    page.route("**/*", local)
    page.add_init_script("localStorage.setItem('sleep-atlas:analytics-optout','1')")
    page.goto(URL + "#sb-goals")
    panel = page.locator("#sb-goals[open]")
    panel.locator(".sg-area").first.wait_for()
    assert value(GOALS) is None and value(FOUND) is None
    for lang in ["zh-Hans", "zh-Hant", "ja", "ko", "en"]:
        assert page.evaluate("l=>AtlasLocale.change(l)", lang)
        panel.locator('[data-view=missing]').click()
        page.select_option("#sb-sleep", index=1)
        page.select_option("#sb-stars", "1")
        page.wait_for_timeout(160)
        n = panel.locator(".sg-context b").last.inner_text().split("/")
        assert 0 < int(n[0]) <= int(n[1]) < 400, lang
        page.select_option("#sb-sleep", "")
        page.select_option("#sb-stars", "")
        for selector in ['[data-view=missing]', '[data-island="1"]', '[data-section=added]', '[data-view=find]']:
            panel.locator(selector).click()
            if selector == "[data-view=find]":
                page.fill("#sb-target-search", "#149")
            page.wait_for_timeout(130)
            assert panel.evaluate("""el=>el.scrollWidth<=el.clientWidth+1 &&
                [...el.querySelectorAll("button,a")].filter(b=>b.offsetWidth)
                .every(b=>b.scrollWidth<=b.clientWidth+2&&b.clientHeight>=38)"""), (lang, selector)
            if lang in ("en", "ko"):
                assert not re.search(r"[\u3400-\u9fff]", panel.inner_text()), (lang, selector)
        assert panel.locator(".sg-pin").count() == 4
    assert value(GOALS) is None and value(FOUND) is None
    for index in [0, 1]:
        panel.locator(".sg-pin").nth(index).click()
    saved = value(GOALS)
    assert len(json.loads(saved)) == 2 and value(FOUND) is None
    page.reload()
    panel.locator("[data-view=goals]").click()
    panel.locator(".sg-area").first.click()
    panel.locator("button[id^=sg-mark-]").first.click()
    assert len(json.loads(value(FOUND))) == 1
    assert value(GOALS) == saved
    panel.locator(".sg-undo button").click()
    assert json.loads(value(FOUND)) == []
    panel.locator("[data-view=missing]").click()
    panel.locator('[data-island="1"]').click()
    panel.locator("[data-section=added]").click()
    calc = panel.locator(".sg-calc").first
    expected = calc.evaluate("""e=>{
      const style=+e.id.split('-').pop(),[species,,stars]=AtlasStyles.styles[style];
      const area=AtlasStyles.islands[1];
      return [species,stars,area.levels.find(([, ,rows])=>rows.includes(style))[1]];
    }""")
    calc.click()
    page.locator("#spawn .rs-content").get_by_text("Encounter results", exact=True).first.wait_for()
    assert page.locator('#spawn [data-cmd="map:1"]').get_attribute("aria-pressed") == "true"
    assert "#" + str(expected[0]) in page.locator("#spawn [data-cmd=pick]").inner_text()
    assert int(page.input_value("#spawn [data-k=star]")) == expected[1]
    assert int(page.input_value("#spawn [data-k=min]")) == expected[2]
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
