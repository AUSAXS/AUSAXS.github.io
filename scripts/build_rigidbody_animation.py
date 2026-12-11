#!/usr/bin/env python3
"""Build the animations shown on the rigid-body refinement application page.

Two refinements, each saving the structure after every accepted move as an .xyz trajectory, animated as Cα traces.
(A save directly inside optimize_once would also record the trial conformations of rejected moves.)

    lar     the five domains of LAR1-2, refined against its SAXS data while staying connected through their linkers.
            Its data are read from data/rigidbody/LAR1-2-full, which is not under version control.
            -> rigidbody-trajectory.gif, rigidbody-trajectory-dark.gif
    hexamer the six-fold ring of T4 lysozyme (PDB 3sba), rebuilt from a single chain by refining only a c6 symmetry
            against a SAXS profile simulated from the full ring with pyAUSAXS. The structure is downloaded from the
            AUSAXS repository. The chain is drawn in gold, its five copies in grey.
            -> rigidbody-symmetry.gif, rigidbody-symmetry-dark.gif

Each is written to src/assets/figures/ as a pair; use them as

    ![alt](../assets/figures/rigidbody-trajectory.gif#only-light)
    ![alt](../assets/figures/rigidbody-trajectory-dark.gif#only-dark)

The refinements are stochastic, so the animations change with every build; build only the one you mean to change.

Needs the ausaxs command-line tool, matplotlib and pillow. Set AUSAXS to the executable if it is not on the path.
Needs pyausaxs for the hexamer.
Usage: python scripts/build_rigidbody_animation.py [lar] [hexamer]    (default: both)
"""
import os
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

