---
title: "pyAUSAXS: SAXS and SANS calculations in Python"
description: "pyAUSAXS is the Python package of AUSAXS: calculate SAXS and SANS profiles of atomic structures and fit them to data from Python, with NumPy arrays."
hide:
  - navigation
  - toc
---

<div class="ausaxs-hero" markdown>

<div class="ausaxs-lockup ausaxs-lockup--long">
  <!-- Inline copy of assets/logo.svg, so extra.css can theme and animate it. -->
  <svg class="ausaxs-mark" xmlns="http://www.w3.org/2000/svg" viewBox="0 6 60 52" aria-hidden="true">
    <defs>
      <radialGradient id="pyausaxs-sphere" cx="0.36" cy="0.32" r="0.75">
        <stop offset="0" stop-color="#fff1b8"/>
        <stop offset="0.45" stop-color="#e3b341"/>
        <stop offset="1" stop-color="#8f620b"/>
      </radialGradient>
    </defs>
    <line class="beam" x1="2" y1="32" x2="10" y2="32" stroke-width="2.6" stroke-linecap="round" opacity="0.45"/>
    <circle class="particle" cx="19" cy="32" r="9.5" fill="url(#pyausaxs-sphere)"/>
    <path class="wave wave-1" d="M33.55 19.79 A19 19 0 0 1 33.55 44.21" fill="none" stroke-width="4.2" stroke-linecap="round" opacity="1"/>
    <path class="wave wave-2" d="M40.45 14.00 A28 28 0 0 1 40.45 50.00" fill="none" stroke-width="3.6" stroke-linecap="round" opacity="0.68"/>
    <path class="wave wave-3" d="M47.34 8.22 A37 37 0 0 1 47.34 55.78" fill="none" stroke-width="3.0" stroke-linecap="round" opacity="0.4"/>
  </svg>
  <h1 class="ausaxs-wordmark">py<span class="au">AU</span>SAXS</h1>
</div>

<p class="ausaxs-tagline">The AUSAXS engine in Python: scattering profiles and fits, as NumPy arrays.</p>

[First steps](first-steps.md){ .md-button .md-button--primary }
[Try it in your browser](../playground/notebook.md){ .md-button }

</div>

pyAUSAXS is the Python interface to <span class="ausaxs-name"><span class="au">AU</span>SAXS</span>. It runs the same C++ engine as the command-line tools, and returns every result as a NumPy array. Read a structure, add a hydration shell, calculate its SAXS profile and fit it to data, all in a few lines of Python:

```python {.run}
import pyausaxs as ausaxs
import matplotlib.pyplot as plt

mol = ausaxs.create_molecule("2epe.pdb")
mol.hydrate()
q, I = mol.debye()                 # the SAXS profile, as two numpy arrays
fit = mol.fit("2epe.dat")          # fit it to a measurement
fit.plot()                         # the data, the fitted profile and the residuals
plt.show()
```

It installs with `pip`, and comes with prebuilt libraries for Linux, macOS and Windows:
```bash
python -m pip install pyausaxs
```

## Why use AUSAXS from Python?
- **A straightforward Python workflow.** With just a bit of Python you can read a structure, calculate its profile, and fit it to data, without learning a new command-line interface or its arguments. Results come back as NumPy arrays, ready to inspect, plot, or use in the rest of your script.
- **Fits into your own analysis.** For more advanced integration, pass structures, coordinates, or measured data in from your own code and use the resulting profiles in whatever analysis tool you need: from PyTorch model training with [the gradient of the Debye equation](gradients.md) to [analysis of MD trajectories](trajectories.md).
- **High performance when it matters.** pyAUSAXS delegates the numerical work to the compiled AUSAXS C++ backend, so large parameter scans do not require giving up Python. A hydrated lysozyme profile takes milliseconds, making high-throughput calculations practical for an [MD trajectory](trajectories.md), an ensemble or your own optimizer.
- **One installation, several ways to work.** `pip install pyausaxs` provides the Python API and prebuilt libraries for Linux, macOS and Windows. Optional extras add plotting and the graphical interface, while the same package also provides the `ausaxs` command-line tools, including `ausaxs plot`. Move between scripts, notebooks, the terminal and the [GUI](../documentation/cli/fit.md#graphical-user-interface) without maintaining separate installations.

## Guides

<div class="grid cards" markdown>

-   :material-rocket-launch-outline:{ .lg .middle } **[First steps](first-steps.md)**

    ---

    Install pyAUSAXS, and learn its building blocks: molecules, datasets, fit results and settings.

-   :ausaxs-xray:{ .lg .middle } **[SAXS profiles](scattering-profiles.md)**

    ---

    Calculate the scattering profile of a structure, with or without hydration shell and excluded volume.

-   :ausaxs-fit:{ .lg .middle } **[Fitting data](fitting.md)**

    ---

    Fit a structure to SAXS data, compare excluded volume models, or plug AUSAXS into your own fit.

-   :ausaxs-trajectory:{ .lg .middle } **[MD trajectories](trajectories.md)**

    ---

    Calculate the SAXS profile of every frame of a molecular dynamics trajectory, or of an ensemble.

-   :ausaxs-gradient:{ .lg .middle } **[Gradients](gradients.md)**

    ---

    Differentiate the Debye equation with respect to the atomic coordinates, for refinement and machine learning.

-   :material-shape-outline:{ .lg .middle } **[Geometric shapes](shapes.md)**

    ---

    Calculate the scattering of spheres, cylinders and any other homogeneous body you can describe.

</div>

The [applications](../applications/index.md) pages show pyAUSAXS next to the command line for [SAXS](../applications/saxs.md), [SANS](../applications/sans.md), [rigid-body refinement](../applications/rigid-body-refinement.md), [crystals and nanoparticles](../applications/crystals.md) and [powder diffraction](../applications/powder-diffraction.md). Every function and setting is listed in the [API reference](reference/index.md).

## Examples
Examples with a **Run** button run in your browser, with no installation: [Pyodide](https://pyodide.org/) runs Python there, with the same pyAUSAXS package that `pip` installs. You can edit the code before you run it. An example marked with ↳ next to its copy button builds on the examples before it, like a cell of a notebook, and running it also runs those. The first run downloads Python and pyAUSAXS, about 15 MB, and takes a few seconds; after that, the browser keeps them. To write your own code, or to try pyAUSAXS on your own structures and data, use the [notebook](../playground/notebook.md) of the AUSAXS playground.

The [pyAUSAXS examples](https://github.com/AUSAXS/pyAUSAXS/tree/master/examples) are complete, runnable scripts, from a basic Debye calculation to model fitting, distance histograms, crystal scattering and homogeneous shapes. The structure and data files they use are in the [test files](https://github.com/AUSAXS/pyAUSAXS/tree/master/tests/files) of the repository.

## Citing pyAUSAXS
If you use pyAUSAXS in published work, please [cite the relevant AUSAXS paper](../documentation/citing.md).