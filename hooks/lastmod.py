"""Give each page the date its source last changed, for the <lastmod> of sitemap.xml.

MkDocs dates every page with the build date, so each daily rebuild marked all pages as changed, and Google ignores a
lastmod it cannot trust. The date is now the last commit that touched the page's source file. The reference pages
fetched by scripts/fetch_docs.py are not in this repository, so the fetch script writes the date of their last commit
in their own repository into their front matter as `lastmod`, which takes precedence here.

A page without a commit, e.g. a new file not yet committed, keeps the build date. The Pages workflow checks out the
full history, since a shallow clone would date every page with its one commit.
"""

import subprocess
from pathlib import Path


def git_date(path: str) -> str | None:
    result = subprocess.run(
        ["git", "log", "-1", "--format=%cs", "--", Path(path).name],
        cwd=Path(path).parent, capture_output=True, text=True,
    )
    if result.returncode != 0:
        return None
    return result.stdout.strip() or None


def on_page_markdown(markdown: str, page, **kwargs) -> str:
    if date := page.meta.get("lastmod") or git_date(page.file.abs_src_path):
        page.update_date = str(date)
    return markdown