import matplotlib
matplotlib.use("agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.animation import FuncAnimation, PillowWriter

from build_figures import OUTPUT
from build_fit_figure import THEMES

DOCS = Path(__file__).resolve().parent.parent
DATA = DOCS.parent / "data" / "rigidbody" / "LAR1-2-full"
AUSAXS = os.environ.get("AUSAXS", "ausaxs")
SPLITS = [7, 99, 199, 292]  # LAR1-2: first residue of every body but the first
ITERATIONS = 1000
HEXAMER_PDB = "https://raw.githubusercontent.com/AUSAXS/AUSAXS/master/tests/files/3sba.pdb"

BACKGROUND = {"light": "#ffffff", "dark": "#0f141b"}
BODY_COLOURS = {
    "light": ["#57606a", "#b07c12", "#2f6f9f", "#8a4f7d", "#4e8a5b"],
    "dark":  ["#8b949e", "#e3b341", "#6cb6ff", "#d2a8ff", "#7ee787"],
}

LAR_CONFIG = f"""\
output out
load {{
	pdb {DATA / "LAR1-2-full.pdb"}
	saxs {DATA / "LAR1-2-full.dat"}
	split {" ".join(map(str, SPLITS))}
}}
autoconstrain backbone
save trajectory.xyz
parameters {{
	iterations {ITERATIONS}
	translate 10
	rotate 0.5
}}
loop
	optimize_once
		on_improvement
			save trajectory.xyz
		end
	end
end
"""

# One chain of the ring, with only the symmetry refined. The trajectory holds the chain, then its five copies.
HEXAMER_CONFIG = f"""\
output out
load {{
	pdb single.pdb
	saxs simulated.dat
}}
symmetry c6
save trajectory.xyz
parameters {{
	iterations {ITERATIONS}
}}
loop
	optimize_once
		on_improvement
			save trajectory.xyz
		end
	end
end
"""


def ca_atoms(pdb: Path, splits: list[int]) -> tuple[np.ndarray, np.ndarray]:
    """The indices of the Cα atoms among the ATOM records, and the body each belongs to, the bodies starting at the
    residues in splits."""
    indices, bodies, i = [], [], 0
    for line in pdb.read_text().splitlines():
        if not line.startswith("ATOM"):
            continue
        if line[12:16].strip() == "CA":
            indices.append(i)
            bodies.append(int(np.searchsorted(splits, int(line[22:26]), side="right")))
        i += 1
    return np.array(indices), np.array(bodies)


def read_trajectory(path: Path, indices: np.ndarray) -> np.ndarray:
    """The coordinates of the given atoms in every frame, as an array of shape (frames, atoms, 3)."""
    lines = path.read_text().splitlines()
    n = int(lines[0])
    frames = []
    for start in range(0, len(lines), n + 2):
        rows = [lines[start + 2 + i].split() for i in indices]
        frames.append(np.array([[float(x) for x in r[1:4]] for r in rows]))
    return np.array(frames)


def project(frames: np.ndarray, reference: int = 0) -> np.ndarray:
    """Project every frame onto the two principal axes of the reference frame."""
    centre = frames[reference].mean(axis=0)
    _, _, axes = np.linalg.svd(frames[reference] - centre, full_matrices=False)
    return (frames - centre) @ axes[:2].T


def animate(xy: np.ndarray, bodies: np.ndarray, colours: list[int], steps: list[int], scheme: str, out: Path,
            width: float) -> None:
    """Draw each body as its own Cα trace, body b in colour colours[b] of BODY_COLOURS, width inches (100 px) wide."""
    # Size the canvas to the extent of the molecule over the whole trajectory.
    lo, hi = xy[steps].reshape(-1, 2).min(axis=0) - 4, xy[steps].reshape(-1, 2).max(axis=0) + 4
    fig, ax = plt.subplots(figsize=(width, width * (hi[1] - lo[1]) / (hi[0] - lo[0])), dpi=100)
    fig.patch.set_facecolor(BACKGROUND[scheme])
    ax.set_facecolor(BACKGROUND[scheme])
    ax.axis("off")
    ax.set_xlim(lo[0], hi[0])
    ax.set_ylim(lo[1], hi[1])
    fig.subplots_adjust(0, 0, 1, 1)

    lines = [ax.plot([], [], lw=1.6, color=BODY_COLOURS[scheme][colours[b]], solid_capstyle="round")[0]
             for b in range(bodies.max() + 1)]

    # Hold the first and last frames a little longer.
    sequence = [steps[0]] * 6 + steps + [steps[-1]] * 15

    def draw(step):
        for b, line in enumerate(lines):
            line.set_data(*xy[step, bodies == b].T)
        return lines

    FuncAnimation(fig, draw, frames=sequence, blit=True).save(out, writer=PillowWriter(fps=8))
    plt.close(fig)


def refine(config: str, work: Path) -> Path:
    """Run a refinement in the folder work, whose files the config names; returns the path of its trajectory."""
    (work / "refine.conf").write_text(config)
    subprocess.run([AUSAXS, "rigidbody", "refine.conf"], cwd=work, check=True, stdout=subprocess.DEVNULL)
    return work / "out" / "trajectory.xyz"


def build(name: str, frames: np.ndarray, bodies: np.ndarray, colours: list[int], reference: int = 0,
          width: float = 4) -> None:
    xy = project(frames, reference)
    steps = list(range(len(frames)))
    print(f"{name}: {len(frames) - 1} accepted moves")
    for scheme in THEMES:
        out = OUTPUT / (f"{name}.gif" if scheme == "light" else f"{name}-dark.gif")
        animate(xy, bodies, colours, steps, scheme, out, width)
        print(f"-> {out.relative_to(DOCS)}")


def build_lar() -> None:
    indices, bodies = ca_atoms(DATA / "LAR1-2-full.pdb", SPLITS)
    with tempfile.TemporaryDirectory() as tmp:
        frames = read_trajectory(refine(LAR_CONFIG, Path(tmp)), indices)
    build("rigidbody-trajectory", frames, bodies, list(range(bodies.max() + 1)))


def simulate(pdb: Path, out: Path) -> None:
    """Write a SAXS measurement of the structure simulated with pyAUSAXS: 2% noise, plus a flat floor that
    dominates at wide angles."""
    import pyausaxs as ausaxs
    mol = ausaxs.create_molecule(str(pdb))
    mol.hydrate()
    q = np.linspace(0.01, 0.4, 200)
    I = np.asarray(ausaxs.manual_fit(mol, q).evaluate([1.0]))
    sigma = 0.02*I + 2e-4*I[0]
    I_noisy = I + np.random.default_rng(1).normal(0, sigma)
    np.savetxt(out, np.column_stack([q, I_noisy, sigma]), header="q I Ierr, simulated with AUSAXS")


def build_hexamer() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        urllib.request.urlretrieve(HEXAMER_PDB, work / "3sba.pdb")
        lines = (work / "3sba.pdb").read_text().splitlines()
        single = [line for line in lines if line.startswith("ATOM") and line[21] == "A"]
        (work / "single.pdb").write_text("\n".join(single) + "\nEND\n")
        simulate(work / "3sba.pdb", work / "simulated.dat")
        indices, _ = ca_atoms(work / "single.pdb", [])
        # the chain and its five copies, the same atoms one chain further on each
        every = np.concatenate([indices + k*len(single) for k in range(6)])
        frames = read_trajectory(refine(HEXAMER_CONFIG, work), every)
    # the chain gold (colour 1), its copies grey (colour 0), seen down the six-fold axis of the refined ring
    copies = np.repeat(np.arange(6), len(indices))
    # narrower than the LAR1-2 animation, so the compact ring looks about as large as the elongated chain beside it
    build("rigidbody-symmetry", frames, copies, [1, 0, 0, 0, 0, 0], reference=-1, width=2.6)


BUILDS = {"lar": build_lar, "hexamer": build_hexamer}


def main() -> int:
    names = sys.argv[1:] or list(BUILDS)
    for name in names:
        if name not in BUILDS:
            print(f"unknown animation {name!r}; choose from {', '.join(BUILDS)}", file=sys.stderr)
            return 1
        BUILDS[name]()
    return 0


if __name__ == "__main__":
    sys.exit(main())
