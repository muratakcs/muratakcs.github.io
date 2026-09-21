#!/usr/bin/env python3
"""Assemble the CSE 435 lab site into fully self-contained HTML pages.

Every page in src/pages/ is a fragment with a small header comment:

    <!--TITLE: DFA builder-->
    <!--DESC: one sentence for the <meta> description-->
    <!--NEEDS: graph,fa-->

Run:  python3 build.py      ->  site/*.html
"""
import re, pathlib, sys

ROOT  = pathlib.Path(__file__).parent
PARTS = ROOT / "src" / "parts"
PAGES = ROOT / "src" / "pages"
OUT   = ROOT / "site"

NAV = [
    ("index",      "Home"),
    ("dfa",        "DFA"),
    ("nfa",        "NFA"),
    ("regex",      "Regex"),
    ("pumping",    "Pumping"),
    ("cfg",        "CFG"),
    ("pda",        "PDA"),
    ("tm",         "Turing"),
    ("complexity", "P vs NP"),
]

FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com">'
         '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
         '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?'
         'family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans:wght@400;500;600&'
         'family=Spectral:wght@500;600&display=swap">')

def part(name):
    return (PARTS / name).read_text()

def nav_html(current):
    def one(slug, label):
        cls = ' class="on"' if slug == current else ''
        return '<a href="%s.html"%s>%s</a>' % (slug, cls, label)
    links = "".join(one(s, l) for s, l in NAV)
    return ('<nav class="nav"><a class="nav-brand" href="index.html">'
            'CSE&nbsp;435 <span>lab</span></a>'
            f'<div class="nav-links">{links}</div>'
            '<button class="theme-btn" id="themeBtn" type="button">theme</button></nav>')

def meta(src, key, default=""):
    m = re.search(rf"<!--{key}:(.*?)-->", src)
    return m.group(1).strip() if m else default

def build_one(path, body_only=False):
    src   = path.read_text()
    slug  = path.stem
    title = meta(src, "TITLE", slug)
    desc  = meta(src, "DESC", "An interactive companion to CSE 435 Formal Languages and Automata.")
    needs = [n for n in meta(src, "NEEDS", "").split(",") if n.strip()]
    body  = re.sub(r"<!--(TITLE|DESC|NEEDS):.*?-->\s*", "", src).strip()

    js = [part("core.js")]
    for n in needs:
        js.append(part(n.strip() + ".js"))

    head_bits = (
        f"<title>{title}</title>" if title.startswith("CSE") else f"<title>{title} · CSE 435</title>"
        f'<meta name="description" content="{desc}">'
        f"{FONTS}"
        f"<style>{part('core.css')}</style>"
        f"<script>{''.join(js)}</script>"
    )
    doc = f"{nav_html(slug)}\n{body}"
    if body_only:
        return head_bits + "\n" + doc
    return ("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">"
            "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">"
            f"{head_bits}</head><body>\n{doc}\n</body></html>")

def main():
    OUT.mkdir(exist_ok=True)
    # a body-only copy of the hub, for hosts that supply their own <head>
    art = ROOT / "artifact"
    art.mkdir(exist_ok=True)
    (art / "index.html").write_text(build_one(PAGES / "index.html", body_only=True))
    pages = sorted(PAGES.glob("*.html"))
    if not pages:
        sys.exit("no pages found in src/pages/")
    for p in pages:
        target = OUT / p.name
        target.write_text(build_one(p))
        print(f"  {target.relative_to(ROOT)}  {target.stat().st_size//1024} KB")
    print(f"built {len(pages)} pages")

if __name__ == "__main__":
    main()
