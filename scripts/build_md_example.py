#!/usr/bin/env python3
"""Build the example trajectory of the MD trajectories page.

The trajectory is one replica of an ensemble simulation of the tryptophan zipper trpzip2 (PDB 1LE1), a 12-residue
β-hairpin, in which a restraint on the end-to-end distance averaged over 8 replicas pulls this replica open after about
1.5 ns. Takes evenly spaced frames and keeps the heavy atoms: the hydrogens and virtual sites (atom names M*) are left
out, as AUSAXS adds the scattering of the hydrogens to the heavy atoms. The C-terminal amide cap, residue NH2, is left
out too: AUSAXS does not know it, and would try to download its definition, which the browser cannot. Writes to
src/assets/examples/:

    1LE1-md.pdb   the first frame, which gives the atoms, in the order of the frames
    1LE1-md.npy   the frames, an (n_frames, n_atoms, 3) float32 array in Å

The trajectory is not under version control. It is the protein-only output of replica 2 of the 1LE1_N8_d80 run,
output/md/plumed_maxent/ete/1LE1_N8_d80/prod/rep2/ of AUSAXS on Smaug; give the folder with its protein.xtc and
protein.gro as the argument.

Needs mdtraj.
Usage: python scripts/build_md_example.py <folder with protein.xtc and protein.gro>
"""
import sys
from pathlib import Path

import mdtraj as md
import numpy as np

OUTPUT = Path(__file__).resolve().parent.parent / "src" / "assets" / "examples"
NAME = "1LE1-md"
FRAMES = 100

source = Path(sys.argv[1])
traj = md.load(str(source / "protein.xtc"), top=str(source / "protein.gro"))
traj = traj[::traj.n_frames // FRAMES][:FRAMES]
keep = [a.index for a in traj.topology.atoms if not a.name.startswith(("H", "M")) and a.residue.name != "NH2"]
traj = traj.atom_slice(keep)
traj.superpose(traj, 0)  # only for looking at the frames; the profiles do not depend on the orientation

traj[0].save_pdb(str(OUTPUT / f"{NAME}.pdb"))
np.save(OUTPUT / f"{NAME}.npy", (10*traj.xyz).astype(np.float32))  # nm → Å
print(f"{traj.n_frames} frames of {traj.n_atoms} atoms, {traj.time[1] - traj.time[0]:.0f} ps apart")
