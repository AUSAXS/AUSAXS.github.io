---
title: Getting started with pyAUSAXS - AUSAXS
description: "pyAUSAXS quick start: install the package, read a PDB structure and SAXS data, calculate and fit a profile, and control units, q range and settings."
---

# First steps with pyAUSAXS

## Installation
Start by installing pyAUSAXS with:
```bash
python -m pip install pyausaxs
```
To include plotting and the [graphical interface](../documentation/cli/fit.md#graphical-user-interface), make sure to install the additional dependencies as `pyausaxs[all]`. Check that it works with:
```bash
python -c "import pyausaxs; print(pyausaxs.__version__)"
```
If it fails, see the [troubleshooting](../getting-started/troubleshooting.md) page.

## Following along with the guides

To make it easier for you to follow along with the guides, all code blocks can be run directly in your browser. Clicking the button for the first time will install a WebAssembly distribution of Python, including a custom pyAUSAXS version built for this. All code blocks are also editable, so feel free to experiment. A more feature-rich web editor is available in the [playground](../playground/notebook.md).

> [!TIP]
> If you prefer to follow along locally, make sure to download the two files [2epe.pdb](https://raw.githubusercontent.com/AUSAXS/AUSAXS/master/tests/files/2epe.pdb) and [2epe.dat](https://raw.githubusercontent.com/AUSAXS/AUSAXS/master/tests/files/2epe.dat).

## The building blocks
??? example "Plotting helper"

    The examples on this page draw their plots with this function, so that they show only the pyAUSAXS calls. It runs by itself before them.

    ```python {.run .setup}
    import matplotlib.pyplot as plt

    def plot(x=None, curves=None, data=None, reference=None, logx=False, logy=True, xlabel="q [Å⁻¹]", ylabel="I(q)", **style):
        """Plot a curve, or a dict {label: curve} of curves, against x.
        data:      measured data (q, I, Ierr), drawn as points with error bars
        reference: a (label, curve) pair, drawn as a black dashed line, e.g. an exact result
        """
        if data is not None:
            plt.errorbar(*data, fmt=".", color="gray", label="data")
        if isinstance(curves, dict):
            for label, y in curves.items():
                plt.plot(x, y, label=label, **style)
        elif curves is not None:
            plt.plot(x, curves, **style)
        if reference is not None:
            plt.plot(x, reference[1], "k--", label=reference[0])
        if logx:
            plt.xscale("log")
        if logy:
            plt.yscale("log")
        plt.xlabel(xlabel)
        plt.ylabel(ylabel)
        if plt.gca().get_legend_handles_labels()[1]:
            plt.legend()
        plt.show()
    ```

**Molecules.** `ausaxs.create_molecule` reads a PDB, mmCIF or XYZ file:
```python {.run}
import pyausaxs as ausaxs

mol = ausaxs.create_molecule("2epe.pdb")
mol.hydrate()              # place a hydration shell around it
q, I = mol.debye()         # its SAXS profile
print(f"radius of gyration: {mol.Rg():.1f} Å")
plot(q, I)
```
A molecule can also be built from arrays, `ausaxs.create_molecule(x, y, z, weights)`, with the coordinates in Å and the scattering weight of each point, or from a structure read with [`ausaxs.read_pdb`](reference/data.md#structure-files), which also gives its records as arrays. See [`create_molecule`](reference/molecules.md#create_molecule).

**Datasets.** `ausaxs.read_data` reads a measured profile, with columns q, I and its error:
```python {.run .continue}
data = ausaxs.read_data("2epe.dat")
q, I, Ierr = data.data()
print(f"{len(q)} points, q from {q[0]:.3f} to {q[-1]:.3f} Å⁻¹")
plot(data=(q, I, Ierr))
```
For data already in memory, `ausaxs.create_datafile(q, I, Ierr)` builds a dataset from three arrays, with q in Å⁻¹.

**Fit results.** `mol.fit(data)` fits the molecule to a dataset:
```python {.run .continue}
fit = mol.fit(data)
print(f"reduced chi-square: {fit.chi2r():.2f}")
q, I, Ierr = fit.data_curve()  # the data used in the fit
I_fit = fit.fitted_curve()     # the model at the same q values
plot(q, {"fit": I_fit}, data=(q, I, Ierr))
```
`mol.fit` also takes the path of a data file directly, and `fit.plot()` draws the fit with its residuals.

**Settings.** `ausaxs.settings` holds the options of every calculation. A change applies to everything calculated after it, until `ausaxs.settings.reset()`:
```python {.run .continue}
q, I_saxs = mol.debye()
ausaxs.settings.scattering(radiation="neutron")
_, I_sans = mol.debye()
plot(q, {"SAXS": I_saxs/I_saxs[0], "SANS": I_sans/I_sans[0]}, ylabel="I(q)/I(0)")
```

## Units and q range
q is in Å⁻¹ everywhere; data files in nm⁻¹ are converted when read. The default q axis runs from 10⁻⁴ to 0.5 Å⁻¹, and data outside it is removed when read:
```python
ausaxs.settings.histogram(qmax=1.0)    # widen the q range before reading the data
ausaxs.settings.histogram(unit="nm")   # if the unit of q in a file is guessed wrong
```

## Next steps
- [Calculate SAXS profiles](scattering-profiles.md).
- [Fit structures to data](fitting.md).
- Look up a function or setting in the [API reference](reference/index.md).
