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
- **Signal.** Neutron sources are orders of magnitude weaker than synchrotron X-ray sources, and the hydrogens of the sample and the buffer add a large, flat background of incoherent scattering, especially in H₂O. SANS data are therefore noisier than SAXS data, most of all at wider angles, where the scattering of the molecule itself is weakest.
- **Wider angles.** X-rays barely see hydrogens, so a SAXS calculation can merge them into the atoms that carry them. Neutrons see them as clearly as carbon, so a SANS calculation needs where each hydrogen sits, and which of them have exchanged with the deuterium of the solvent. At small angles, only how the hydrogens are distributed over the molecule matters; at wider angles, their individual positions start to. Without them, the calculated profile is several percent off by q = 0.5 Å⁻¹.

<figure markdown="span">
![Three panels of the same particles, each with a core and a surrounding shell. With the natural contrast of the solvent, both core and shell stand out. With the solvent matched to the shell, only the cores are visible; matched to the core, only the shells are.](../assets/figures/contrast-variation.svg){ width="100%" }
<figcaption>Contrast variation: matching the scattering of the solvent to one part of a particle makes that part invisible, leaving only the rest.</figcaption>
</figure>

<span class="ausaxs-name"><span class="au">AU</span>SAXS</span> calculates the SANS profile of a protein or other biomolecule directly from its atomic model, and fits it to measured data. It uses the same pipeline as for [SAXS](saxs.md); only the scattering of the atoms and the solvent changes.

## What goes into the profile
![The solution scattering equals the scattering of the molecule in vacuum, plus that of its hydration shell, minus that of the excluded volume.](../assets/figures/saxs-decomposition.svg#only-light){ width="100%" }
![The solution scattering equals the scattering of the molecule in vacuum, plus that of its hydration shell, minus that of the excluded volume.](../assets/figures/saxs-decomposition-dark.svg#only-dark){ width="100%" }

The profile is built from the same three parts as for [SAXS](saxs.md#what-goes-into-the-profile), but each of them scatters differently:

- **The atoms in vacuum.** Every nucleus scatters as a point, with a constant scattering length that depends on the isotope. Hydrogen scatters about half as strongly as carbon, and with the opposite sign; deuterium about as strongly as carbon, and with the same sign. Hydrogens therefore matter far more than in SAXS, and should be given explicitly in the structure whenever possible.
- **The excluded volume.** As for X-rays, the scattering of the displaced solvent is subtracted. The D₂O fraction sets the scattering length density of the solvent, from slightly negative in pure H₂O to far above that of a protein in pure D₂O. The contrast of a protein therefore changes sign as D₂O is added, and vanishes near 40% D₂O. Close to this match point, the profile is a small difference of two large terms, which amplifies any error in either.
- **The hydration shell.** A layer of water molecules is placed around the surface of the molecule, with the same H₂O/D₂O composition as the solvent.
- **Hydrogen exchange.** Hydrogens bound to nitrogen, oxygen or sulphur exchange with the solvent and take on its isotope composition, while those bound to carbon do not. In D₂O, the exchangeable hydrogens of a protein therefore become mostly deuterium.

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

In Python, the radiation and the solvent are set up as in the pyAUSAXS guide to SANS profiles; the fit itself then works as for SAXS data.
