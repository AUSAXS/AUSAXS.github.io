---
title: SANS profiles of biomolecules - AUSAXS
description: "Calculate SANS profiles of proteins from atomic models with AUSAXS: neutron scattering lengths, H2O/D2O solvent contrast and hydrogen exchange."
journey: apps
hands_on:
  - ../pyausaxs/scattering-profiles.md#sans-profiles: SANS profiles
  - ../pyausaxs/fitting.md
hide:
  - toc
---

# Small-angle neutron scattering (SANS)

> [!WARNING]
> SANS support is a new feature and still in active development. It works, but the fit parameters occasionally fail to converge. If you run into convergence problems or any other errors, please [open an issue](https://github.com/AUSAXS/AUSAXS/issues/new) so we can fix them.

Small-angle neutron scattering probes the same low-resolution structure as [SAXS](saxs.md), but neutrons scatter from the nuclei instead of the electrons. The two techniques are complementary, each strong where the other is weak:

- **Contrast variation.** Hydrogen and deuterium scatter neutrons very differently. Changing the D₂O fraction of the solvent, or deuterating selected components, therefore tunes how strongly each part of a sample stands out, and can make some parts invisible to highlight others. With X-rays, this is very difficult.
- **Signal.** Neutron sources are much weaker than synchrotrons, and hydrogen adds a large incoherent background. SANS data are therefore noisier than SAXS data, especially at wider angles.
- **Wider angles.** Neutrons see hydrogens about as clearly as carbon. At wider angles, a SANS profile therefore depends on exactly where the hydrogens are, and which of them have exchanged with the solvent.

<figure markdown="span">
![Three panels of the same particles, each with a core and a surrounding shell. With the natural contrast of the solvent, both core and shell stand out. With the solvent matched to the shell, only the cores are visible; matched to the core, only the shells are.](../assets/figures/contrast-variation.svg){ width="75%" }
<figcaption>Contrast variation: matching the scattering of the solvent to one part of a particle makes that part invisible, leaving only the rest.</figcaption>
</figure>

<span class="ausaxs-name"><span class="au">AU</span>SAXS</span> calculates the SANS profile of a protein or other biomolecule directly from its atomic model, and fits it to measured data. It uses the same pipeline as for [SAXS](saxs.md); only the scattering of the atoms and the solvent changes.

## What goes into the profile
![The solution scattering equals the scattering of the molecule in vacuum, plus that of its hydration shell, minus that of the excluded volume.](../assets/figures/saxs-decomposition.svg#only-light){ width="100%" }
![The solution scattering equals the scattering of the molecule in vacuum, plus that of its hydration shell, minus that of the excluded volume.](../assets/figures/saxs-decomposition-dark.svg#only-dark){ width="100%" }

The profile has the same three parts as for [SAXS](saxs.md#what-goes-into-the-profile), but they scatter differently:

- **The atoms in vacuum.** Every nucleus scatters as a point with a constant scattering length. Hydrogen scatters about half as strongly as carbon, with the opposite sign, so hydrogens should be modelled explicitly whenever possible.
- **The excluded volume.** Its scattering is set by the D₂O fraction of the solvent. The contrast of a protein changes sign near 40% D₂O, where its signal nearly vanishes.
- **The hydration shell.** As for SAXS, with the H₂O/D₂O composition of the solvent.
- **Hydrogen exchange.** Hydrogens bound to N, O or S exchange with the solvent and take on its isotope composition.

For a deeper understanding of the physics, see e.g. [Lytje, Pedersen & Hub (2026)](https://doi.org/10.1088/1361-6633/aead1d).

## Example
Here we fit the structure of bovine serum albumin, [4f5s.pdb](https://www.sasbdb.org/media/pdb_file/SASDWB3_fit1_model1.pdb), to a SANS measurement of it in 100% D₂O, [SASDWB3.dat](https://www.sasbdb.org/data/SASDWB3/), keeping the explicit hydrogens of the structure, and plot the result:

=== "Command line"

    ```bash
    ausaxs sans 4f5s.pdb SASDWB3.dat hydrogens --keep
    ausaxs plot --folder output/sans/SASDWB3
    ```

=== "pyAUSAXS"

    ```python
    import pyausaxs as ausaxs
    import matplotlib.pyplot as plt
    ausaxs.settings.set("radiation", "neutron")
    ausaxs.settings.set("keep_hydrogens", "true")
    mol = ausaxs.create_molecule("4f5s.pdb")
    mol.hydrate()
    result = mol.fit("SASDWB3.dat")
    result.plot()
    plt.show()
    ```

![The fitted SANS profile of BSA in D₂O follows the measured data across the full q range, with residuals scattered evenly around zero.](../assets/figures/sans-fit.svg#only-light){ width="100%" }
![The fitted SANS profile of BSA in D₂O follows the measured data across the full q range, with residuals scattered evenly around zero.](../assets/figures/sans-fit-dark.svg#only-dark){ width="100%" }

Every option of `ausaxs sans`, including the D₂O fraction of the solvent, is listed in its [documentation](../documentation/cli/sans.md).

In Python, set up the radiation and the solvent as in the guide to SANS profiles; the fit then works as for SAXS data.
