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

> [!TIP]
> <kbd>Ctrl</kbd>+<kbd>Enter</kbd> runs a cell, <kbd>Shift</kbd>+<kbd>Enter</kbd> runs it and moves to the next, and <kbd>Ctrl</kbd>+<kbd>Space</kbd> shows completions with their documentation.

**Limits.** The first run downloads Python and pyAUSAXS, about 25 MB; after that the browser keeps them. The web version runs on a single thread and has no GPU support, so for large structures or heavier calculations, [install pyAUSAXS](../pyausaxs/first-steps.md#installation) with `pip`. Browsers may delete the files of a site when the disk runs short, so keep copies of your own. The [guides](../pyausaxs/scattering-profiles.md) and the [API reference](../pyausaxs/reference/index.md) show what pyAUSAXS can do.

**Links.** A link can open the notebook at one of its examples, and add files from other sites to the playground folder: `https://ausaxs.github.io/playground/notebook/?example=<name of the example>&file=<https URL>`, with one `file` per file. The visitor is asked before the files are downloaded, and a `.gz` file is unpacked.

<!-- The examples of the playground, hidden by its stylesheet. A {.playground} block starts an example, named by the
     comment on its first line, and the {.playground .continue} blocks after it are its further cells. The first example
     is the starting one. playground.js reads them, and tests/examples/run_examples.mjs runs them. -->
<div class="ausaxs-playground__templates" markdown>

```python {.playground}
# Introduction to the playground
# 1. Files: the playground folder holds the example files and anything you
# add with "Add files". Your code opens them by name, as on your own disk.
import os

for name in sorted(os.listdir()):
    if os.path.isfile(name):
        print(f"{name:<16} {os.path.getsize(name):>9,} bytes")

# Read a file as usual: the start of the dataset. AUSAXS skips the header
# lines, and reads the columns q, I and the error of I.
with open("2epe.dat") as f:
    print("".join(f.readlines()[:6]))
```

```python {.playground .continue}
# 2. Load a structure and a dataset, and look at them.
# To use your own, put the names of your uploads here.
import pyausaxs as ausaxs

mol = ausaxs.create_molecule("2epe.pdb")
x, y, z, weights, form_factors = mol.atoms()
print(f"{len(x)} atoms, radius of gyration {mol.Rg():.1f} Å")

data = ausaxs.read_data("2epe.dat")
q, I, Ierr = data.data()
print(f"{len(q)} data points, q from {q[0]:.3f} to {q[-1]:.3f} Å⁻¹")
```

```python {.playground .continue}
# 3. Place a hydration shell, fit the structure to the data, and plot the fit
import matplotlib.pyplot as plt

mol.hydrate()
fit = mol.fit(data)
print(f"Reduced chi-square: {fit.chi2r():.2f}")
fit.plot()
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
