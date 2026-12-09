"""A small banner at the end of each application page linking the technique's three pages: the application page itself,
the pyAUSAXS guide that does it in Python, and the command-line docs. The techniques and their pages are listed in
hooks/topics.yml. The banner is styled by .ausaxs-topics in extra.css.
"""

import html
from pathlib import Path

import yaml
from mkdocs.exceptions import PluginError
from mkdocs.utils import get_relative_url

_SLOTS = {"technique": "As a technique", "python": "In pyAUSAXS", "cli": "On the command line"}
_MISSING = {"python": "Not in pyAUSAXS yet"}
_TOPICS = yaml.safe_load((Path(__file__).parent / "topics.yml").read_text(encoding="utf-8"))


def _cell(page, files, name: str, slot: str, target: str | None) -> str:
    label = _SLOTS[slot]
    if target is None:
        return f'<li class="is-missing"><span>{_MISSING.get(slot, "")}</span></li>'
    if slot == "technique":  # the page the banner is on
        return f'<li class="is-current"><span aria-current="page">{label}</span></li>'
    path, _, anchor = target.partition("#")
    file = files.get_file_from_path(path)
    if file is None or file.page is None:
        raise PluginError(f"hooks/topics.yml: {name}: {target!r} does not point to a page in the nav")
    url = get_relative_url(file.url, page.url) + (f"#{anchor}" if anchor else "")
    return f'<li><a href="{html.escape(url)}">{label}</a></li>'


def on_page_content(content: str, page, files, **kwargs) -> str:
    for name, topic in _TOPICS.items():
        if topic["technique"] == page.file.src_uri:
            cells = "".join(_cell(page, files, name, slot, topic.get(slot)) for slot in _SLOTS)
            row = f'<span class="ausaxs-topics__name">{html.escape(name)}…</span><ul>{cells}</ul>'
            return content + f'<nav class="ausaxs-topics" aria-label="{html.escape(name)} in the docs">{row}</nav>'
    return content
