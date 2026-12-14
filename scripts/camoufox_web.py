#!/usr/bin/env python3
"""bitGen Studio - scripts/camoufox_web.py (3.375.0): 🦊 the LLM's web search / page read through a REAL browser (Camoufox, a
Firefox build) when a search engine or a site answers bitGen's plain requests with 403 / a CAPTCHA.
Tim: "bitgen keeps getting 403 error, can we add this as an option in the settings-general tab?" (his humanize.txt: Camoufox with
humanize=True, typing at 43-51 words a minute, scrolling like a person; DuckDuckGo, Brave, Google).

Run by lib/camoufoxLocal.js in bitGen's own environment (<app>/camoufox/.venv). One job as JSON on stdin, one answer on stdout as a
line "CFX_JSON {...}":
  {"mode": "search", "query": "...", "engines": ["duckduckgo", "brave", "bing", "google"], "count": 6, "human": false, "show": false,
   "all": false}
     -> {"ok": true, "engine": "duckduckgo", "results": [{"title", "url", "snippet"}], "tried": [{"engine", "n", "error"}]}
     The engines in order; the first with results answers (all: true = every engine, merged). human: typed into the engine's own
     page at 43-51 words a minute with a scroll (Tim's humanize.txt) - else its results page opened straight away (faster).
  {"mode": "read", "url": "https://...", "show": false}  -> {"ok": true, "url": final address, "status": n, "html": "..."}
  {"mode": "check"}                                       -> {"ok": true, "version": "..."} (the browser starts and stops)
Nothing is downloaded, saved or run: pages are read as HTML and handed back; lib/webTools.js turns them into plain text with the
same filters as every other page (scripts dropped, words that steer the LLM reported). Addresses are checked by lib/webTools.js
before and after (never this computer or your network)."""
import json
import random
import sys
import time
from urllib.parse import quote_plus

ENGINES = {
    # page to type into (human) / results page (straight), the results' blocks, their title, link and snippet
    "duckduckgo": {"home": "https://duckduckgo.com/", "results": "https://duckduckgo.com/?q={q}&ia=web",
                   "box": 'textarea[name="q"], input[name="q"]', "block": 'article[data-testid="result"]',
                   "title": "h2", "link": 'a[data-testid="result-title-a"]', "snippet": '[data-result="snippet"], div[data-testid="result-snippet"]'},
    "brave": {"home": "https://search.brave.com/", "results": "https://search.brave.com/search?q={q}&source=web",
              "box": 'textarea[name="q"], input[name="q"]', "block": 'div.snippet[data-type="web"]',
              "title": ".title, .snippet-title", "link": "a", "snippet": ".snippet-description, .description, .generic-snippet"},
    "bing": {"home": "https://www.bing.com/", "results": "https://www.bing.com/search?q={q}",
             "box": 'textarea[name="q"], input[name="q"]', "block": "li.b_algo",
             "title": "h2", "link": "h2 a", "snippet": ".b_caption p, .b_lineclamp2, .b_lineclamp3"},
    "google": {"home": "https://www.google.com/", "results": "https://www.google.com/search?q={q}&hl=en",
               "box": 'textarea[name="q"], input[name="q"]', "block": "div.g, div.MjjYud",
               "title": "h3", "link": "a", "snippet": "div.VwiC3b, span.aCOpRe"},
}
HTML_MAX = 3 * 1024 * 1024


