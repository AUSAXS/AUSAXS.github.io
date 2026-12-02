---
title: Implicit hydrogens in SANS - AUSAXS
description: How much the SANS profile of a protein changes when AUSAXS adds implicit hydrogens instead of using explicit ones, for eight proteins in H2O and D2O, and how to add explicit hydrogens and deuterium.
journey: apps
appbar: false
---

# Implicit hydrogens in SANS

Most structure files have no hydrogens. AUSAXS then adds _implicit_ hydrogens: the scattering of each hydrogen is placed on the heavy atom it is bound to, averaged over the directions the bond can point in. For X-rays this is accurate, since a hydrogen has a single electron. For neutrons it is not. A hydrogen scatters about half as strongly as a carbon atom, and with the opposite sign, so the hydrogens carry a large share of the neutron contrast inside the molecule. Moving them onto their heavy atoms changes the profile. This page shows by how much.

In short: implicit hydrogens give the right forward scattering, but the profile deviates from the one with explicit hydrogens by almost 1% at $q = 0.1\ \text{Å}^{-1}$ in H₂O, a few percent at 0.2, and about 10% at 0.5. The size of the error depends on the structure and on the solvent. For SANS, use a structure with explicit hydrogens, and deuterium on the exchangeable sites if the sample is in D₂O.

## How large is the error?

Eight proteins of different sizes and shapes were protonated at pH 7 with [pdbfixer](https://github.com/openmm/pdbfixer): globular proteins from 56 to 582 residues, two elongated rods of spectrin repeats from dystrophin, and the hollow 24-mer cage of ferritin. Each was then calculated twice with `ausaxs debye --neutron`: with its explicit hydrogens (`hydrogens --keep`), and with implicit hydrogens in their place (`hydrogens --discard --implicit`). For D₂O, the hydrogens bound to N, O or S were labelled as deuterium in the explicit structure, and the implicit ones were set to full exchange as well, so the two calculations describe the same molecule. The comparison is of the scattering of the molecule itself, without the excluded volume and the hydration shell, since only this part depends on where the hydrogens sit.

![In H₂O, all eight proteins deviate by less than 1% up to q = 0.1, then the deviation grows steadily to between −2 and −3.5% at q = 0.2 and to about −10% at q = 0.5. In D₂O, the deviation stays below 0.5% up to q = 0.1 and between −0.4 and −2% at q = 0.2, then spreads out between −0.6 and −6% at q = 0.3 and reaches −6 to −9% at q = 0.5. The ferritin cage shows sharp spikes of several percent at the minima of its profile from q = 0.06 on.](../assets/figures/sans-hydrogens.svg#only-light){ width="100%" }
![In H₂O, all eight proteins deviate by less than 1% up to q = 0.1, then the deviation grows steadily to between −2 and −3.5% at q = 0.2 and to about −10% at q = 0.5. In D₂O, the deviation stays below 0.5% up to q = 0.1 and between −0.4 and −2% at q = 0.2, then spreads out between −0.6 and −6% at q = 0.3 and reaches −6 to −9% at q = 0.5. The ferritin cage shows sharp spikes of several percent at the minima of its profile from q = 0.06 on.](../assets/figures/sans-hydrogens-dark.svg#only-dark){ width="100%" }

The deviation of the implicit profile from the explicit one, both normalised at $q = 0$, ranges across the eight proteins (median in brackets):

| $q$ (Å⁻¹) | H₂O                     | D₂O                     |
|-----------|-------------------------|-------------------------|
| 0.05      | −0.2 to −0.6% (−0.2%)   | +0.2 to −0.1% (0.0%)    |
| 0.1       | −0.7 to −0.9% (−0.8%)   | −0.1 to −0.4% (−0.2%)   |
| 0.15      | −1.3 to −2.0% (−1.6%)   | −0.2 to −1.2% (−0.7%)   |
| 0.2       | −2.0 to −3.5% (−2.8%)   | −0.4 to −2.1% (−1.4%)   |
| 0.3       | −2.8 to −6.7% (−5.8%)   | −0.6 to −6.1% (−2.2%)   |
| 0.5       | −8.3 to −10.0% (−9.6%)  | −5.8 to −9.3% (−7.5%)   |

The implicit profile falls off too fast. In H₂O, the error is similar for every protein, and passes 1% between $q = 0.11$ and 0.13 for all but the ferritin cage. In D₂O, it starts later but varies more from protein to protein: it passes 1% anywhere between $q = 0.14$ and 0.31. The exchangeable sites then carry deuterium, which scatters with the same sign as the heavy atoms, so fewer groups of atoms nearly cancel. Near the minima of a profile, where the intensity is small, the relative error is larger still. The ferritin cage, whose profile has deep minima, is off by several percent there already from $q = 0.06$.

These numbers are for the molecule alone. The measured signal is the contrast between the molecule and the solvent it displaces. Near the contrast match point of a protein, around 40% D₂O, this contrast is a small difference of large numbers, and the same error in the molecule's own scattering makes up a larger fraction of it.

## Adding explicit hydrogens

AUSAXS uses the hydrogens of a structure file as they are, and does not place them itself. Dedicated tools do this well, for example [pdbfixer](https://github.com/openmm/pdbfixer) or [reduce](https://github.com/rlabduke/reduce). With pdbfixer, pass a force field, or the bonds to the hydrogens come out about 0.1–0.2 Å too long:

```python
from openmm.app import ForceField, PDBFile
from pdbfixer import PDBFixer

fixer = PDBFixer(filename="structure.pdb")
fixer.findMissingResidues()
fixer.missingResidues = {}  # do not build missing loops
fixer.findMissingAtoms()
fixer.addMissingAtoms()
fixer.addMissingHydrogens(7.0, forcefield=ForceField("amber14-all.xml"))
with open("structure_H.pdb", "w") as file:
    PDBFile.writeFile(fixer.topology, fixer.positions, file, keepIds=True)
```

Explicit hydrogens keep the isotope given in the file, and are not exchanged with the solvent. For a sample in D₂O, relabel the exchangeable hydrogens, those bound to N, O or S, as deuterium: set the element column to `D`, and change the first `H` of the atom name to `D`. If you know that some sites do not exchange, such as the backbone amides in the core of a stable protein, leave those as hydrogen.

Then keep the hydrogens of the file with `hydrogens --keep` (see [`ausaxs sans`](../documentation/cli/sans.md)), or with `ausaxs.settings.set("keep_hydrogens", "true")` in pyAUSAXS.

## Reproducing the figure

The calculation is done by `scripts/run_sans_hydrogens.py` and the figure by `scripts/build_sans_hydrogen_figure.py`, both in the [repository of this site](https://github.com/AUSAXS/AUSAXS.github.io).
