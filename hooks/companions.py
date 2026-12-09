"""Link each application page and its pyAUSAXS guides to each other, in a strip under the page title.

An application page explains an analysis; a pyAUSAXS guide shows how to do it in Python. The two are set up as a pair
in their front matter, with links written like Markdown links, relative to the page:

    hands_on:                                   # on an application page: the guides that do the analysis
      - ../pyausaxs/scattering-profiles.md
      - ../pyausaxs/scattering-profiles.md#sans-profiles: SANS profiles

    background:                                 # on a guide: the applications it belongs to
      - ../applications/saxs.md

A link is labelled with the nav title of its page, unless it is given as {link: label}, which links with an anchor
need. The strip is styled by .ausaxs-companion in extra.css.
"""

import html
import posixpath
import re

from mkdocs.exceptions import PluginError
from mkdocs.utils import get_relative_url

_KEYS = {"background": "Background", "hands_on": "In Python"}
_H1 = re.compile(r"</h1>")


def _links(page, files, entries) -> list[str]:
    links = []
    for entry in entries:
        (target, label), = entry.items() if isinstance(entry, dict) else ((entry, None),)
        path, _, anchor = target.partition("#")
        src = posixpath.normpath(posixpath.join(posixpath.dirname(page.file.src_uri), path))
        file = files.get_file_from_path(src)
        if file is None or file.page is None:
            raise PluginError(f"{page.file.src_uri}: companion link {target!r} does not point to a page in the nav")
        url = get_relative_url(file.url, page.url) + (f"#{anchor}" if anchor else "")
        links.append(f'<a href="{html.escape(url)}">{html.escape(label or file.page.title)}</a>')
    return links


def on_page_content(content: str, page, files, **kwargs) -> str:
    rows = []
    for key, name in _KEYS.items():
        if entries := page.meta.get(key):
            links = '<span class="ausaxs-companion__sep" aria-hidden="true"> · </span>'.join(_links(page, files, entries))
            rows.append(f'<span class="ausaxs-companion__row"><span class="ausaxs-companion__label">{name}</span> {links}</span>')
    if not rows:
        return content
    strip = f'<p class="ausaxs-companion">{"".join(rows)}</p>'
    return _H1.sub(lambda m: m.group(0) + strip, content, count=1)
