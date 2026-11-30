"""Serve CodeMirror, the editor of the playground, from the site rather than from jsDelivr.

The files are the PACKAGES of src/javascripts/playground.js, which loads them from
assets/external/cdn.jsdelivr.net/npm/, next to the files Material's privacy plugin downloads (fonts, KaTeX). They are
downloaded from jsDelivr once, into .cache/vendor/ (the paths carry their versions, so they never change), and copied
into the built site. A visit to the playground then contacts no server but the site's own until Python is started.
"""

import re
import shutil
import urllib.request
from pathlib import Path

from mkdocs.exceptions import PluginError

CDN = "https://cdn.jsdelivr.net/npm/"
TARGET = "assets/external/cdn.jsdelivr.net/npm"
# the block of PACKAGES in playground.js, and an entry of it, "name": "package@version/file.js"
BLOCK = re.compile(r"const PACKAGES = \{(.*?)\n\s*\};", re.S)
ENTRY = re.compile(r'"[^"]+":\s*"((?:@[\w.-]+/)?[\w.-]+@[\w.-]+/[\w./-]+\.js)"')


def packages(docs_dir):
    source = (Path(docs_dir) / "javascripts" / "playground.js").read_text(encoding="utf-8")
    block = BLOCK.search(source)
    paths = ENTRY.findall(block.group(1)) if block else []
    if not paths or any(".." in p for p in paths):
        raise PluginError("vendor_codemirror: could not read PACKAGES from playground.js")
    return paths


def on_post_build(config, **kwargs):
    cache = Path(config.config_file_path).parent / ".cache" / "vendor"
    site = Path(config.site_dir) / TARGET
    for path in packages(config.docs_dir):
        cached = cache / path
        if not cached.exists():
            cached.parent.mkdir(parents=True, exist_ok=True)
            try:
                with urllib.request.urlopen(CDN + path, timeout=30) as response:
                    data = response.read()
            except OSError as e:
                raise PluginError(f"vendor_codemirror: could not download {CDN + path}: {e}") from e
            cached.write_bytes(data)
        (site / path).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(cached, site / path)
