---
title: Rigid-body refinement against SAXS data - AUSAXS
description: Refine multi-domain proteins and symmetric complexes against SAXS data with AUSAXS by moving rigid bodies of an atomic model under constraints.
journey: apps
hide:
  - toc
---

# Rigid-body refinement

<span class="ausaxs-name"><span class="au">AU</span>SAXS</span> refines multi-domain proteins and complexes against SAXS or SANS data, by moving rigid parts of an atomic model until its profile fits the measurement.

## Why rigid bodies
- **What is known.** High-resolution structures are often available for the individual domains of a protein, or the subunits of a complex. What is missing is how they are arranged in solution, for instance when they are joined by flexible linkers or crystallised separately.
- **What the data can tell.** A solution scattering profile is a one-dimensional, orientationally averaged measurement. It cannot determine an atomic structure, but it is sensitive to the overall shape. This is what the arrangement of a few large rigid bodies changes.
- **Constraints.** The arrangement must also be physically sensible: domains of the same chain stay connected through their linkers, and bodies may not overlap. Such constraints rule out many arrangements that would otherwise fit equally well.
- **Symmetries.** Many complexes are symmetric assemblies of identical subunits. Building them from a single subunit and refining only the symmetry leaves far fewer parameters to determine from the data.

<div class="ausaxs-figure-row" markdown>
<figure markdown="span">
![The five rigid bodies of the LAR1-2 protein, drawn as backbone traces in different colours, shift and rotate relative to each other while staying connected as the refinement fits them to SAXS data.](../assets/figures/rigidbody-trajectory.gif#only-light)
![The five rigid bodies of the LAR1-2 protein, drawn as backbone traces in different colours, shift and rotate relative to each other while staying connected as the refinement fits them to SAXS data.](../assets/figures/rigidbody-trajectory-dark.gif#only-dark)
<figcaption>Five domains, kept connected through their linkers.</figcaption>
</figure>
<figure markdown="span">
![A single chain of T4 lysozyme, in gold, stays in place while its five grey copies swing around it into a closed six-fold ring.](../assets/figures/rigidbody-symmetry.gif#only-light)
![A single chain of T4 lysozyme, in gold, stays in place while its five grey copies swing around it into a closed six-fold ring.](../assets/figures/rigidbody-symmetry-dark.gif#only-dark)
<figcaption>One chain, six copies: only the symmetry is refined (simulated data).</figcaption>
</figure>
</div>

Since the data hold only low-resolution information, a good fit does not prove that a model is correct. It should be checked against what else is known about the system.

## Example
Here we build the dimer of the SARS-CoV-2 main protease from a single chain, [SASDJG5_single.pdb](https://raw.githubusercontent.com/AUSAXS/AUSAXS/master/tests/files/SASDJG5_single.pdb), with a two-fold symmetry, and refine it against a SAXS measurement, [SASDJG5.dat](https://raw.githubusercontent.com/AUSAXS/AUSAXS/master/tests/files/SASDJG5.dat).

> [!TIP]
> We highly recommend the [graphical interface](https://sastutorials.org/RigidBody/RigidBodyGUI.html) for rigid-body refinement. It lets you define the bodies, constraints and symmetries visually and writes the configuration script for you, which makes setting up a refinement much simpler than writing the script by hand.

![Before refinement, the two copies of the monomer sit too far apart and fit the data poorly; the refined dimer follows the measured data across the full q range.](../assets/figures/rigidbody-fit.svg#only-light){ width="100%" }
![Before refinement, the two copies of the monomer sit too far apart and fit the data poorly; the refined dimer follows the measured data across the full q range.](../assets/figures/rigidbody-fit-dark.svg#only-dark){ width="100%" }

To refine your own structures in Python, see the related [pyAUSAXS reference](../pyausaxs/reference/rigidbody.md), or the [command-line documentation](../documentation/cli/rigidbody.md) for how to do it in the terminal.
