---
title: Fit SAXS data online - AUSAXS
description: "Fit an atomic structure to SAXS data online with AUSAXS, or calculate its SAXS profile: upload a PDB or mmCIF file and a dataset, with nothing to install. Nothing leaves your computer."
hide:
  - navigation
  - toc
---

# AUSAXS playground

<nav class="ausaxs-modes" aria-label="Pages of the AUSAXS playground" markdown>
[Online fitting](fit.md){ .ausaxs-modes__item .ausaxs-modes__item--current aria-current="page" }
[Python notebook](notebook.md){ .ausaxs-modes__item }
</nav>

Fit an atomic structure to a SAXS measurement, or calculate its SAXS profile, with nothing to install. Choose a structure and a dataset, and press **Fit**.

<div class="ausaxs-local" markdown>
:material-shield-lock-outline:{ .ausaxs-local__icon }

<div markdown>
**Everything runs locally, on your own computer.** AUSAXS runs inside this browser tab with [Pyodide](https://pyodide.org/), and your files are never sent to a server. The only network traffic is fetching Python and AUSAXS; see the [privacy page](../privacy.md).
</div>
</div>

<div id="ausaxs-fit" class="ausaxs-fit">
  <p class="ausaxs-playground__fallback">Online fitting needs JavaScript to run AUSAXS in your browser.</p>
</div>

**Open in notebook** continues with the Python code of the fit in the [Python notebook](notebook.md), and **Download script** saves it to run on your own computer. **Copy link to these settings** gives a link that opens this page with the same choices, to send to a colleague. It names your files but cannot carry them, so whoever opens it uploads their own copies. The first fit downloads Python and AUSAXS, about 25 MB. The web version runs on a single thread and has no GPU support, so for large structures, use the [installed AUSAXS](../getting-started/installation.md).

If you use the results in published work, please [cite AUSAXS](../documentation/citing.md).
