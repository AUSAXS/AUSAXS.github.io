#!/usr/bin/env python3
"""Build the figure of the sans-hydrogens application page from figures/sans-hydrogens.csv.

The data are made by run_sans_hydrogens.py: the relative deviation of the profile with implicit hydrogens from the one with
explicit hydrogens, for several proteins in H2O and D2O. Writes sans-hydrogens.svg and sans-hydrogens-dark.svg to
src/assets/figures/; use them as a pair:

    ![alt](../assets/figures/sans-hydrogens.svg#only-light)
    ![alt](../assets/figures/sans-hydrogens-dark.svg#only-dark)

Needs matplotlib. Usage: python scripts/build_sans_hydrogen_figure.py
"""
import sys

import matplotlib
matplotlib.use("svg")
import matplotlib.pyplot as plt
import numpy as np

from build_debye_figures import style
from build_figures import OUTPUT
from build_fit_figure import DOCS, THEMES
from run_sans_hydrogens import OUTPUT as DATA, STRUCTURES

SOLVENTS = {"H2O": "100% H$_2$O", "D2O": "100% D$_2$O"}
YLIM = (-12, 3)
# the part of viridis each scheme draws with, so that every line stands out from the background
PALETTE = {"light": (0, 0.8), "dark": (0.3, 1)}


def draw(data: dict, colours: dict, scheme: str):
    style(colours)
    fig, axes = plt.subplots(1, 2, figsize=(7, 3.6), sharey=True)
    fig.subplots_adjust(left=0.1, right=0.98, top=0.92, bottom=0.3, wspace=0.08)
    fig.patch.set_alpha(0)
    palette = plt.get_cmap("viridis")(np.linspace(*PALETTE[scheme], len(STRUCTURES)))
    for ax, (solvent, title) in zip(axes, SOLVENTS.items()):
        ax.spines[["top", "right"]].set_visible(False)
        ax.patch.set_alpha(0)
        ax.grid(True, color=colours["line"], lw=0.6)
        ax.set_axisbelow(True)
        ax.axhspan(-1, 1, color=colours["line"], alpha=0.6, lw=0)
        for colour, (name, (label, _)) in zip(palette, STRUCTURES.items()):
            ax.plot(data["q"], data[f"{name}_{solvent}"], color=colour, lw=1.4, label=label)
        ax.set_title(title, fontsize=10, color=colours["ink"])
        ax.set_xlim(0, data["q"][-1])
        ax.set_ylim(*YLIM)
        ax.set_xlabel(r"$q$ (Å$^{-1}$)")
    axes[0].set_ylabel("implicit / explicit − 1 (%)")
    handles, labels = axes[0].get_legend_handles_labels()
    fig.legend(handles, labels, loc="lower center", ncol=4, frameon=False, fontsize=8, handlelength=1.5, columnspacing=1.2)
    return fig


def main() -> int:
    raw = np.genfromtxt(DATA, delimiter=",", names=True, deletechars="")
    data = {name: np.clip(raw[name], YLIM[0] - 1, YLIM[1] + 1) for name in raw.dtype.names}
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for scheme, colours in THEMES.items():
        fig = draw(data, colours, scheme)
        out = OUTPUT / ("sans-hydrogens.svg" if scheme == "light" else "sans-hydrogens-dark.svg")
        fig.savefig(out, format="svg", metadata={"Date": None})
        plt.close(fig)
        print(f"-> {out.relative_to(DOCS)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
