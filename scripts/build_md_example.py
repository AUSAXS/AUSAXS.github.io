#!/usr/bin/env python3
"""Build the example trajectory of the MD trajectories page.

Takes evenly spaced frames of a 12.5 ns simulation of lysozyme (2epe) and keeps the heavy atoms: the hydrogens and the
virtual sites (atom names M*) are left out, as AUSAXS adds the scattering of the hydrogens to the heavy atoms. The atom
names of the force field are renamed to those of the PDB, so AUSAXS knows them. Writes to src/assets/examples/:

    2epe-md.pdb   the first frame, which gives the atoms, in the order of the frames
    2epe-md.npy   the frames, an (n_frames, n_atoms, 3) float32 array in Å

The trajectory is not under version control; give its folder (with 2epe.xtc and 2epe.gro) as the argument.

Needs mdtraj.
Usage: python scripts/build_md_example.py <folder with 2epe.xtc and 2epe.gro>
"""
import sys
from pathlib import Path

import mdtraj as md
import numpy as np

OUTPUT = Path(__file__).resolve().parent.parent / "src" / "assets" / "examples"
FRAMES = 50
RENAME = {("ILE", "CD"): "CD1", ("*", "OC1"): "O", ("*", "OC2"): "OXT"}  # force field → PDB

source = Path(sys.argv[1])
xtc, gro = source / "2epe.xtc", source / "2epe.gro"
n_frames = sum(len(chunk) for chunk in md.iterload(str(xtc), top=str(gro), chunk=1000))
stride = n_frames // FRAMES
traj = md.load(str(xtc), top=str(gro), stride=stride)[:FRAMES]
traj = traj.atom_slice([a.index for a in traj.topology.atoms if not a.name.startswith(("H", "M"))])
for atom in traj.topology.atoms:
    atom.name = RENAME.get((atom.residue.name, atom.name), RENAME.get(("*", atom.name), atom.name))
traj.superpose(traj, 0)  # only for looking at the frames; the profiles do not depend on the orientation

traj[0].save_pdb(str(OUTPUT / "2epe-md.pdb"))
np.save(OUTPUT / "2epe-md.npy", (10*traj.xyz).astype(np.float32))  # nm → Å
print(f"{traj.n_frames} frames of {traj.n_atoms} atoms, {traj.time[1] - traj.time[0]:.0f} ps apart")
