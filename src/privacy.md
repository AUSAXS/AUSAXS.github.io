---
title: Privacy - AUSAXS
description: "What the AUSAXS website stores in your browser and which servers it contacts: no cookies, no analytics, and the playground runs entirely on your own computer."
hide:
  - navigation
---

# Privacy

This website has no cookies, no analytics and no advertising, and nobody behind it collects anything about its visitors. It is a static website: there is no server of ours that receives your data. This page lists what your browser fetches from where, and what the site keeps in your browser, and how to delete it.

## Who serves the site

The site is hosted by **GitHub Pages**. Like any web server, GitHub receives the IP address of your browser with every request, and may log it for security; see the [GitHub privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). The fonts, scripts and styles of the site are served by GitHub Pages too, not by Google Fonts or a content delivery network.

The header shows the latest release of AUSAXS and its stars on GitHub, which your browser asks GitHub for (`api.github.com`) once per visit.

## The playground and the Run buttons

The [playground](playground/notebook.md) and the **Run** buttons of the [pyAUSAXS guides](pyausaxs/index.md) run Python inside your browser, with [Pyodide](https://pyodide.org/). Your code and your files are never sent anywhere: they stay on your computer.

To run, your browser downloads Python and its packages, about 25 MB, from two other servers:

- **jsDelivr** (`cdn.jsdelivr.net`): Pyodide, numpy, matplotlib, and the code completion of the notebook;
- **PyPI** (`pypi.org` and `files.pythonhosted.org`): pyAUSAXS.

This happens when you start Python, the first time you press **Run**, **Fit** or upload a file, and not before. Your browser keeps the downloads, so later visits do not download them again; but each time Python starts, it asks PyPI whether a newer pyAUSAXS is out. On a later visit to the playground, Python starts on its own once the page is open, to list your files. These servers receive your IP address like any server does; see the privacy policies of [jsDelivr](https://www.jsdelivr.com/terms/privacy-policy-jsdelivr-net) and the [Python Software Foundation](https://policies.python.org/python.org/Privacy-Notice/).

## What the site keeps in your browser

Only what the site needs to work as you would expect, in your browser's storage for this site, which no server reads:

| What | Where | Why |
|---|---|---|
| Python and its packages | Cache Storage | so they are downloaded only once |
| The files of the playground folder: your uploads, and the files your code writes | IndexedDB | so they are still there when you come back |
| The cells of the notebook | Local storage | the same |
| The choices of [Online fitting](playground/fit.md), the display settings of the notebook, the example files you hid, and whether you closed the note that everything runs locally | Local storage | so the pages stay as you set them |
| The colour scheme you chose, and the release and stars of AUSAXS from GitHub | Local and session storage | the same; set by the theme of the site, [Material for MkDocs](https://squidfunk.github.io/mkdocs-material/) |

None of it is used to recognise you, and none of it leaves your computer.

## Deleting it

**Clear files** and **Reset notebook** in the playground delete your files and your cells. The button below deletes everything the site keeps in your browser, Python included, which is downloaded again the next time you run it. Your browser's settings for the data of this site do the same.

<div id="ausaxs-forget" class="ausaxs-forget">
  <p>Deleting the data of the site needs JavaScript; your browser's settings can do it too.</p>
</div>

## Questions

The [About](about.md) page says who develops AUSAXS. For questions about this page, open an issue on [GitHub](https://github.com/AUSAXS/AUSAXS/issues).
