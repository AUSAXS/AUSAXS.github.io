---
title: pyAUSAXS notebook online - AUSAXS
description: "Use pyAUSAXS in your browser: a notebook to calculate and fit SAXS profiles of your own structures and data, with nothing to install. Everything runs locally."
hide:
  - navigation
  - toc
---

# AUSAXS playground

<nav class="ausaxs-modes" aria-label="Pages of the AUSAXS playground" markdown>
[Online fitting](fit.md){ .ausaxs-modes__item }
[Python notebook](notebook.md){ .ausaxs-modes__item .ausaxs-modes__item--current aria-current="page" }
</nav>

Use pyAUSAXS right here, with nothing to install: a notebook of Python cells, run on the example files or on your own structures and data. For a fit without code, use [Online fitting](fit.md); it shares the playground folder with this notebook.

<div class="ausaxs-local" markdown>
:material-shield-lock-outline:{ .ausaxs-local__icon }

<div markdown>
**Everything runs locally, on your own computer.** Python and pyAUSAXS run inside this browser tab with [Pyodide](https://pyodide.org/), and your files and code are never sent to a server. The only network traffic is fetching Python and pyAUSAXS; see the [privacy page](../privacy.md).
</div>
</div>

<div id="ausaxs-notebook" class="ausaxs-playground">
  <p class="ausaxs-playground__fallback">The playground needs JavaScript to run Python in your browser.</p>
</div>

**How it works.** The cells run one after another in the same Python session, like a Jupyter notebook: a cell can use what the cells before it defined, and the [settings](../pyausaxs/reference/settings.md) carry over. Run a cell with its ▶ button or <kbd>Ctrl</kbd>+<kbd>Enter</kbd>, or with <kbd>Shift</kbd>+<kbd>Enter</kbd> to move on to the next. **Run all** starts over from the top, with the default settings, and keeps the running cell in view until you scroll yourself; while anything runs, it turns into **Stop**. While you type, completions pop up, such as the methods of a molecule after `mol.`, with their documentation; <kbd>Ctrl</kbd>+<kbd>Space</kbd> opens them at any time. The download button at the right of the toolbar saves the cells as a Python script, to carry on with [pyAUSAXS installed](../pyausaxs/first-steps.md#installation) on your own computer, and the cog sets the text size and the colours of the code. Your cells are kept in this browser as you type, so they are still there when you come back. Loading another script keeps the cells it replaces as your **Saved script**, at the top of the same menu, so they are never lost; to start over, load the first example, the starting notebook.

**Files.** The playground folder holds the example files `2epe.pdb` and `2epe.dat` (the structure of lysozyme, and a SAXS measurement of it) and `Ag_crystal.cif` (a silver nanoparticle), which the examples use; you can hide them from the list, but not remove them. Add your own with **Add files**, or drag them anywhere onto this page, and remove them all with **Clear all**. Each example names its files in its first lines, so to run it on your own, replace a name there with the name of your upload. Files your code writes, such as a fitted curve, appear in the list too, and can be saved to your computer from there. Browsers may delete the files of a site when the disk runs short, and Safari after some weeks without a visit, so keep your own copies.

**Limits.** The first run downloads Python and pyAUSAXS, about 25 MB, which can take a minute; after that the browser keeps them. It is the same pyAUSAXS that `pip` installs, but it runs on a single thread and with less memory, so large structures and long calculations are slower than on your own machine. For those, [install pyAUSAXS](../pyausaxs/first-steps.md#installation). The [guides](../pyausaxs/scattering-profiles.md) and the [API reference](../pyausaxs/reference/index.md) show what it can do.

<!-- The examples of the playground, hidden by its stylesheet. A {.playground} block starts an example, named by the
     comment on its first line, and the {.playground .continue} blocks after it are its further cells. The first example
     is the starting one. playground.js reads them, and tests/examples/run_examples.mjs runs them. -->
<div class="ausaxs-playground__templates" markdown>

```python {.playground}
# Your own files
# Upload a structure (PDB, mmCIF or XYZ) and, if you have one, a SAXS
# dataset (q, I, error), and put their names below. Until then, this
# uses the example files.
structure = "2epe.pdb"  # e.g. "my_protein.pdb"
data = "2epe.dat"       # e.g. "my_data.dat", or None for just the profile

import os
import pyausaxs as ausaxs
import matplotlib.pyplot as plt

files = sorted(f for f in os.listdir() if os.path.isfile(f))
print("Files in the playground folder:", ", ".join(files))
```

```python {.playground .continue}
# Read the structure, and place a hydration shell around it
mol = ausaxs.create_molecule(structure)
mol.hydrate()
print(f"Radius of gyration: {mol.Rg():.1f} Å")
```

```python {.playground .continue}
# Fit it to the data, or calculate its profile without data
if data:
    fit = mol.fit(data)
    print(f"Reduced chi-square: {fit.chi2r():.2f}")
    for name, (value, lower, upper) in fit.fit_parameters().items():
        print(f"  {name} = {value:.4g}  {lower:+.2g} / {upper:+.2g}")
    fit.plot()
else:
    q, I = mol.debye()
    plt.semilogy(q, I)
    plt.xlabel("q [Å⁻¹]")
    plt.ylabel("I(q)")
plt.show()
```

```python {.playground}
# SAXS profile of a structure
# The file: put the name of your own upload here
structure = "2epe.pdb"

import pyausaxs as ausaxs
import matplotlib.pyplot as plt

mol = ausaxs.create_molecule(structure)
mol.hydrate()       # place a hydration shell around it
q, I = mol.debye()  # its SAXS profile

plt.semilogy(q, I)
plt.xlabel("q [Å⁻¹]")
plt.ylabel("I(q)")
plt.show()
```

```python {.playground}
# Fit to data, and save the fit
# The files: put the names of your own uploads here
structure = "2epe.pdb"
data = "2epe.dat"

import numpy as np
import pyausaxs as ausaxs
import matplotlib.pyplot as plt

mol = ausaxs.create_molecule(structure)
mol.hydrate()
ausaxs.settings.exv(ausaxs.ExvModel.fraser)
ausaxs.settings.fit(fit_excluded_volume=True)
fit = mol.fit(data)
print(f"Reduced chi-square: {fit.chi2r():.2f}")
fit.plot()
plt.show()
```

```python {.playground .continue}
# Save the data and the fitted curve, as a file you can download from the list above
output = "fit.dat"

q, I, Ierr = fit.data_curve()
np.savetxt(output, np.column_stack([q, I, Ierr, fit.fitted_curve()]), header="q I Ierr I_fit")
print("Wrote", output)
```

```python {.playground}
# Compare excluded volume models
# The files: put the names of your own uploads here
structure = "2epe.pdb"
data = "2epe.dat"

import pyausaxs as ausaxs
import matplotlib.pyplot as plt

mol = ausaxs.create_molecule(structure)
mol.hydrate()
measurement = ausaxs.read_data(data)
```

```python {.playground .continue}
# Fit with each model, and plot the fits on the data
q, I, Ierr = measurement.data()
plt.errorbar(q, I, Ierr, fmt=".", color="gray", label="data")
for model in (ausaxs.ExvModel.simple, ausaxs.ExvModel.fraser, ausaxs.ExvModel.grid):
    ausaxs.settings.exv(model)
    fit = mol.fit(measurement)
    print(f"{model.name:>6}: reduced chi-square {fit.chi2r():.2f}")
    plt.plot(fit.data_curve()[0], fit.fitted_curve(), label=model.name)

plt.yscale("log")
plt.xlabel("q [Å⁻¹]")
plt.ylabel("I(q)")
plt.legend()
plt.show()
```

```python {.playground}
# Scattering of a nanoparticle
# The file: put the name of your own upload here
structure = "Ag_crystal.cif"  # 201 silver atoms, about 2 nm across

import numpy as np
import pyausaxs as ausaxs
import matplotlib.pyplot as plt

ausaxs.settings.histogram(bin_width=0.05)
q = np.linspace(0.01, 10, 2000)
mol = ausaxs.create_molecule(structure)
_, I = mol.debye_raw(q, form_factors=True)      # in vacuum: no hydration or excluded volume

plt.semilogy(q, I)
plt.xlabel("q [Å⁻¹]")
plt.ylabel("I(q)")
plt.show()
```

</div>
