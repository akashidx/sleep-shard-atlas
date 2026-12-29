"""Local mobile checks. Run after node build-web.cjs with Python Playwright.
Set ATLAS_CHROMIUM_CHANNEL=msedge to use an installed Edge browser.
"""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(os.environ.get("ATLAS_DIST", Path(__file__).resolve().parents[1])).resolve()
LABELS = {"zh-Hans":"快龙", "zh-Hant":"快龍", "en":"Dragonite", "ja":"カイリュー", "ko":"망나뇽"}
URL = "http://127.0.0.1:41862/"


# Supply only layout markers and deterministic matches, never a player image.
FIXTURE = """async(unclear=false)=>{
 await AtlasBoot.need('scan');
 const c=document.createElement('canvas');c.width=640;c.height=1300;
 const x=c.getContext('2d');x.fillStyle='#FFF';x.fillRect(0,0,640,1300);
 x.fillStyle='#FB7C53';x.fillRect(0,85,22,103);x.fillStyle='#1CCF6B';
 for(let y of [452,1055])x.fillRect(47,y,553,35);
 const file=new File([await new Promise(r=>c.toBlob(r))],'test.png',{type:'image/png'});
 AtlasScanSpecies.match=async()=>unclear?[]:[{id:'149',confidence:.96},{id:'148',confidence:.75}];
 AtlasScanText.read=async()=>({subskills:['lvM','fruitS','speedM','helperBonus','ingM'].map(id=>({id,confidence:.88})),nature:{id:'Brave',confidence:.8}});
 AtlasScanSlots.read=async(image,layout,mon)=>({level:{value:55,confidence:.7},skillLevel:{value:4,confidence:.9},
    slots:mon?[0,0,1].map(value=>({value,confidence:.92})):[]});
 const data=new DataTransfer();data.items.add(file);
 const input=document.getElementById('rt-image');input.files=data.files;input.dispatchEvent(new Event('change'));
}"""


def check(browser, width):
    # Fulfil all requests from this build. No account or network required.
    page = browser.new_page(viewport={"width": width, "height": 700}, has_touch=True,
                            is_mobile=True, service_workers="block")
    page.set_default_timeout(9000)
    errors, writes = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def local(route):
        req = route.request
        if req.url.startswith("blob:" + URL):
            return route.continue_()
        if req.method != "GET":
            writes.append(req.method)
            return route.abort()
        target = (ROOT / (urlsplit(req.url).path.lstrip("/") or "index.html")).resolve()
        if not req.url.startswith(URL) or ROOT not in target.parents or not target.is_file():
            return route.abort()
        route.fulfill(path=target)

    page.route("**/*", local)
    page.add_init_script("localStorage.setItem('sleep-atlas:analytics-optout','1')")

    page.goto(URL + "#rating")
    page.wait_for_selector("#rt-scan")
    before = page.evaluate("getRating()")
    # A missing portrait must not discard the OCR draft or change the editor.
    page.evaluate(FIXTURE, True)
    page.wait_for_selector('#scan-dialog[data-mode=choose]')
    assert not page.is_visible('#scan-back') and page.is_disabled('#scan-confirm')
    assert not page.is_visible('#scan-locate')
    page.keyboard.press('Escape')
    page.wait_for_selector('#scan-dialog[open]', state='detached')
    assert page.evaluate("getRating()") == before
    page.evaluate(FIXTURE, True)
    page.wait_for_selector('#scan-dialog[data-mode=choose]')
    assert page.eval_on_selector_all('#scan-list button',
        'rows=>rows.slice(0,5).map(x=>x.dataset.mon)') == page.evaluate('AtlasRatingBrowse.slice(0,5).map(x=>x.id)')
    for name in ['雪吞蟲', 'Snom', '#872']:
        page.fill('#scan-query', name)
        assert page.locator('#scan-list button').count() == 1
        assert page.locator('#scan-list button').get_attribute('data-mon') == '872'
    page.tap('#scan-list [data-mon="872"]')
    page.wait_for_selector('#scan-dialog[data-mode=review]')
    assert page.input_value('#scan-level') == '55'
    assert page.input_value('#scan-skill') == '4'
    assert page.input_value('#scan-nature') == 'Brave'
    assert [page.input_value(f'#scan-food{i}') for i in range(3)] == ['0','0','1']
    assert [page.input_value(f'#scan-sub{i}') for i in range(5)] == ['lvM','fruitS','speedM','helperBonus','ingM']
    page.tap('#scan-shiny')
    assert page.is_checked('#scan-shiny') and not page.is_disabled('#scan-confirm')
    page.tap('#scan-close')
    assert page.evaluate("getRating()") == before
    for lang, name in LABELS.items():
        assert page.evaluate("l=>AtlasLocale.change(l)", lang)
        page.evaluate(FIXTURE)
        page.wait_for_selector("#scan-dialog:is([data-mode=review],[data-mode=error])")
        assert page.locator("#scan-dialog").get_attribute("data-mode") == "review", (lang, page.locator("#scan-dialog").inner_text(), errors)
        page.tap("#scan-locate")
        assert page.evaluate("document.activeElement.id") == "scan-level"
        page.tap("#scan-zoom")
        assert not page.is_visible("#scan-locate")
        page.keyboard.press("Escape")
        page.tap("#scan-species")
        page.fill("#scan-query", name)
        page.wait_for_selector('#scan-list [data-mon="149"]')
        page.tap("#scan-back")
        page.select_option("#scan-sub1", "lvM")
        assert page.is_disabled("#scan-confirm")
        assert not page.locator("[data-field=skill].sc-bad").count()
        for key in ["scan-sub0", "scan-sub1"]:
            page.tap("#scan-locate")
            assert page.evaluate("document.activeElement.id") == key
        page.select_option("#scan-sub1", "fruitS")
        page.fill("#scan-level", "50")
        assert not page.is_visible("#scan-locate")
        assert page.evaluate("getRating()") == before
        assert page.eval_on_selector("#scan-content", "el=>el.scrollWidth<=el.clientWidth+1")
        if lang == "ko":
            page.tap("#scan-confirm")
        else:
            page.tap("#scan-close")
            assert page.evaluate("getRating()") == before
        assert not page.locator("#scan-content img").count()
    assert page.evaluate("[getRating().id,getRating().config.level,getRating().config.skillLevel]") == ["149", 50, 2]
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
