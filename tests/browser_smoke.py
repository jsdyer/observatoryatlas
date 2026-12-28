"""Exercise the built tool from its Pages subdirectory in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    shots = ROOT / "browser-checks"
    shots.mkdir(exist_ok=True)
    records = json.loads((ROOT / "web/sites.json").read_text())["sites"]
    public = [r for r in records if r["booking"] != "none"]
    with tempfile.TemporaryDirectory() as temp:
        shutil.copytree(ROOT / "dist", Path(temp) / "observatoryatlas")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temp))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        home = f"http://127.0.0.1:{server.server_port}/observatoryatlas/"
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
                page = browser.new_page()
                page.set_default_timeout(5000)
                page.route("**/assets/tool-metrics.js", lambda r: r.fulfill(body="", content_type="text/javascript"))
                errors, network = [], []
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.on("request", lambda r: network.append(r.url))
                get = page.locator
                for width in (1280, 360, 320, 768, 390):
                    page.set_viewport_size({"width":width, "height":860})
                    page.goto(home)
                    assert get("#query").bounding_box()["y"] < 860
                    assert get("#places button").count() == len(public)
                    assert get("#site-name").inner_text() == "Burke-Gaffney Observatory"
                    assert 'Reserve online' in get("#plan").inner_text()
                    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
                    if width in (1280,360):
                        page.screenshot(path=str(shots/f"{width}.png"),full_page=True)
                    get("#query").fill("Burnaby")
                    get("#program").select_option("online")
                    assert get("#site-name").inner_text() == "Trottier Observatory"
                    assert 'last Friday' in get("#plan").inner_text()
                    assert "www.sfu.ca" in get("#operator").get_attribute("href")
                    assert get("#map i").count() == 1
                    get("#province").select_option("SK")
                    assert get("#empty").is_visible()
                    get("#all").click()
                    assert get("#places button").count() == len(records)
                    get("#query").fill('<img src=x onerror="alert(1)">')
                    assert get("#empty").is_visible() and not get("#places img").count()
                    get("[type=reset]").click()
                    get("#near").click()
                    get("#lat").fill("49.28")
                    get("#lon").fill("-122.92")
                    get("#location .primary").click()
                    assert get("#site-name").inner_text() == "Trottier Observatory"
                    assert "<1 km" in get("#place").text_content()
                    assert "49.28" not in page.url
                    assert get("#sky").get_attribute("href") == "https://coolcode.ca/nightfinder/?observatory=trottier#sky-summary"
                    assert get("#sky").get_attribute("referrerpolicy") == "no-referrer"
                    get("#map [data-id=trottier]").click()
                    assert get("#group button").count() >= 2
                    get("#group button").filter(has_text="Southam").click()
                    assert 'Southam' in get("#site-name").inner_text()
                    get("[type=reset]").click()
                    get("#places [data-id=dunlap]").focus()
                    page.keyboard.press("Enter")
                    assert "779" in get("#mpc").inner_text()
                    assert 'richmondhill.ca' in get("#operator").get_attribute('href')
                    if width==360:
                        get("#next").click()
                        assert "779" not in get("#mpc").inner_text()
                    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
                page.goto(home+"#site-anarchist")
                assert "Private research" in get("#labels").inner_text()
                assert get("#sky").is_hidden() and get("#sky").get_attribute("href") is None
                assert get("#detail").evaluate("el => el === document.activeElement")
                assert "All listings" in get("#program option:checked").inner_text()
                page.emulate_media(media="print")
                assert get("#operator").is_visible() and not get("#places").is_visible()
                assert not errors,errors
                assert not any("49.28" in url or "Burnaby" in url for url in network)
                page = browser.new_page(java_script_enabled=False)
                page.goto(home)
                get = page.locator
                get("#sources summary").click()
                assert get("#sources li a").count() == len(records)
                browser.close()
                print("Mobile and desktop, filters, links, clusters, distance, keyboard, print and no-JS checks passed")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
