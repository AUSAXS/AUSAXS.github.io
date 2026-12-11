---
title: Calculating SAXS profiles in Python - AUSAXS
description: "Calculate SAXS profiles of proteins in Python with pyAUSAXS: hydration shell, excluded volume models, custom q values, distance histograms and Rg."
---

# Calculating SAXS profiles in Python

The SAXS profile of a molecule in solution, with its hydration shell and excluded volume. The [SAXS application page](../applications/saxs.md) explains the physics. For neutrons, see [SANS profiles](sans.md); for crystals and powders, see [crystals and powder patterns](crystals.md).

??? example "Plotting helper"

    The examples on this page draw their plots with this function, so that they show only the pyAUSAXS calls. It runs by itself before them.

    ```python {.run .setup}
    import matplotlib.pyplot as plt

    def plot(x=None, curves=None, logx=False, logy=True, xlabel="q [Å⁻¹]", ylabel="I(q)", **style):
        """Plot a curve, or a dict {label: curve} of curves, against x."""
        if isinstance(curves, dict):
            for label, y in curves.items():
                plt.plot(x, y, label=label, **style)
        else:
            plt.plot(x, curves, **style)
        if logx:
            plt.xscale("log")
        if logy:
            plt.yscale("log")
        plt.xlabel(xlabel)
        plt.ylabel(ylabel)
        if plt.gca().get_legend_handles_labels()[1]:
            plt.legend()
        plt.show()

    def plot_slice(atoms, waters, width=6):
        """Plot the atoms and waters within width/2 Å of the middle of the atoms along z, seen along z."""
        z0 = atoms[2].mean()
        for (x, y, z), label in ((atoms, "atoms"), (waters, "waters")):
            near = abs(z - z0) < width/2
            plt.scatter(x[near], y[near], s=8, label=label)
        plt.gca().set_aspect("equal")
        plt.xlabel("x [Å]")
        plt.ylabel("y [Å]")
        plt.legend()
        plt.show()
    ```

## The profile of a molecule
```python {.run}
import pyausaxs as ausaxs

mol = ausaxs.create_molecule("2epe.pdb")
mol.hydrate()
q, I = mol.debye()
plot(q, I)
```
At other q values, such as those of a measurement:
```python {.run .continue}
import numpy as np

q = np.linspace(0.01, 0.4, 40)
_, I = mol.debye(q)
plot(q, I, marker="o")
```

## The hydration shell
`hydrate()` places water molecules around the surface. Waters in the structure file form the shell until `hydrate()` replaces them, and `clear_hydration()` removes it:
```python {.run}
import pyausaxs as ausaxs

mol = ausaxs.create_molecule("2epe.pdb")
mol.hydrate()
x, y, z, weights, form_factors = mol.atoms()
wx, wy, wz, wweights = mol.waters()
plot_slice((x, y, z), (wx, wy, wz))   # a slice through the middle of the molecule
```

The shell is placed at random, so each call gives a slightly different profile:
```python {.run .continue}
import numpy as np

profiles = []
for _ in range(50):
    mol.hydrate()
    q, I = mol.debye()
    profiles.append(I)
plot(q, np.transpose(profiles), color="C0", alpha=0.1)   # np.mean(profiles, axis=0) averages them
```

## Excluded volume models
Choose the model with `ausaxs.settings.exv` before calculating:
```python {.run}
import pyausaxs as ausaxs

mol = ausaxs.create_molecule("2epe.pdb")
mol.hydrate()
profiles = {}
for model in (ausaxs.ExvModel.simple, ausaxs.ExvModel.fraser, ausaxs.ExvModel.grid):
    ausaxs.settings.exv(model)
    q, profiles[model.name] = mol.debye()
plot(q, profiles)
```
The models are described in the [settings reference](reference/settings.md#excluded-volume) and compared in [Lytje & Pedersen (2025)](https://doi.org/10.1107/S160057672500562X).

## Distance histograms and radius of gyration
The pair distances the profile is calculated from, split by atoms and waters:
```python {.run}
import pyausaxs as ausaxs

mol = ausaxs.create_molecule("2epe.pdb")
mol.hydrate()
hist = mol.distance_histogram()
hist.truncate()                   # drop the empty bins at large distances
r = hist.bins()                   # distances in Å
p_aa = hist.counts_aa()           # atom-atom; hist.counts() gives all pairs together
p_aw = hist.counts_aw()           # atom-water
p_ww = hist.counts_ww()           # water-water, on an arbitrary scale: multiply by the fitted cw
plot(r, {"atom-atom": p_aa, "atom-water": p_aw, "water-water": p_ww}, logy=False, xlabel="r [Å]", ylabel="p(r)")
print(f"Rg = {mol.Rg():.1f} Å")   # the radius of gyration of the atoms
```

## Next steps
- [Fit the profile to data](fitting.md).
- Calculate the profile of every frame of an [MD trajectory](trajectories.md).
- See every option in the [API reference](reference/index.md).
