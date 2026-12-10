---
title: Crystals and powder patterns in Python - AUSAXS
description: "Calculate the Debye scattering of crystals and nanoparticles in Python with pyAUSAXS, convert it to a powder pattern in 2θ, and build structures from coordinate arrays."
---

# Crystals and powder patterns in Python

Crystals and nanoparticles are calculated without a solvent: the plain Debye sum over their atoms. The [crystals](../applications/crystals.md) and [powder diffraction](../applications/powder-diffraction.md) pages explain the physics.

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
    ```

## The plain Debye sum
`debye_raw()` has no hydration shell or excluded volume, and no upper limit on q:
```python {.run}
import numpy as np
import pyausaxs as ausaxs

ausaxs.settings.histogram(bin_width=0.05)       # narrow bins for the sharp peaks of a crystal
mol = ausaxs.create_molecule("Ag_crystal.cif")
q = np.linspace(0.01, 10, 2000)
_, I = mol.debye_raw(q)
_, I_ff = mol.debye_raw(q, form_factors=True)
plot(q, {"point scatterers": I, "with atomic form factors": I_ff}, logx=True)
```

## Bin width and accuracy
Compared with the exact sum over every pair of atoms:
```python {.run}
import numpy as np
import pyausaxs as ausaxs

mol = ausaxs.create_molecule("Ag_crystal.cif")
q = np.linspace(0.01, 4, 1000)
_, I_exact = ausaxs.unoptimized.debye_exact(mol, q)
ratios = {}
for width in (0.5, 0.25, 0.05):
    ausaxs.settings.histogram(bin_width=width)
    _, I = mol.debye_raw(q)
    ratios[f"bin width {width} Å"] = I/I_exact
plot(q, ratios, logy=False, ylabel="I(q) / exact")
```

## Powder patterns
The same calculation, against $2\theta$:
```python {.run}
import numpy as np
import pyausaxs as ausaxs

wavelength = 1.5406                             # Cu Kα, in Å
ausaxs.settings.histogram(bin_width=0.05)
mol = ausaxs.create_molecule("Ag_crystal.cif")
q = np.linspace(0.01, 4*np.pi/wavelength, 2000)
_, I = mol.debye_raw(q, form_factors=True)
two_theta = np.degrees(2*np.arcsin(q*wavelength/(4*np.pi)))
wide = two_theta > 25                           # leave out the small-angle scattering
plot(two_theta[wide], I[wide], logy=False, xlabel="2θ [°]")
```

## Structures from coordinates
A spherical silver nanoparticle, cut from its lattice:
```python {.run}
import numpy as np
import pyausaxs as ausaxs

a = 4.086 # the lattice constant of silver in Å
n = np.arange(-5, 6)
corners = np.stack(np.meshgrid(n, n, n), axis=-1).reshape(-1, 1, 3)
basis = np.array([[0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5]])
sites = a*(corners + basis).reshape(-1, 3)
sites = sites[np.linalg.norm(sites, axis=1) < 15] # a sphere of radius 15 Å

ausaxs.settings.histogram(bin_width=0.05)
x, y, z = sites.T
mol = ausaxs.create_molecule(x, y, z, np.full(len(sites), 47.0)) # 47 electrons per atom
q = np.linspace(0.01, 6, 2000)
_, I = mol.debye_raw(q)
plot(q, I)
```

## Next steps
- Calculate the scattering of [geometric shapes](shapes.md) of uniform density.
- Use the [command line](../documentation/cli/debye.md) instead.
