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
**Everything runs locally, on your own computer.** AUSAXS runs inside this browser tab, with [Pyodide](https://pyodide.org/). Uploading a file only copies it into the playground folder, which this browser keeps on your computer and shares with the [Python notebook](notebook.md). Nothing is sent to a server. The only network traffic is the download of Python and AUSAXS, once, and a check for a newer AUSAXS whenever Python starts; the [privacy page](../privacy.md) has the details.
</div>
</div>

<div id="ausaxs-fit" class="ausaxs-fit">
  <p class="ausaxs-playground__fallback">Online fitting needs JavaScript to run AUSAXS in your browser.</p>
</div>

## How the fit works
AUSAXS calculates the scattering of the structure with the Debye equation, with a hydration shell around it and its excluded volume, and fits `a·I(q) + b` to the data: a scale `a`, a constant background `b`, and the strength of the hydration shell `cw`. Under **Options** you can choose the [excluded volume model](../pyausaxs/scattering-profiles.md#excluded-volume-models), fit its scale `cx` or the solvent density `cr` as well, and limit the q range. The [fitting guide](../pyausaxs/fitting.md) explains the parameters and the reduced χ² in more detail.

**Files.** The structure can be a PDB, mmCIF or XYZ file. The dataset is a text file with columns q, I and the error of I; the unit of q, Å⁻¹ or nm⁻¹, is guessed from its values, or set under **Options**. Without a dataset, AUSAXS calculates the profile of the structure from q = 10⁻⁴ to 0.5 Å⁻¹. The fitted curve can be downloaded as a text file with columns q, I, its error and the fit.

**Going further.** **Open in notebook** opens the Python code of the fit in the [Python notebook](notebook.md), to change it or build on it, and **Download script** saves it to run on your own computer. The first fit downloads Python and AUSAXS, about 25 MB, which can take a minute; after that the browser keeps them. Large structures are slower here than with the [installed AUSAXS](../getting-started/installation.md), which also has the GUI and the command-line tools.

If you use the results in published work, please [cite AUSAXS](../documentation/citing.md).
