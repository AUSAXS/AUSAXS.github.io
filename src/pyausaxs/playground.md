---
title: pyAUSAXS playground - AUSAXS
description: "Try pyAUSAXS in your browser: write Python, calculate and fit SAXS profiles of your own structures and data, with nothing to install. Everything runs locally."
hide:
  - navigation
  - toc
---

# pyAUSAXS playground

Write and run pyAUSAXS code right here, with nothing to install, on the example files or on your own structures and data.

<div class="ausaxs-local" markdown>
:material-shield-lock-outline:{ .ausaxs-local__icon }

<div markdown>
**Everything runs locally, on your own computer.** Python and pyAUSAXS run inside this browser tab, with [Pyodide](https://pyodide.org/). Uploading a file only copies it into a virtual folder in the memory of this page. Nothing is sent to a server, and the files are gone when you close or reload the page. The only network traffic is the one-time download of Python and pyAUSAXS.
</div>
</div>

<div id="ausaxs-playground" class="ausaxs-playground">
  <p class="ausaxs-playground__fallback">The playground needs JavaScript to run Python in your browser.</p>
</div>

**Tips.** Press **Run**, or <kbd>Ctrl</kbd>+<kbd>Enter</kbd>, to run the code. Every run starts from scratch, with the [default settings](reference/settings.md). The example files `2epe.pdb`, `2epe.dat` (the structure of lysozyme, and a SAXS measurement of it) and `Ag_crystal.cif` (a silver nanoparticle) are already in the virtual folder. To use your own files, upload them, or drag them anywhere onto this page, and open them by name. Files your code writes, such as a fitted curve, can be saved to your computer from the list of files. Your code is kept in this browser, so it is still there next time.

The first run downloads Python and pyAUSAXS, about 25 MB, which can take a minute; after that the browser keeps them. The browser version is the same pyAUSAXS that `pip` installs, but it runs on a single thread and with less memory, so large structures and long calculations are slower than on your own machine. To go further, [install pyAUSAXS](first-steps.md#installation), and see the [guides](scattering-profiles.md) and the [API reference](reference/index.md) for what it can do.

<!-- The starting scripts of the playground, hidden by its stylesheet. The first line of each names it, and the first
     is the default. playground.js reads them, and tests/examples/run_examples.mjs runs them. -->
<div class="ausaxs-playground__templates" markdown>

```python {.playground}
# Your own files
# Upload a structure (PDB, mmCIF or XYZ) and, if you have one,
# a SAXS dataset (q, I, error), and put their names below.
# Until then, this uses the example files.
import os
import pyausaxs as ausaxs
import matplotlib.pyplot as plt

files = sorted(f for f in os.listdir() if os.path.isfile(f))
print("Files in the virtual folder:", ", ".join(files))

structure = "2epe.pdb"  # e.g. "my_protein.pdb"
data = "2epe.dat"       # e.g. "my_data.dat", or None for just the profile

mol = ausaxs.create_molecule(structure)
mol.hydrate()
print(f"Radius of gyration: {mol.Rg():.1f} Å")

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
import pyausaxs as ausaxs
import matplotlib.pyplot as plt

mol = ausaxs.create_molecule("2epe.pdb")
mol.hydrate()       # place a hydration shell around it
q, I = mol.debye()  # its SAXS profile

plt.semilogy(q, I)
plt.xlabel("q [Å⁻¹]")
plt.ylabel("I(q)")
plt.show()
```

```python {.playground}
# Fit to data, and save the fit
import numpy as np
import pyausaxs as ausaxs
import matplotlib.pyplot as plt

mol = ausaxs.create_molecule("2epe.pdb")
mol.hydrate()
ausaxs.settings.exv(ausaxs.ExvModel.fraser)
ausaxs.settings.fit(fit_excluded_volume=True)
fit = mol.fit("2epe.dat")
print(f"Reduced chi-square: {fit.chi2r():.2f}")

# the data and the fitted curve, as a file you can download from the list below
q, I, Ierr = fit.data_curve()
np.savetxt("fit.dat", np.column_stack([q, I, Ierr, fit.fitted_curve()]), header="q I Ierr I_fit")
print("Wrote fit.dat")

fit.plot()
plt.show()
```

```python {.playground}
# Compare excluded volume models
import pyausaxs as ausaxs
import matplotlib.pyplot as plt

mol = ausaxs.create_molecule("2epe.pdb")
mol.hydrate()
data = ausaxs.read_data("2epe.dat")
q, I, Ierr = data.data()
plt.errorbar(q, I, Ierr, fmt=".", color="gray", label="data")

for model in (ausaxs.ExvModel.simple, ausaxs.ExvModel.fraser, ausaxs.ExvModel.grid):
    ausaxs.settings.exv(model)
    fit = mol.fit(data)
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
import numpy as np
import pyausaxs as ausaxs
import matplotlib.pyplot as plt

ausaxs.settings.histogram(bin_width=0.05)
q = np.linspace(0.01, 10, 2000)
mol = ausaxs.create_molecule("Ag_crystal.cif")  # 201 silver atoms, about 2 nm across
_, I = mol.debye_raw(q, form_factors=True)      # in vacuum: no hydration or excluded volume

plt.semilogy(q, I)
plt.xlabel("q [Å⁻¹]")
plt.ylabel("I(q)")
plt.show()
```

</div>
