#!/usr/bin/env python3
"""Build the sketch comparing Monte Carlo sampling and lattice tiling, shown on the pyAUSAXS shapes page.

A 2D cut through a sphere, filled in two ways with about the same number of elements: random points that sample the
density (Shape2SAS, Monte Carlo integration), and the cells of a square lattice that tile it (pyAUSAXS), whose error
sits at the curved surface. Writes sampling.svg and sampling-dark.svg to src/assets/figures/; use them as a pair:

    ![alt](../assets/figures/sampling.svg#only-light)
    ![alt](../assets/figures/sampling-dark.svg#only-dark)

Needs numpy and matplotlib. Usage: python scripts/build_sampling_figure.py
"""
import sys

import matplotlib
matplotlib.use("svg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.patches import Circle, Rectangle

from build_figures import DOCS, OUTPUT

# The colours of build_fit_figure.THEMES, copied so this script does not need pyausaxs.
THEMES = {
    "light": {"ink": "#1f2733", "muted": "#57606a", "line": "#d3dae3", "data": "#3a4556", "fit": "#b07c12"},
    "dark":  {"ink": "#e6edf3", "muted": "#8b949e", "line": "#3a4556", "data": "#c9d1d9", "fit": "#e3b341"},
}

RADIUS = 1.0
SPACING = 0.2   # the lattice of the right panel; the left gets as many random points as it has cells


def cells():
    """The centres of the lattice cells inside the circle."""
    sites = np.arange(-RADIUS + SPACING/2, RADIUS, SPACING)   # symmetric about the centre, with no site on the circle
    x, y = np.meshgrid(sites, sites)
    inside = x**2 + y**2 <= RADIUS**2
    return x[inside], y[inside]


def samples(n, rng):
    """n points drawn uniformly inside the circle."""
    r = RADIUS*np.sqrt(rng.uniform(size=n))
    phi = rng.uniform(0, 2*np.pi, size=n)
    return r*np.cos(phi), r*np.sin(phi)


def draw(colours: dict):
    plt.rcParams.update({"font.family": "sans-serif", "font.size": 10, "svg.fonttype": "none", "svg.hashsalt": "sampling"})
    fig, (left, right) = plt.subplots(1, 2, figsize=(7, 3.4))
    fig.subplots_adjust(left=0.01, right=0.99, bottom=0.01, top=0.88, wspace=0.08)

    cx, cy = cells()
    px, py = samples(len(cx), np.random.default_rng(3))

    left.plot(px, py, "o", ms=3.5, color=colours["data"])
    left.set_title("Monte Carlo: random samples", color=colours["ink"])

    for x, y in zip(cx, cy):
        right.add_patch(Rectangle((x - SPACING/2, y - SPACING/2), SPACING, SPACING, facecolor=colours["fit"], alpha=0.35,
                                  edgecolor=colours["fit"], lw=0.6))
    right.plot(cx, cy, "o", ms=2, color=colours["data"])
    right.set_title("Lattice: space-filling cells", color=colours["ink"])

    for ax in (left, right):
        ax.add_patch(Circle((0, 0), RADIUS, fill=False, color=colours["ink"], lw=1.4, ls="--", zorder=5))
        ax.set_xlim(-1.18, 1.18)
        ax.set_ylim(-1.18, 1.18)
        ax.set_aspect("equal")
        ax.set_axis_off()
    return fig


def main() -> int:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for scheme, colours in THEMES.items():
        fig = draw(colours)
        out = OUTPUT / ("sampling.svg" if scheme == "light" else "sampling-dark.svg")
        fig.savefig(out, format="svg", transparent=True, metadata={"Date": None})
        plt.close(fig)
        print(f"-> {out.relative_to(DOCS)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
