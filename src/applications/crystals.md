---
title: Debye scattering of crystals and nanoparticles - AUSAXS
description: Calculate the Debye scattering of crystals, nanoparticles and other atomic structures with AUSAXS, from CIF, XYZ and PDB files or plain coordinate arrays.
journey: apps
hands_on:
  - ../pyausaxs/scattering-profiles.md#the-plain-debye-sum: The plain Debye sum
hide:
  - toc
---

# Crystals and nanoparticles

Nanoparticles, clusters and small crystallites are too small, or too disordered, to be described well as a perfect periodic lattice. Their scattering can instead be calculated atom by atom with the Debye equation, which describes a sample of randomly oriented particles. A crystal then gives no Bragg spots, since every reflection is spread over all orientations. Instead, each set of lattice planes with spacing $d$ shows up as a peak at $q = 2\pi/d$ in the profile, shaped by the size, surface and defects of the particle.

<span class="ausaxs-name"><span class="au">AU</span>SAXS</span> evaluates the Debye equation for crystals, nanoparticles and any other collection of atoms, using the vacuum form factor of every atom and no solvent.

## Example
Here we calculate the scattering of a small silver nanoparticle, [Ag_crystal.cif](https://raw.githubusercontent.com/AUSAXS/AUSAXS/master/tests/files/Ag_crystal.cif), out to wide angles:

=== "Command line"

    ```bash
    ausaxs debye Ag_crystal.cif --qmax 10
    ```

=== "pyAUSAXS"

    ```python {.run}
    import numpy as np
    import pyausaxs as ausaxs
    import matplotlib.pyplot as plt
    ausaxs.settings.histogram(bin_width=0.05)
    q = np.linspace(0.01, 10, 2000)
    mol = ausaxs.create_molecule("Ag_crystal.cif")
    _, I = mol.debye_raw(q, form_factors=True)
    plt.semilogy(q, I)
    plt.xlabel("q [Å⁻¹]")
    plt.ylabel("I(q)")
    plt.show()
    ```

![The scattering of the silver nanoparticle falls steeply at low q, followed by broad Bragg peaks that continue out to q = 10 inverse ångström.](../assets/figures/crystal-debye.svg#only-light){ width="100%" }
![The scattering of the silver nanoparticle falls steeply at low q, followed by broad Bragg peaks that continue out to q = 10 inverse ångström.](../assets/figures/crystal-debye-dark.svg#only-dark){ width="100%" }

For a worked example in Python, see the [crystal scattering example](https://github.com/AUSAXS/pyAUSAXS/blob/master/examples/5_crystal_scattering.py). Every option of `ausaxs debye` is listed in its [documentation](../documentation/cli/debye.md).

**In Python:** to do this for your own structures, see [the plain Debye sum](../pyausaxs/scattering-profiles.md#the-plain-debye-sum) in the pyAUSAXS guide to SAXS profiles. It calculates the scattering of any set of atoms, from a file or from coordinate arrays.
