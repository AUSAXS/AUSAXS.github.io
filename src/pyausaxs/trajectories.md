---
title: SAXS profiles from MD trajectories - AUSAXS
description: "Calculate SAXS profiles from molecular dynamics trajectories and structural ensembles in Python with pyAUSAXS and MDAnalysis, frame by frame."
---

# SAXS profiles from MD trajectories and ensembles

A molecular dynamics simulation gives thousands of conformations of a molecule, and the measured SAXS profile is their average. With pyAUSAXS, you read the structure once and update its coordinates for every frame, so each frame only costs the calculation itself.

## Frame by frame
`mol.set_coordinates` replaces the coordinates of the atoms, and keeps their form factors. After moving the atoms, call `hydrate()` again, so the hydration shell follows the new conformation:
```python
import numpy as np
import pyausaxs as ausaxs
import MDAnalysis as mda

u = mda.Universe("topology.pdb", "trajectory.xtc")
protein = u.select_atoms("protein and not name H*")
protein.write("frame0.pdb")                 # the atoms AUSAXS reads, in the same order

mol = ausaxs.create_molecule("frame0.pdb")
assert len(mol.atoms()[0]) == protein.n_atoms

profiles = []
for ts in u.trajectory:
    mol.set_coordinates(protein.positions)  # an (n_atoms, 3) array in Å
    mol.hydrate()
    q, I = mol.debye()
    profiles.append(I)
I_mean = np.mean(profiles, axis=0)
```
The average profile can then be [fitted to data](fitting.md) like that of a single structure, e.g. through `ausaxs.create_datafile` and `ausaxs.manual_fit`, or by comparing `I_mean` with the data yourself.

