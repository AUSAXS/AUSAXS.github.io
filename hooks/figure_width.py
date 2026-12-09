"""Size a <figure> by the percentage width of its image, so that the caption is as wide as the figure.

A figure is written with the width on its image, as a percentage of the page:

    <figure markdown="span">
    ![alt](../assets/figures/name.svg){ width="75%" }
    <figcaption>...</figcaption>
    </figure>

On its own, a percentage there would be of the image's own size, since a figure shrinks to its content, and the
caption keeps the theme's narrow width. This hook moves the width to the figure and lets the image fill it; the caption
then spans the figure (.ausaxs-figure in extra.css, which also makes such figures full width on phones). Figures whose
image has a pixel width, or none, are left alone.
"""

import re

_FIGURE = re.compile(r"<figure\b([^>]*)>(.*?)</figure>", re.S)
_WIDTH = re.compile(r'(<img\b[^>]*?\swidth=")(\d+(?:\.\d+)?%)(")')


def _size(match: re.Match) -> str:
    attrs, body = match.groups()
    width = _WIDTH.search(body)
    if width is None or "style=" in attrs or "class=" in attrs:
        return match.group(0)
    body = _WIDTH.sub(lambda m: m.group(1) + "100%" + m.group(3), body)
    return f'<figure{attrs} class="ausaxs-figure" style="width: {width.group(2)}">{body}</figure>'


def on_page_content(html: str, **kwargs) -> str:
    return _FIGURE.sub(_size, html)
