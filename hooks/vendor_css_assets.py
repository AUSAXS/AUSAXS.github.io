"""Serve the files that external stylesheets reference by relative URL, such as KaTeX's fonts.

Material's privacy plugin downloads the stylesheets of extra_css, and the files they reference by absolute URL, into
assets/external/. It does not follow relative URLs, so katex.min.css arrived without its fonts/KaTeX_*.woff2 and every
page with math asked the site for fonts it did not have. This hook downloads those files from the stylesheet's CDN once,
into .cache/vendor/ (the paths carry the package versions, so they never change), and copies them next to the
stylesheet in the built site.
"""

import re
import shutil
import urllib.request
from pathlib import Path
from urllib.parse import urljoin, urlparse

from mkdocs.exceptions import PluginError

CDN = "https://cdn.jsdelivr.net/npm/"
TARGET = "assets/external/cdn.jsdelivr.net/npm"
# url(...) in a stylesheet that is relative: no scheme, no leading slash, not a data: URI
RELATIVE_URL = re.compile(r"url\(\s*([\"']?)(?![a-z]+:|/)(?P<url>[^)'\"#?]+)[^)'\"]*\1\s*\)")


def fetch(url, cached):
    if not cached.exists():
        cached.parent.mkdir(parents=True, exist_ok=True)
        try:
            with urllib.request.urlopen(url, timeout=30) as response:
                data = response.read()
        except OSError as e:
            raise PluginError(f"vendor_css_assets: could not download {url}: {e}") from e
        cached.write_bytes(data)
    return cached


def on_post_build(config, **kwargs):
    cache = Path(config.config_file_path).parent / ".cache" / "vendor"
    site = Path(config.site_dir) / TARGET
    for sheet in config.extra_css:
        if not sheet.startswith(CDN):
            continue
        css = fetch(sheet, cache / sheet[len(CDN):]).read_text(encoding="utf-8")
        for match in RELATIVE_URL.finditer(css):
            url = urljoin(sheet, match.group("url"))
            path = urlparse(url).path.removeprefix(urlparse(CDN).path)
            if not url.startswith(CDN) or ".." in path:
                raise PluginError(f"vendor_css_assets: {sheet} references {url}, outside {CDN}")
            cached = fetch(url, cache / path)
            (site / path).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(cached, site / path)