The example below runs this loop on 100 frames, 200 ps apart, of a simulation of the tryptophan zipper trpzip2 ([1LE1](https://www.rcsb.org/structure/1LE1)), a β-hairpin of 12 residues. A restraint on the distance between its ends pulls the hairpin open after about 1.5 ns, and it stays open. The animation shows the structure, its profile, and the end-to-end distance. Press **Run**; it takes about ten seconds.

??? example "Animation helper"

    The example draws its animation with this function, so that it shows only the pyAUSAXS calls. It runs by itself before it.

    ```python {.run .setup}
    import numpy as np
    import matplotlib.pyplot as plt
    from matplotlib.animation import FuncAnimation
    from matplotlib.collections import LineCollection
    import pyausaxs as ausaxs

    def animate_trajectory(pdb, frames, q, profiles, dt):
        """Animate a trajectory next to its profiles: the structure as sticks, seen along its smallest principal axis,
        with the Cα trace in blue and the tryptophans in orange; the profile of each frame, with that of the first
        frame as a ghost; and the distance between the first and the last Cα. dt is the time between frames in ns."""
        structure = ausaxs.read_pdb(pdb)
        names, residues = np.asarray(structure.names()), np.asarray(structure.resnames())
        ca = np.flatnonzero(names == "CA")
        trp = (residues == "TRP") & ~np.isin(names, ["N", "CA", "C", "O"])
        # the bonds: the atom pairs closer than 1.9 Å in the first frame
        i, j = np.nonzero(np.triu(np.linalg.norm(frames[0][:, None] - frames[0][None], axis=-1) < 1.9, k=1))

        centre = frames.mean(axis=(0, 1))
        axes = np.linalg.svd((frames - centre).reshape(-1, 3), full_matrices=False)[2][:2]
        xy = (frames - centre) @ axes.T
        ete = np.linalg.norm(frames[:, ca[-1]] - frames[:, ca[0]], axis=-1)
        t = dt*np.arange(len(frames))

        fig = plt.figure(figsize=(9, 4.5))
        fig.subplots_adjust(left=0.02, right=0.98, bottom=0.12, top=0.97, wspace=0.2, hspace=0.45)
        grid = fig.add_gridspec(2, 2, width_ratios=(1, 1.2), height_ratios=(2, 1))
        ax_mol, ax_I, ax_ete = fig.add_subplot(grid[:, 0]), fig.add_subplot(grid[0, 1]), fig.add_subplot(grid[1, 1])

        lo, hi = xy.reshape(-1, 2).min(axis=0) - 2, xy.reshape(-1, 2).max(axis=0) + 2
        ax_mol.set(xlim=(lo[0], hi[0]), ylim=(lo[1], hi[1]), aspect="equal")
        ax_mol.axis("off")
        sticks = ax_mol.add_collection(LineCollection([], colors=np.where(trp[i] & trp[j], "C1", "silver"), lw=2))
        trace, = ax_mol.plot([], [], color="C0", lw=3, solid_capstyle="round", solid_joinstyle="round")
        ends, = ax_mol.plot([], [], "o", color="C0", ms=8)
        clock = ax_mol.text(0.02, 0.02, "", transform=ax_mol.transAxes)

        ax_I.plot(q, profiles[0], color="gray", alpha=0.5, lw=1.2, label="folded (0 ns)")
        current, = ax_I.plot([], [], color="C3", lw=1.5, label="this frame")
        ax_I.set(yscale="log", xlabel="q [Å⁻¹]", ylabel="I(q)", ylim=(0.7*np.min(profiles), 1.3*np.max(profiles)))
        ax_I.legend(loc="upper right", fontsize=8)

        ax_ete.plot(t, ete, color="lightgray")
        path, = ax_ete.plot([], [], color="C0")
        dot, = ax_ete.plot([], [], "o", color="C0")
        ax_ete.set(xlabel="t [ns]", ylabel="end-to-end [Å]")

        def show(k):
            sticks.set_segments(np.stack([xy[k, i], xy[k, j]], axis=1))
            trace.set_data(*xy[k, ca].T)
            ends.set_data(*xy[k, ca[[0, -1]]].T)
            clock.set_text(f"{t[k]:.1f} ns")
            current.set_data(q, profiles[k])
            path.set_data(t[:k + 1], ete[:k + 1])
            dot.set_data([t[k]], [ete[k]])
            return [sticks, trace, ends, clock, current, path, dot]

        return FuncAnimation(fig, show, frames=len(frames), interval=100)
    ```

```python {.run}
import time
import numpy as np
import pyausaxs as ausaxs

# import MDAnalysis as mda
# u = mda.Universe("protein.gro", "protein.xtc")
# atoms = u.select_atoms("not (name H* M* or resname NH2)")   # no hydrogens, virtual sites or amide cap
# atoms.write("1LE1-md.pdb")
# frames = np.array([atoms.positions for ts in u.trajectory[::10]])

# MDAnalysis is not available in the online Python interpreter, so we provide the parsed trajectory instead
frames = np.load("1LE1-md.npy")             # (100 frames, 115 atoms, 3), in Å
mol = ausaxs.create_molecule("1LE1-md.pdb")

start = time.perf_counter()
profiles = []
for coords in frames:
    mol.set_coordinates(coords)
    mol.hydrate()
    q, I = mol.debye()
    profiles.append(I)
print(f"{1000*(time.perf_counter() - start)/len(frames):.1f} ms per frame")

animate_trajectory("1LE1-md.pdb", frames, q, profiles, dt=0.2)
```
As the hairpin opens, it scatters more at small q, since it binds more hydration water, and the minimum near 0.38 Å⁻¹ fills in and moves to smaller q.

The provided files, [1LE1-md.npy](../assets/examples/1LE1-md.npy) and [1LE1-md.pdb](../assets/examples/1LE1-md.pdb), were made with [MDTraj](https://www.mdtraj.org/) instead; [the script](https://github.com/AUSAXS/AUSAXS.github.io/blob/main/scripts/build_md_example.py) shows how.

The first example uses [MDAnalysis](https://www.mdanalysis.org/), but any library that gives the coordinates as an array works. MDAnalysis uses Å, like AUSAXS; [MDTraj](https://www.mdtraj.org/) uses nm, so multiply its coordinates by 10.

## Matching the atoms
`set_coordinates` expects one row per atom of the molecule, in the order of `mol.atoms()`. That is the order of the structure file, except that AUSAXS leaves out:
- **water molecules**, which are used as the [hydration shell](scattering-profiles.md#the-hydration-shell) instead, and
- **explicit hydrogens**, since AUSAXS adds their scattering to the heavy atoms they are bound to. To use the hydrogens of the file instead, set `ausaxs.settings.set("keep_hydrogens", "true")` before reading it.

The simplest way to get the order right is to write the first frame of your selection to a PDB file, and read the molecule from it, as in the example above. The `assert` then catches any mismatch.

## Ensembles of structures
For an ensemble stored as separate files, e.g. from a structure prediction or a set of NMR models, read each file as its own molecule:
```python
from pathlib import Path

profiles = []
for path in sorted(Path("ensemble").glob("*.pdb")):
    mol = ausaxs.create_molecule(str(path))
    mol.hydrate()
    q, I = mol.debye()
    profiles.append(I)
```
All profiles share the same [q axis](first-steps.md#units-and-q-range), so they can be averaged directly, or weighted to fit the data.

## Coordinates without a structure file
`ausaxs.create_molecule(x, y, z, weights)` creates a molecule directly from arrays: the coordinates in Å, and the scattering power of each point. Such a molecule has no atom types, and so no form factors; calculate its profile with the [plain Debye sum](scattering-profiles.md#the-plain-debye-sum), `mol.debye_raw()`. This suits coarse-grained models, where each point stands for a residue or a bead.

## Next steps
- Fit the averaged profile with a [custom objective](fitting.md#custom-fits-and-objectives).
- Use the [gradient of the Debye equation](gradients.md) to steer a structure towards the data.
