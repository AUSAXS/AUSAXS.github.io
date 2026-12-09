---
title: SANS profiles of biomolecules - AUSAXS
description: "Calculate SANS profiles of proteins from atomic models with AUSAXS: neutron scattering lengths, H2O/D2O solvent contrast and hydrogen exchange."
journey: apps
hands_on:
  - ../pyausaxs/scattering-profiles.md#sans-profiles: SANS profiles
hide:
  - toc
---

# Small-angle neutron scattering (SANS)

> [!WARNING]
> SANS support is a new feature and still in active development. It works, but the fit parameters occasionally fail to converge. If you run into convergence problems or any other errors, please [open an issue](https://github.com/AUSAXS/AUSAXS/issues/new) so we can fix them.

Small-angle neutron scattering probes the same low-resolution structure as [SAXS](saxs.md), but neutrons scatter from the nuclei instead of the electrons. The two techniques are complementary, each strong where the other is weak:

- **Contrast variation.** Hydrogen and deuterium scatter neutrons very differently. Changing the D₂O fraction of the solvent, or deuterating selected components, therefore tunes how strongly each part of a sample stands out, and can make some parts invisible to highlight others. With X-rays, this is very difficult.
- **Signal.** SANS data generally have a worse signal-to-noise ratio than SAXS data.
- **Wider angles.** Beyond the small-angle region, a SANS profile is much harder to model than a SAXS profile.

<figure markdown="span">
![Three panels of the same particles, each with a core and a surrounding shell. With the natural contrast of the solvent, both core and shell stand out. With the solvent matched to the shell, only the cores are visible; matched to the core, only the shells are.](../assets/figures/contrast-variation.svg){ width="100%" }
<figcaption>Contrast variation: matching the scattering of the solvent to one part of a particle makes that part invisible, leaving only the rest.</figcaption>
</figure>

<span class="ausaxs-name"><span class="au">AU</span>SAXS</span> calculates the SANS profile of a protein or other biomolecule directly from its atomic model, and fits it to measured data. It uses the same pipeline as for [SAXS](saxs.md); only the scattering of the atoms and the solvent changes.

## What changes for neutrons
- **The atoms.** Every nucleus scatters as a point with a constant scattering length. Hydrogen scatters about half as strongly as carbon, and with the opposite sign. Hydrogens (and deuterons) therefore matter far more than in SAXS, and should be modelled explicitly whenever possible.
- **The solvent.** The solvent is usually a mixture of H₂O and D₂O, and its composition sets both the scattering of the bulk solvent and the contrast of the hydration shell. It also reaches into the molecule, as solvent-exposed hydrogens can exchange with deuterons and affect their scattering lengths.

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

**In Python:** the pyAUSAXS guide to [SANS profiles](../pyausaxs/scattering-profiles.md#sans-profiles) shows how to set up the radiation and the solvent; the fit itself then works as in the guide to [fitting data](../pyausaxs/fitting.md).