def answer(obj):
    sys.stdout.write("CFX_JSON " + json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def human_type(page, selector, text):
    """43-51 words a minute (about 0.23 - 0.28 s a letter), a little longer after a space or a stop - Tim's humanize.txt"""
    el = page.locator(selector).first
    el.click()
    time.sleep(random.uniform(0.3, 0.7))
    for ch in text:
        d = random.uniform(0.23, 0.28)
        if ch in " ,.?":
            d += random.uniform(0.05, 0.18)
        page.keyboard.type(ch)
        time.sleep(d)
    time.sleep(random.uniform(0.3, 0.6))
    page.keyboard.press("Enter")


def human_scroll(page):
    for _ in range(random.randint(2, 4)):
        page.mouse.wheel(0, random.randint(250, 500))
        time.sleep(random.uniform(0.6, 1.4))


def text_of(loc):
    try:
        return loc.first.inner_text(timeout=1500).strip()
    except Exception:
        return ""


def one_engine(page, name, query, count, human):
    cfg = ENGINES[name]
    if human:
        page.goto(cfg["home"], wait_until="domcontentloaded", timeout=30000)
        time.sleep(random.uniform(1.5, 2.5))
        human_type(page, cfg["box"], query)
    else:
        page.goto(cfg["results"].format(q=quote_plus(query)), wait_until="domcontentloaded", timeout=30000)
    try:
        page.wait_for_selector(cfg["block"], timeout=12000)
    except Exception:
        low = (page.content() or "")[:200000].lower()
        if "captcha" in low or "unusual traffic" in low or "are you a robot" in low or "verify you are human" in low:
            raise RuntimeError("a CAPTCHA page")
        raise RuntimeError("no results on the page")
    time.sleep(random.uniform(0.8, 1.6) if human else 0.4)
    if human:
        human_scroll(page)
    out, seen = [], set()
    for b in page.locator(cfg["block"]).all()[: count * 3]:
        try:
            title = text_of(b.locator(cfg["title"]))
            url = b.locator(cfg["link"]).first.get_attribute("href", timeout=1500) or ""
            if url.startswith("/url?") and "q=" in url:            # Google's own redirect
                from urllib.parse import parse_qs, urlparse
                url = (parse_qs(urlparse(url).query).get("q") or [""])[0]
            if not title or not url.startswith("http") or url in seen:
                continue
            seen.add(url)
            out.append({"title": title[:160], "url": url, "snippet": text_of(b.locator(cfg["snippet"]))[:300]})
            if len(out) >= count:
                break
        except Exception:
            continue
    return out


def browser(show):
    # Camoufox became "Camoucat" in late 2026 (the camoufox name still works) - the new name first. Its anti-bot telemetry is off:
    # lib/camoufoxLocal.js runs this with DO_NOT_TRACK=1 and CAMOUCAT_TELEMETRY=0 / CAMOUFOX_TELEMETRY=0
    try:
        from camoucat.sync_api import Camoucat as Browser
    except ImportError:
        from camoufox.sync_api import Camoufox as Browser
    return Browser(headless=not show, humanize=True)


def do_search(job):
    query = str(job.get("query") or "").strip()[:300]
    if not query:
        return {"ok": False, "error": "search for what?"}
    names = [n for n in (job.get("engines") or ["duckduckgo", "brave", "bing", "google"]) if n in ENGINES] or ["duckduckgo"]
    count = max(1, min(10, int(job.get("count") or 6)))
    human, merged, tried, first = bool(job.get("human")), [], [], ""
    with browser(bool(job.get("show"))) as b:
        page = b.new_page()
        for name in names:
            try:
                res = one_engine(page, name, query, count, human)
                tried.append({"engine": name, "n": len(res)})
                if res:
                    first = first or name
                    merged.extend(r for r in res if r["url"] not in {m["url"] for m in merged})
                    if not job.get("all"):
                        break
            except Exception as e:
                tried.append({"engine": name, "n": 0, "error": str(e)[:200]})
            time.sleep(random.uniform(2.0, 4.0) if human else 0.3)
    if not merged:
        return {"ok": False, "error": "no engine answered through the browser: " + "; ".join(f"{t['engine']}: {t.get('error', 'nothing found')}" for t in tried), "tried": tried}
    return {"ok": True, "engine": first, "results": merged[: count if not job.get("all") else count * 2], "tried": tried}


def do_read(job):
    url = str(job.get("url") or "")
    if not url.startswith(("http://", "https://")):
        return {"ok": False, "error": "only http / https addresses"}
    with browser(bool(job.get("show"))) as b:
        page = b.new_page()
        resp = page.goto(url, wait_until="domcontentloaded", timeout=30000)
        try:
            page.wait_for_load_state("networkidle", timeout=6000)    # a "checking your browser" page moves on by itself
        except Exception:
            pass
        html = page.content() or ""
        return {"ok": True, "url": page.url, "status": resp.status if resp else 0, "html": html[:HTML_MAX]}


def do_check(job):
    with browser(bool(job.get("show"))) as b:
        page = b.new_page()
        page.set_content("<title>bitGen</title><p>ok</p>")
        ua = page.evaluate("navigator.userAgent")
    v = "?"
    for pkg in ("camoucat", "camoufox"):
        try:
            from importlib.metadata import version
            v = version(pkg)
            break
        except Exception:
            continue
    return {"ok": True, "version": v, "ua": ua}


def main():
    try:
        job = json.loads(sys.stdin.read() or "{}")
    except Exception as e:
        return answer({"ok": False, "error": "a bad job: " + str(e)})
    try:
        fn = {"search": do_search, "read": do_read, "check": do_check}.get(job.get("mode"))
        answer(fn(job) if fn else {"ok": False, "error": "mode is search, read or check"})
    except ImportError:
        answer({"ok": False, "error": "Camoufox is not installed (Settings ▸ General ▸ 🌐 Web search ▸ ⬇ Install the real browser)"})
    except Exception as e:
        answer({"ok": False, "error": str(e)[:400]})


if __name__ == "__main__":
    main()
