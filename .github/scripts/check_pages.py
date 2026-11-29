#!/usr/bin/env python3
"""Statische Prüfung der HTML-Seiten dieses Repos.

Prüft je Seite:
  * Grundgerüst (Doctype, lang, title, viewport)
  * HTML-Struktur (nicht geschlossene / überzählige Tags, doppelte IDs)
  * lokale Verweise (href/src) zeigen auf vorhandene Dateien
  * Syntax aller eingebetteten Skripte (node --check)

Aufruf:  python3 .github/scripts/check_pages.py
Benötigt Python 3.9+ und Node.js. Rückgabewert 1, sobald ein Fehler gefunden wird.
"""

from __future__ import annotations

import collections
import pathlib
import re
import subprocess
import sys
import tempfile
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parents[2]
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
# Tags, deren Ende-Tag laut HTML-Standard weggelassen werden darf, sowie SVG-Formen.
OPTIONAL_END = {"p", "li", "td", "tr", "th", "option", "tbody", "thead", "tfoot", "dd", "dt", "colgroup"}
SVG_SHAPES = {"path", "circle", "rect", "line", "polyline", "polygon", "ellipse", "use", "stop"}
JS_TYPES = {None, "", "text/javascript", "application/javascript", "module"}
SCRIPT_RE = re.compile(r"<script\b([^>]*)>(.*?)</script>", re.S | re.I)


class PageParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.stack: list[tuple[str, int]] = []
        self.ids: collections.Counter[str] = collections.Counter()
        self.errors: list[str] = []
        self.refs: list[str] = []
        self.lang: str | None = None
        self.has_title = False
        self.has_viewport = False

    def _attrs(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        d = dict(attrs)
        if d.get("id"):
            self.ids[d["id"]] += 1
        if tag == "html":
            self.lang = d.get("lang")
        if tag == "title":
            self.has_title = True
        if tag == "meta" and d.get("name") == "viewport":
            self.has_viewport = True
        for key in ("href", "src"):
            if d.get(key):
                self.refs.append(d[key])

    def handle_starttag(self, tag, attrs):
        self._attrs(tag, attrs)
        if tag not in VOID:
            self.stack.append((tag, self.getpos()[0]))

    def handle_startendtag(self, tag, attrs):
        self._attrs(tag, attrs)

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                for name, line in self.stack[i + 1 :]:
                    if name not in OPTIONAL_END and name not in SVG_SHAPES:
                        self.errors.append(f"<{name}> aus Zeile {line} nicht geschlossen (vor </{tag}> in Zeile {self.getpos()[0]})")
                del self.stack[i:]
                return
        self.errors.append(f"überzähliges </{tag}> in Zeile {self.getpos()[0]}")


def check_page(path: pathlib.Path) -> list[str]:
    text = path.read_text(encoding="utf-8")
    problems: list[str] = []
    parser = PageParser()
    # Skriptinhalte enthalten HTML in Zeichenketten und werden getrennt geprüft.
    parser.feed(SCRIPT_RE.sub(lambda m: f"<script{m.group(1)}></script>" + "\n" * m.group(2).count("\n"), text))
    parser.close()

    if not text.lstrip().lower().startswith("<!doctype html"):
        problems.append("Doctype fehlt")
    if not parser.lang:
        problems.append('<html lang="…"> fehlt')
    if not parser.has_title:
        problems.append("<title> fehlt")
    if not parser.has_viewport:
        problems.append("Viewport-Angabe fehlt")
    problems += parser.errors
    problems += [f"ID mehrfach vergeben: {name}" for name, count in parser.ids.items() if count > 1]

    for ref in sorted(set(parser.refs)):
        if re.match(r"^([a-z][a-z0-9+.-]*:|#|//)", ref, re.I):
            continue  # externe Adresse, data:, mailto:, tel: oder Sprungmarke
        target = (path.parent / ref.split("#")[0].split("?")[0]).resolve()
        if target.is_dir():
            target = target / "index.html"
        if not target.exists():
            problems.append(f"lokaler Verweis zeigt ins Leere: {ref}")

    with tempfile.TemporaryDirectory() as tmp:
        for number, match in enumerate(SCRIPT_RE.finditer(text), 1):
            attrs, body = match.group(1), match.group(2)
            kind = re.search(r"""type=["']?([^"'\s>]+)""", attrs)
            kind = kind.group(1).lower() if kind else None
            if not body.strip() or kind not in JS_TYPES:
                continue
            line = text.count("\n", 0, match.start(2)) + 1
            script = pathlib.Path(tmp) / f"script{number}{'.mjs' if kind == 'module' else '.js'}"
            script.write_text(body, encoding="utf-8")
            result = subprocess.run(["node", "--check", str(script)], capture_output=True, text=True)
            if result.returncode != 0:
                detail = " ".join(result.stderr.strip().splitlines()[1:5])
                problems.append(f"Skript {number} (ab Zeile {line}): Syntaxfehler – {detail}")
    return problems


def main() -> int:
    pages = sorted(p for p in ROOT.rglob("*.html") if ".git" not in p.parts and "node_modules" not in p.parts)
    failed = False
    for page in pages:
        problems = check_page(page)
        print(f"{'FEHLER' if problems else 'ok    '}  {page.relative_to(ROOT)}")
        for problem in problems:
            failed = True
            print(f"          - {problem}")
    for extra in sorted(ROOT.glob("*.js")):
        result = subprocess.run(["node", "--check", str(extra)], capture_output=True, text=True)
        print(f"{'FEHLER' if result.returncode else 'ok    '}  {extra.relative_to(ROOT)}")
        failed = failed or result.returncode != 0
    if not pages:
        print("Keine HTML-Seiten gefunden.")
        return 1
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
