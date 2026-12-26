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
URL = "http://127.0.0.1:41864/"
KEY = "sleep-atlas.friendship.v1"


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
    page.goto(URL + "#encounter")
    page.wait_for_selector("#enc-species")
    assert page.evaluate("!window.AtlasFriendship")
    page.goto(URL + "#friendship")
    page.wait_for_selector("#fr-points")
    panel = page.locator("#friendship-body")

    def pick(term):
        if not panel.locator(".fr-picker").evaluate("el=>el.open"):
            page.click(".fr-picker summary")
        page.fill("#fr-query", term)
        panel.locator(".fr-choices button").first.click()

    def verify(lang):
        page.wait_for_timeout(170)
        assert panel.evaluate("""el=>el.scrollWidth<=el.clientWidth+1 &&
            [...el.querySelectorAll("button,a,input,select")].filter(b=>b.offsetWidth)
            .every(b=>b.scrollWidth<=b.clientWidth+2&&b.clientHeight>=38)"""), lang
        if lang in ("en", "ko"):
            assert not re.search(r"[\u3400-\u9fff]", panel.inner_text()), lang

    pick("9001-2")
    assert panel.locator(".fr-banner .fr-links a,.fr-banner .fr-links button").count() == 0
    pick("Dragonite")
    # Opening and using the biscuit calculator must leave both stores untouched.
    trial = panel.locator("#fr-trial")
    assert not trial.evaluate("e=>e.open")
    page.click("#fr-trial summary")
    assert "请填写起点" in trial.inner_text()
    page.click(".fr-trial-start button")
    assert page.input_value("#fr-try-start") == "0"
    page.fill("#fr-try-start", "21")
    for kind in ("poke", "great", "ultra"):
        page.fill("#fr-try-" + kind, "1")
    metrics = trial.locator(".fr-trial-result .fr-metric b")
    assert metrics.all_text_contents() == ["1", "1"]
    page.click("#fr-trial [value=waste]")
    assert metrics.all_text_contents() == ["2", "0"]
    page.click("#fr-trial [value=premium]")
    assert metrics.all_text_contents() == ["1", "0"]
    assert page.input_value("#fr-points") == "" and page.is_disabled(".fr-save")
    page.fill("#fr-try-ultra", "-1")
    assert not metrics.count()
    page.fill("#fr-try-ultra", "1")
    assert not page.evaluate("AtlasBoot.requested('tools')")
    assert value(KEY) is None and value("sleep-atlas.helpers.v1") is None
    page.click(".fr-trial-box button")
    counts = panel.locator(".fr-trial-counts")
    page.wait_for_function("!document.querySelector('.fr-trial-box button').disabled")
    assert "为空" in counts.inner_text()
    # Exercise all availability states without contacting a server or importing a box.
    page.evaluate("""()=>{
      window.originalBox = [window.AtlasAccount, window.getAtlasHelpers, window.atlasBoxAvailable];
      window.AtlasAccount = {remote: false};
      window.atlasBoxAvailable = ()=>false;
      window.getAtlasHelpers = ()=>{throw new Error('box not ready')};
    }""")
    page.click(".fr-trial-box button")
    assert "本机" in counts.inner_text()
    page.evaluate("AtlasAccount.remote=true")
    page.click(".fr-trial-box button")
    assert "云端" in counts.inner_text()
    page.evaluate("window.atlasBoxAvailable=()=>true")
    page.click(".fr-trial-box button")
    assert "未能读取" in counts.inner_text()
    page.evaluate("""()=>{
      window.getAtlasHelpers = ()=>['147','149','149'].map(id=>({id,name:'private-test-name'}));
      window.AtlasAccount.whenReady = ()=>new Promise(resolve=>{window.completeRead=resolve});
    }""")
    page.click(".fr-trial-box button")
    assert page.is_disabled(".fr-trial-box button")
    page.evaluate("document.dispatchEvent(new Event('atlas:box')); completeRead()")
    assert counts.locator("b").all_text_contents() == ["2", "3"]
    assert "private-test-name" not in trial.inner_text()
    page.evaluate("document.dispatchEvent(new Event('atlas:box'))")
    assert counts.inner_text().strip() == ""
    page.click(".fr-trial-box button")
    pick("#0001")
    page.evaluate("completeRead()")
    assert counts.inner_text().strip() == "" and not page.is_disabled(".fr-trial-box button")
    assert page.input_value("#fr-try-start") == ""
    page.evaluate("[window.AtlasAccount,window.getAtlasHelpers,window.atlasBoxAvailable]=window.originalBox")
    pick("#149")
    page.fill("#fr-points", "21")
    assert metrics.all_text_contents() == ["1", "0"]
    assert page.input_value("#fr-try-start") == ""
    assert value(KEY) is None and value("sleep-atlas.helpers.v1") is None
    page.click("#fr-trial summary")
    page.fill("#fr-points", "26")
    assert page.is_disabled(".fr-save")
    page.fill("#fr-points", "7")
    page.fill("#fr-goal", "10")
    page.fill("#fr-level", "4")
    page.fill("#fr-recruits", "2")
    page.fill("#fr-ultra", "1")
    page.select_option("#fr-badge", "bronze")
    pick("#0001")
    assert page.input_value("#fr-goal") == ""
    pick("#149")
    assert page.input_value("#fr-goal") == "10"
    assert value(KEY) is None
    page.click(".fr-save")
    saved = json.loads(value(KEY))
    assert saved["entries"]["149"][0]["used"] == {"ultra": 1}
    page.reload()
    page.wait_for_selector("#fr-points")
    pick("#149")
    assert page.input_value("#fr-points") == "7"
    page.fill("#fr-great", "2")
    assert page.input_value("#fr-points") == "7"
    page.click(".fr-estimate button")
    assert page.input_value("#fr-points") == "13"
    page.click(".fr-save")
    page.click(".fr-history summary")
    page.click(".fr-reference summary")
    page.click("#fr-trial summary")
    page.fill("#fr-try-great", "2")
    page.click("#fr-trial [value=bonus]")
    page.click(".fr-trial-box button")
    for lang in ["zh-Hans", "zh-Hant", "ja", "ko", "en"]:
        assert page.evaluate("l=>AtlasLocale.change(l)", lang)
        assert page.input_value("#fr-points") == "13"
        assert page.input_value("#fr-recruits") == "2"
        assert page.input_value("#fr-level") == "4"
        assert page.input_value("#fr-try-great") == "2"
        assert metrics.all_text_contents() == ["3", "3"]
        assert not page.is_enabled(".fr-save") and page.input_value("#fr-great") == ""
        page.click(".fr-picker summary")
        page.fill("#fr-query", "")
        verify(lang)
        page.click(".fr-picker summary")
        page.click(".fr-history button")
        verify(lang)
        panel.locator(".fr-history button").last.click()
    page.click(".fr-history button")
    panel.locator(".fr-history button").first.click()
    assert json.loads(value(KEY)) == saved
    assert page.input_value("#fr-points") == "7"
    page.click(".fr-banner .fr-links button")
    assert page.input_value("#enc-species") == "149"
    page.click(".fr-banner .fr-links a")
    page.wait_for_selector("#spawn [data-cmd=pick]")
    assert "#149" in page.locator("#spawn [data-cmd=pick]").inner_text()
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
