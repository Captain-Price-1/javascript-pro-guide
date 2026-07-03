#!/usr/bin/env python3
"""Scan docs/modules/*.html, extract topic sections, and regenerate
docs/assets/nav.js and docs/assets/search-data.js.

Also runs basic validation on every page and prints a report:
  - unique section ids
  - balanced <section>/<div> tags
  - presence of required skeleton pieces
"""
import json
import re
import sys
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
MODULES_DIR = DOCS / "modules"

# Order and metadata for the sidebar. Topics are filled from the pages.
MODULES = [
    ("classes-and-oop", "Classes & OOP Essentials", "🏛️",
     "Classes, constructors, instance and static members, getters, setters and inheritance with super."),
    ("modern-class-features", "Modern Class Features", "🔒",
     "Public and private fields, private methods, and static initialization blocks."),
    ("the-this-keyword", "The this Keyword", "👉",
     "How this is decided at call time: the left-of-the-dot rule, call, apply, bind, arrow functions and lost context."),
    ("prototypes", "OOP Under the Hood: Prototypes", "⛓️",
     "What new really does, prototype objects, the prototype chain, and how class syntax maps onto it."),
    ("async-javascript", "Async JavaScript", "⏳",
     "Callbacks, promises, async/await, error handling, and patterns like Promise.all, race, any and allSettled."),
    ("modern-js-features", "Modern JS Features", "✨",
     "Optional chaining, nullish coalescing, logical assignment operators, at(), replaceAll() and numeric separators."),
    ("tricky-parts", "The Tricky Parts", "🪤",
     "Float imprecision, BigInt, NaN checks, increment operators, semicolons (ASI) and generator functions."),
    ("scopes-and-closures", "Scopes & Closures", "🧅",
     "var vs let/const, the scope chain, hoisting, the TDZ, IIFEs and closures in loops, listeners and factories."),
    ("timers-debounce-throttle", "Timers, Debounce & Throttle", "⏱️",
     "setTimeout, setInterval, clearing timers, and the debounce and throttle patterns used in real UIs."),
    ("functional-programming", "Functional Programming", "λ",
     "Pure functions, immutability, recursion, partial application, composition, currying and a dice game refactor."),
    ("websockets", "WebSockets", "🔌",
     "Real-time communication between browser and server, and how a chat app works over the WebSocket API."),
    ("design-patterns", "Design Patterns & Proxies", "🧩",
     "Module, singleton, observer, registry, mixin and proxy patterns, plus data binding with Proxy objects."),
]

SECTION_RE = re.compile(
    r'<section\s+class="topic"\s+id="([^"]+)"\s+data-tags="([^"]*)"[^>]*>(.*?)(?=<section\s+class="topic"|</main>)',
    re.S,
)
H2_RE = re.compile(r"<h2[^>]*>(.*?)</h2>", re.S)
TAG_STRIP_RE = re.compile(r"<[^>]+>")


def text_of(html_fragment: str) -> str:
    return unescape(TAG_STRIP_RE.sub("", html_fragment)).strip()


def validate(slug: str, html: str, ids: list) -> list:
    problems = []
    if len(ids) != len(set(ids)):
        dupes = sorted({i for i in ids if ids.count(i) > 1})
        problems.append(f"duplicate section ids: {dupes}")
    for needed in ('class="sidebar"', 'class="mobile-bar"', "<main>",
                   "assets/style.css", "assets/nav.js", "assets/search-data.js",
                   "assets/app.js"):
        if needed not in html:
            problems.append(f"missing skeleton piece: {needed}")
    opens = len(re.findall(r"<section\b", html))
    closes = len(re.findall(r"</section>", html))
    if opens != closes:
        problems.append(f"unbalanced <section> tags: {opens} open / {closes} close")
    divs = len(re.findall(r"<div\b", html))
    divc = len(re.findall(r"</div>", html))
    if divs != divc:
        problems.append(f"unbalanced <div> tags: {divs} open / {divc} close")
    if not ids:
        problems.append("no <section class=\"topic\"> found")
    return problems


def main() -> int:
    nav = []
    search = []
    all_ok = True

    for slug, title, icon, desc in MODULES:
        page = MODULES_DIR / f"{slug}.html"
        if not page.exists():
            print(f"[MISSING] {slug}.html")
            all_ok = False
            nav.append({"slug": slug, "title": title, "icon": icon,
                        "desc": desc, "topics": []})
            continue

        html = page.read_text(encoding="utf-8")
        topics = []
        ids = []
        for m in SECTION_RE.finditer(html):
            sec_id, tags, body = m.group(1), m.group(2), m.group(3)
            h2 = H2_RE.search(body)
            topic_title = text_of(h2.group(1)) if h2 else sec_id
            ids.append(sec_id)
            topics.append({"id": sec_id, "title": topic_title})
            search.append({
                "m": slug,
                "mt": title,
                "t": topic_title,
                "tags": tags,
                "h": f"modules/{slug}.html#{sec_id}",
            })
        # The module page itself is searchable too.
        search.append({"m": slug, "mt": "Module", "t": title,
                       "tags": desc.lower(), "h": f"modules/{slug}.html"})

        problems = validate(slug, html, ids)
        status = "OK " if not problems else "WARN"
        print(f"[{status}] {slug}: {len(topics)} topics")
        for p in problems:
            all_ok = False
            print(f"    - {p}")

        nav.append({"slug": slug, "title": title, "icon": icon,
                    "desc": desc, "topics": topics})

    nav_js = ("/* Generated by tools/build_index.py. Do not edit by hand. */\n"
              "window.NAV = " + json.dumps(nav, ensure_ascii=False, indent=2) + ";\n")
    (DOCS / "assets" / "nav.js").write_text(nav_js, encoding="utf-8")

    search_js = ("/* Generated by tools/build_index.py. Do not edit by hand. */\n"
                 "window.SEARCH_DATA = " + json.dumps(search, ensure_ascii=False) + ";\n")
    (DOCS / "assets" / "search-data.js").write_text(search_js, encoding="utf-8")

    total = sum(len(m["topics"]) for m in nav)
    print(f"\nWrote nav.js ({total} topics) and search-data.js ({len(search)} entries).")
    return 0 if all_ok else 1


if __name__ == "__main__":
    sys.exit(main())
