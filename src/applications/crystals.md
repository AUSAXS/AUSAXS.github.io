---
title: Debye scattering of crystals and nanoparticles - AUSAXS
description: Calculate the Debye scattering of crystals, nanoparticles and other atomic structures with AUSAXS, from CIF, XYZ and PDB files or plain coordinate arrays.
journey: apps
hide:
  - toc
---

# Crystals and nanoparticles

Nanoparticles, clusters and small crystallites are too small, or too disordered, to be described well as a perfect periodic lattice. Their scattering can instead be calculated atom by atom with the Debye equation, which describes a sample of randomly oriented particles. A crystal then gives no Bragg spots, since every reflection is spread over all orientations. Instead, each set of lattice planes with spacing $d$ shows up as a peak at $q = 2\pi/d$ in the profile, shaped by the size, surface and defects of the particle.

<span class="ausaxs-name"><span class="au">AU</span>SAXS</span> evaluates the Debye equation for crystals, nanoparticles and any other collection of atoms, using the vacuum form factor of every atom and no solvent.

## Example
Here we calculate the scattering of a small silver nanoparticle, [Ag_crystal.cif](https://raw.githubusercontent.com/AUSAXS/AUSAXS/master/tests/files/Ag_crystal.cif), out to wide angles.

![The scattering of the silver nanoparticle falls steeply at low q, followed by broad Bragg peaks that continue out to q = 10 inverse ångström.](../assets/figures/crystal-debye.svg#only-light){ width="100%" }
![The scattering of the silver nanoparticle falls steeply at low q, followed by broad Bragg peaks that continue out to q = 10 inverse ångström.](../assets/figures/crystal-debye-dark.svg#only-dark){ width="100%" }

To calculate Debye profiles yourself in Python, see the related [pyAUSAXS guide](../pyausaxs/scattering-profiles.md#the-plain-debye-sum), or the [command-line documentation](../documentation/cli/debye.md) for how to do it in the terminal. For a worked example in Python, see the [crystal scattering example](https://github.com/AUSAXS/pyAUSAXS/blob/master/examples/5_crystal_scattering.py).
