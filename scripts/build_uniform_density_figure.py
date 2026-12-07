#!/usr/bin/env python3
"""Build the uniform density sketch shown on the pyAUSAXS shapes page.

A 1D cut through a lattice body: point scatterers on a lattice of spacing d, each carrying a space-filling
Gaussian exp(-pi x^2/d^2) (the 1D analogue of a Gaussian sphere with the volume of its cell). Their sum is an
almost flat density inside the body, against the ideal uniform step. Writes uniform-density.svg and
uniform-density-dark.svg to src/assets/figures/; use them as a pair:

    ![alt](../assets/figures/uniform-density.svg#only-light)
    ![alt](../assets/figures/uniform-density-dark.svg#only-dark)

Needs numpy and matplotlib. Usage: python scripts/build_uniform_density_figure.py
"""
import sys

import matplotlib
matplotlib.use("svg")
import matplotlib.pyplot as plt
import numpy as np

from build_figures import DOCS, OUTPUT

# The colours of build_fit_figure.THEMES, copied so this script does not need pyausaxs.
THEMES = {
    "light": {"ink": "#1f2733", "muted": "#57606a", "line": "#d3dae3", "data": "#3a4556", "fit": "#b07c12"},
    "dark":  {"ink": "#e6edf3", "muted": "#8b949e", "line": "#3a4556", "data": "#c9d1d9", "fit": "#e3b341"},
}

SPACING = 1.0
CELLS = np.arange(-4, 5) * SPACING           # nine cells, the body spans [-4.5, 4.5]
EDGE = CELLS[-1] + SPACING/2


def gaussian(x, centre):
    return np.exp(-np.pi*(x - centre)**2/SPACING**2)


def draw(colours: dict):
    x = np.linspace(-6.5, 6.5, 2000)
    blobs = [gaussian(x, c) for c in CELLS]
    total = np.sum(blobs, axis=0)
    ideal = (np.abs(x) <= EDGE).astype(float)

    plt.rcParams.update({"font.family": "sans-serif", "font.size": 10, "svg.fonttype": "none"})
    fig, ax = plt.subplots(figsize=(7, 2.6))
    fig.subplots_adjust(left=0.07, right=0.99, bottom=0.17, top=0.97)
    ax.set_facecolor("none")

    ax.plot(x, ideal, color=colours["muted"], lw=1, ls="--", label="uniform body")
    for i, b in enumerate(blobs):
        ax.plot(x, b, color=colours["data"], lw=0.9, alpha=0.55, label="one cell" if i == 0 else None)
    ax.plot(x, total, color=colours["fit"], lw=2.2, label="sum of cells")
    ax.plot(CELLS, np.zeros_like(CELLS), "o", ms=6, color=colours["data"], clip_on=False, zorder=5)

    # the lattice spacing between two neighbouring cells
    y = -0.13
    ax.annotate("", xy=(CELLS[5], y), xytext=(CELLS[6], y),
                arrowprops={"arrowstyle": "<->", "color": colours["muted"], "lw": 0.9, "shrinkA": 0, "shrinkB": 0},
                annotation_clip=False)
    ax.text((CELLS[5] + CELLS[6])/2, y - 0.04, "d", ha="center", va="top", color=colours["muted"], style="italic")

    ax.set_xlim(x[0], x[-1])
    ax.set_ylim(0, 1.42)
    ax.set_xticks([])
    ax.set_yticks([0, 1])
    ax.set_ylabel("density", color=colours["ink"])
    ax.tick_params(colors=colours["muted"])
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    for side in ("left", "bottom"):
        ax.spines[side].set_color(colours["line"])
    legend = ax.legend(loc="upper right", frameon=False, ncol=3, fontsize=9)
    for text in legend.get_texts():
        text.set_color(colours["ink"])
    return fig


def main() -> int:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for scheme, colours in THEMES.items():
        fig = draw(colours)
        out = OUTPUT / ("uniform-density.svg" if scheme == "light" else "uniform-density-dark.svg")
        fig.savefig(out, format="svg", transparent=True, metadata={"Date": None})
        plt.close(fig)
        print(f"-> {out.relative_to(DOCS)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
