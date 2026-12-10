---
title: Powder diffraction patterns of nanocrystals - AUSAXS
description: Calculate X-ray powder diffraction patterns of nanocrystals and nanoparticles from their atomic structure with the Debye scattering equation in AUSAXS.
journey: apps
hide:
  - toc
---

# Powder diffraction

Powder diffraction measures a sample of many randomly oriented crystallites, so the diffraction spots of a single crystal become rings, recorded as intensity against the scattering angle $2\theta$. It is the standard way to identify crystalline phases and to determine lattice parameters. In nanocrystals, the finite size of the particles broadens the peaks, and the pattern no longer follows from the lattice alone.

A sample of randomly oriented particles is exactly what the [Debye equation](crystals.md) describes, so <span class="ausaxs-name"><span class="au">AU</span>SAXS</span> calculates the powder pattern of a nanocrystal or nanoparticle directly from its atomic structure.

Since the pattern is calculated from the actual atoms of the particle, the broadening of the peaks from its finite size enters directly, as do its surface, defects and strain. For large crystallites with sharp peaks, Rietveld refinement is the better tool. The effects of the instrument, such as polarisation and instrumental broadening, are not included, and must be accounted for before comparing with a measured pattern.

The pattern is calculated as a function of $q$, which is related to the scattering angle by $q = \frac{4\pi}{\lambda}\sin\theta$.

## Example
Here we calculate the powder pattern of a small silver nanoparticle, [Ag_crystal.cif](https://raw.githubusercontent.com/AUSAXS/AUSAXS/master/tests/files/Ag_crystal.cif), for Cu Kα radiation.

![The powder pattern of the silver nanoparticle shows broad peaks, the strongest near 38 degrees with a shoulder near 44 degrees, followed by weaker peaks near 65, 78 and 114 degrees.](../assets/figures/powder-pattern.svg#only-light){ width="100%" }
![The powder pattern of the silver nanoparticle shows broad peaks, the strongest near 38 degrees with a shoulder near 44 degrees, followed by weaker peaks near 65, 78 and 114 degrees.](../assets/figures/powder-pattern-dark.svg#only-dark){ width="100%" }

The peaks are broad because the particle is so small.

To calculate powder patterns yourself in Python, see the related [pyAUSAXS guide](../pyausaxs/scattering-profiles.md#the-plain-debye-sum), or the [command-line documentation](../documentation/cli/debye.md) for how to do it in the terminal.
