---
title: Where AUSAXS is used - AUSAXS
description: "AUSAXS is the Debye scattering engine inside other software: SasView uses it in its generic scattering calculator and Shape2SAS tool, and Shape2SAS uses it for its point models."
---

# Where <span class="ausaxs-name"><span class="au">AU</span>SAXS</span> is used

AUSAXS is a stand-alone program, but also a library that other software builds on. Through [pyAUSAXS](pyausaxs/index.md), any Python program can hand it a structure or a set of points and get the scattering back. These programs already do.

## SasView
[SasView](https://www.sasview.org/) is a widely used program for analysing small-angle scattering data, mostly by fitting analytical models. AUSAXS calculates the scattering of atomic structures and point models for it:

- **The generic scattering calculator** (SasView 6.0 and later) uses AUSAXS for the Debye sum of the 1D profile of a structure or a set of points, and falls back on its own implementation if AUSAXS is not available.
- **The AUSAXS plugin model** (SasView 6.2 and later) is written by the generic scattering calculator for a SAXS calculation. It fits an atomic structure to SAXS data with AUSAXS, with the hydration shell and the excluded volume, inside the fitting window of SasView, next to its other models.
- **The Shape2SAS tool** (SasView 6.2 and later), SasView's copy of [Shape2SAS](#shape2sas), calculates the scattering of its point models with AUSAXS.

## Shape2SAS
[Shape2SAS](https://github.com/andreashlarsen/Shape2SAS) ([Larsen et al., 2023](https://doi.org/10.1107/S1600576723005848)) simulates the scattering of particles built from geometric subunits, such as a dumbbell made of a cylinder and two spheres. It fills the shape with points and sums their scattering with the Debye equation, using AUSAXS when it is installed (`pip install "shape2sas[all]"`). See [geometric shapes](pyausaxs/shapes.md#shapes-from-points-shape2sas) for how its approach compares with the shapes of pyAUSAXS.

## Teaching
The [SAS tutorials](https://sastutorials.org/) use AUSAXS in their exercises on [proteins](https://sastutorials.org/Proteins/Proteins.html), [EM map validation](https://sastutorials.org/SAXS_EM/SAXS_EM.html) and [rigid-body refinement](https://sastutorials.org/RigidBody/RigidBodyGUI.html); see [tutorials](tutorials.md).

Do you use AUSAXS in your own software? [Let us know](https://github.com/AUSAXS/AUSAXS/issues/new), and we will add it here.
