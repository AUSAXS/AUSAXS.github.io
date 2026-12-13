---
title: Privacy - AUSAXS
description: "What the AUSAXS website stores in your browser and which servers it contacts: no cookies, no analytics, and the playground runs entirely on your own computer."
hide:
  - navigation
---

# Privacy

This website has no cookies, no analytics and no advertising, and nobody behind it collects anything about its visitors. It is a static website: there is no server of ours that receives your data. This page lists what your browser fetches from where, and what the site keeps in your browser, and how to delete it.

## Who serves the site

The site is hosted by **GitHub Pages**. Like any web server, GitHub receives the IP address of your browser with every request, and may log it for security; see the [GitHub privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). The header shows the latest release of AUSAXS and its stars on GitHub, which your browser asks GitHub for (`api.github.com`) once per visit.

## The playground and the Run buttons

The [playground](playground/notebook.md) and the **Run** buttons of the [pyAUSAXS guides](pyausaxs/index.md) run Python inside your browser, with [Pyodide](https://pyodide.org/). Your code and your files are never sent anywhere: they stay on your computer.

To run, your browser downloads Python and its packages, about 25 MB, from two other servers:

- **jsDelivr** (`cdn.jsdelivr.net`): Pyodide, numpy, matplotlib, and the code completion of the notebook;
- **PyPI** (`pypi.org` and `files.pythonhosted.org`): pyAUSAXS.

This happens _only_ when you start Python, by pressing **Run**, **Run all** or **Fit**, or <kbd>Ctrl</kbd>+<kbd>Space</kbd> in the notebook, for completions. Your browser keeps the downloads, so later runs do not download them again; but each time Python starts, it asks PyPI whether a newer pyAUSAXS is out. These servers receive your IP address like any server does; see the privacy policies of [jsDelivr](https://www.jsdelivr.com/terms/privacy-policy-jsdelivr-net) and the [Python Software Foundation](https://policies.python.org/python.org/Privacy-Notice/).

A link to the notebook, for instance from a tutorial, can name files to add to the playground folder. The page then asks you before it downloads them from the sites the link names, and adds nothing if you decline.

## What the site keeps in your browser

Only what the site needs to work as you would expect, in your browser's storage for this site, which no server reads:

| What | Where | Why |
|---|---|---|
| Python and its packages | Cache Storage | so they are downloaded only once |
| The files of the playground folder: your uploads, and the files your code writes | IndexedDB | so they are still there when you come back |
| The cells of the notebook, and your saved script | Local storage | so your scripts are also there when you come back |
| The choices of [Online fitting](playground/fit.md), the display settings of the notebook, which example files it lists, and the notices you closed there | Local storage | so the pages stay as you set them |
| The colour scheme you chose, and the release and stars of AUSAXS from GitHub | Local and session storage | the same; set by the theme of the site, [Material for MkDocs](https://squidfunk.github.io/mkdocs-material/) |

None of it is used to recognise you, and none of it leaves your computer.

## Deleting it

**Clear all** in the file list of the playground deletes your files, and loading an example replaces your cells, which are then kept as your saved script. The button below deletes everything the site keeps in your browser, Python included, which is downloaded again the next time you run it. Your browser's settings for the data of this site do the same.

<div id="ausaxs-forget" class="ausaxs-forget">
  <p>Deleting the data of the site needs JavaScript; your browser's settings can do it too.</p>
</div>

## Questions

To see who is behind the site, see the [About](about.md) page. For questions about this page, open an issue on [GitHub](https://github.com/AUSAXS/AUSAXS/issues).
