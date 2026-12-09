---
title: Powder diffraction patterns of nanocrystals - AUSAXS
description: Calculate X-ray powder diffraction patterns of nanocrystals and nanoparticles from their atomic structure with the Debye scattering equation in AUSAXS.
journey: apps
hands_on:
  - ../pyausaxs/scattering-profiles.md#the-plain-debye-sum: The plain Debye sum
hide:
  - toc
---

# Powder diffraction

Powder diffraction measures a sample of many randomly oriented crystallites, so the diffraction spots of a single crystal become rings, recorded as intensity against the scattering angle $2\theta$. It is the standard way to identify crystalline phases and to determine lattice parameters. In nanocrystals, the finite size of the particles broadens the peaks, and the pattern no longer follows from the lattice alone.

A sample of randomly oriented particles is exactly what the [Debye equation](crystals.md) describes, so <span class="ausaxs-name"><span class="au">AU</span>SAXS</span> calculates the powder pattern of a nanocrystal or nanoparticle directly from its atomic structure.

Since the pattern is calculated from the actual atoms of the particle, the broadening of the peaks from its finite size enters directly, as do its surface, defects and strain. For large crystallites with sharp peaks, Rietveld refinement is the better tool. The effects of the instrument, such as polarisation and instrumental broadening, are not included, and must be accounted for before comparing with a measured pattern.

The pattern is calculated as a function of $q$, which is related to the scattering angle by $q = \frac{4\pi}{\lambda}\sin\theta$.

## Example
Here we calculate the powder pattern of a small silver nanoparticle, [Ag_crystal.cif](https://raw.githubusercontent.com/AUSAXS/AUSAXS/master/tests/files/Ag_crystal.cif), for Cu Kα radiation:

=== "Command line"

    ```bash
    ausaxs debye Ag_crystal.cif --qmax 8.15 --wavelength 1.5406
    ```

=== "pyAUSAXS"

    ```python {.run}
    import numpy as np
    import pyausaxs as ausaxs
    import matplotlib.pyplot as plt
    ausaxs.settings.histogram(bin_width=0.05)
    wavelength = 1.5406                            # Cu Kα, in Å
    two_theta = np.linspace(30, 150, 2000)         # scattering angle 2θ, in degrees
    q = 4*np.pi/wavelength*np.sin(np.radians(two_theta)/2)
    mol = ausaxs.create_molecule("Ag_crystal.cif")
    _, I = mol.debye_raw(q, form_factors=True)
    plt.plot(two_theta, I)
    plt.xlabel("2θ [°]")
    plt.ylabel("I")
    plt.show()
    ```

![The powder pattern of the silver nanoparticle shows broad peaks, the strongest near 38 degrees with a shoulder near 44 degrees, followed by weaker peaks near 65, 78 and 114 degrees.](../assets/figures/powder-pattern.svg#only-light){ width="100%" }
![The powder pattern of the silver nanoparticle shows broad peaks, the strongest near 38 degrees with a shoulder near 44 degrees, followed by weaker peaks near 65, 78 and 114 degrees.](../assets/figures/powder-pattern-dark.svg#only-dark){ width="100%" }

The peaks are broad because the particle is so small. Every option of `ausaxs debye` is listed in its [documentation](../documentation/cli/debye.md).

**In Python:** to do this for your own structures, see [the plain Debye sum](../pyausaxs/scattering-profiles.md#the-plain-debye-sum) in the pyAUSAXS guide to SAXS profiles. It calculates the scattering of any set of atoms, from a file or from coordinate arrays.
