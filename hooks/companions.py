"""Link each application page and its pyAUSAXS guides to each other, as buttons at the end of the page.

An application page explains an analysis; a pyAUSAXS guide shows how to do it in Python. The two are set up as a pair
in their front matter, with links written like Markdown links, relative to the page:

    hands_on:                                   # on an application page: the guides that do the analysis
      - ../pyausaxs/scattering-profiles.md
      - ../pyausaxs/scattering-profiles.md#sans-profiles: SANS profiles

    background:                                 # on a guide: the applications it belongs to
      - ../applications/saxs.md

A link is labelled with the nav title of its page, unless it is given as {link: label}, which links with an anchor
need. The buttons are styled by .ausaxs-pair in extra.css.
"""

import html
import posixpath

from mkdocs.exceptions import PluginError
from mkdocs.utils import get_relative_url

# Front-matter key -> (heading of the button block, small text above each button's title).
_KEYS = {
    "hands_on": ("In Python", "pyAUSAXS guide"),
    "background": ("Background", "Application"),
}


def _links(page, files, entries, kicker: str) -> list[str]:
    links = []
    for entry in entries:
        (target, label), = entry.items() if isinstance(entry, dict) else ((entry, None),)
        path, _, anchor = target.partition("#")
        src = posixpath.normpath(posixpath.join(posixpath.dirname(page.file.src_uri), path))
        file = files.get_file_from_path(src)
        if file is None or file.page is None:
            raise PluginError(f"{page.file.src_uri}: companion link {target!r} does not point to a page in the nav")
        url = get_relative_url(file.url, page.url) + (f"#{anchor}" if anchor else "")
        links.append(
            f'<a class="ausaxs-pair__link" href="{html.escape(url)}">'
            f'<span><span class="ausaxs-pair__kicker">{kicker}</span>'
            f'<span class="ausaxs-pair__title">{html.escape(label or file.page.title)}</span></span>'
            f'<span class="ausaxs-pair__arrow" aria-hidden="true">&rarr;</span></a>'
        )
    return links


def on_page_content(content: str, page, files, **kwargs) -> str:
    blocks = []
    for key, (name, kicker) in _KEYS.items():
        if entries := page.meta.get(key):
            links = "".join(_links(page, files, entries, kicker))
            blocks.append(
                f'<nav class="ausaxs-pair" aria-label="{name}">'
                f'<p class="ausaxs-pair__label">{name}</p>'
                f'<div class="ausaxs-pair__links">{links}</div></nav>'
            )
    return content + "".join(blocks)
