---
title: Rigid-body refinement against SAXS data - AUSAXS
description: Refine multi-domain proteins and symmetric complexes against SAXS data with AUSAXS by moving rigid bodies of an atomic model under constraints.
journey: apps
hands_on:
  - ../pyausaxs/reference/rigidbody.md: Rigid-body refinement API
hide:
  - toc
---

# Rigid-body refinement

<span class="ausaxs-name"><span class="au">AU</span>SAXS</span> refines multi-domain proteins and complexes against SAXS or SANS data, by moving rigid parts of an atomic model until its profile fits the measurement.

## Why rigid bodies
- **What is known.** High-resolution structures are often available for the individual domains of a protein, or the subunits of a complex. What is missing is how they are arranged in solution, for instance when they are joined by flexible linkers or crystallised separately.
- **What the data can tell.** A solution scattering profile is a one-dimensional, orientationally averaged measurement. It cannot determine an atomic structure, but it is sensitive to the overall shape. This is what the arrangement of a few large rigid bodies changes.
- **Constraints.** The arrangement must also be physically sensible: domains of the same chain stay connected through their linkers, and bodies may not overlap. Such constraints rule out many arrangements that would otherwise fit equally well.
- **Symmetries.** Many complexes are symmetric assemblies of identical subunits. Building them from a single subunit and refining only the symmetry leaves far fewer parameters to determine from the data.

<figure markdown="span">
![The five rigid bodies of the LAR1-2 protein, drawn as backbone traces in different colours, shift and rotate relative to each other while staying connected as the refinement fits them to SAXS data.](../assets/figures/rigidbody-trajectory.gif#only-light){ width="400" }
![The five rigid bodies of the LAR1-2 protein, drawn as backbone traces in different colours, shift and rotate relative to each other while staying connected as the refinement fits them to SAXS data.](../assets/figures/rigidbody-trajectory-dark.gif#only-dark){ width="400" }
</figure>

Since the data hold only low-resolution information, a good fit does not prove that a model is correct. It should be checked against what else is known about the system.

> [!IMPORTANT]
> Rigid-body refinement is still in active development.

## Try it in your browser
Here we split the protein LAR1-2, [LAR1-2-full.pdb](../assets/examples/LAR1-2-full.pdb), into its five domains, keep them connected through their linkers, and refine their arrangement against a SAXS measurement of it, [LAR1-2-full.dat](../assets/examples/LAR1-2-full.dat). The structure and the fit are saved after every accepted move, and animated: the structure from a fixed viewpoint, the fit with a ghost of the one before it, and the $\chi^2$. Press **Run**; it takes a minute or so.

??? example "Animation helper"

    The example draws its animation with this function, so that it shows only the pyAUSAXS calls. It runs by itself before it.

    ```python {.run .setup}
    import glob, re
    import numpy as np
    import matplotlib.pyplot as plt
    from matplotlib.animation import FuncAnimation
    import pyausaxs as ausaxs

    def read_fit(path):
        """The reduced chi-square and the columns q, I, Ierr and I_fit of a .fit file of a refinement."""
        with open(path) as f:
            f.readline()
            dof = float(re.search(r"dof=(\S+)", f.readline()).group(1))
        q, I, Ierr, Ifit = np.loadtxt(path, skiprows=3, usecols=(0, 1, 2, 3), unpack=True)
        return np.sum(((I - Ifit)/Ierr)**2)/dof, q, I, Ierr, Ifit

    def read_xyz(path, atoms):
        """The coordinates of the given atoms in every frame of an .xyz trajectory, as an array (frames, atoms, 3)."""
        lines = open(path).read().splitlines()
        n = int(lines[0])
        return np.array([[lines[start + 2 + i].split()[1:4] for i in atoms] for start in range(0, len(lines), n + 2)], dtype=float)

    def animate_refinement(folder, pdb, splits):
        """Animate the trajectory.xyz, initial.fit and step_<n>.fit that a refinement saved in folder: the Cα trace of
        each body, seen along the smallest principal axis of the first frame; the fit; and the reduced chi-square."""
        structure = ausaxs.read_pdb(pdb)
        ca = np.flatnonzero(np.asarray(structure.names()) == "CA")
        body = np.searchsorted(splits, np.asarray(structure.res_seqs())[ca], side="right")
        frames = read_xyz(f"{folder}/trajectory.xyz", ca)
        centre = frames[0].mean(axis=0)
        axes = np.linalg.svd(frames[0] - centre, full_matrices=False)[2][:2]
        xy = (frames - centre) @ axes.T

        steps = sorted(glob.glob(f"{folder}/step_*.fit"), key=lambda p: int(re.findall(r"\d+", p)[-1]))
        fits = [read_fit(p) for p in [f"{folder}/initial.fit", *steps]]
        chi2 = [fit[0] for fit in fits]
        q, I, Ierr = fits[0][1:4]
        n = min(len(xy), len(fits))

        fig = plt.figure(figsize=(9, 4.5))
        fig.subplots_adjust(left=0.02, right=0.98, bottom=0.12, top=0.97, wspace=0.2, hspace=0.45)
        grid = fig.add_gridspec(2, 2, width_ratios=(1, 1.2), height_ratios=(2, 1))
        ax_mol, ax_fit, ax_chi = fig.add_subplot(grid[:, 0]), fig.add_subplot(grid[0, 1]), fig.add_subplot(grid[1, 1])

        lo, hi = xy[:n].reshape(-1, 2).min(axis=0) - 5, xy[:n].reshape(-1, 2).max(axis=0) + 5
        ax_mol.set(xlim=(lo[0], hi[0]), ylim=(lo[1], hi[1]), aspect="equal")
        ax_mol.axis("off")
        traces = [ax_mol.plot([], [], lw=1.5, solid_capstyle="round")[0] for _ in range(body.max() + 1)]

        ax_fit.errorbar(q, I, Ierr, fmt=".", ms=2, color="gray", zorder=0, label="data")
        ghost, = ax_fit.plot([], [], color="C3", alpha=0.3, lw=1.2, label="previous fit")
        current, = ax_fit.plot([], [], color="C3", lw=1.5, label="fit")
        ax_fit.set(yscale="log", xlabel="q [Å⁻¹]", ylabel="I(q)")
        ax_fit.legend(loc="upper right", fontsize=8)

        ax_chi.plot(chi2[:n], color="lightgray")
        path, = ax_chi.plot([], [], color="C0")
        dot, = ax_chi.plot([], [], "o", color="C0")
        ax_chi.set(xlabel="accepted move", ylabel=r"$\chi^2_r$")
        ax_chi.xaxis.get_major_locator().set_params(integer=True)

        def show(i):
            for b, trace in enumerate(traces):
                trace.set_data(*xy[i, body == b].T)
            ghost.set_data(q, fits[max(i - 1, 0)][4])
            current.set_data(q, fits[i][4])
            path.set_data(range(i + 1), chi2[:i + 1])
            dot.set_data([i], [chi2[i]])
            return [*traces, ghost, current, path, dot]

        return FuncAnimation(fig, show, frames=n, interval=250)
    ```

```python {.run}
import pyausaxs as ausaxs

script = """
output out
load {
	pdb LAR1-2-full.pdb
	saxs LAR1-2-full.dat
	split 7 99 199 292
}
autoconstrain backbone
save trajectory.xyz
save initial.fit
parameters {
	iterations 300
	translate 10
	rotate 0.5
}
loop
	optimize_once
		on_improvement
			save trajectory.xyz
			save step_%.fit
		end
	end
end
"""
rb = ausaxs.prepare_rigidbody_refinement(script)
rb.run()
animate_refinement("out", "LAR1-2-full.pdb", splits=[7, 99, 199, 292])
```

## Example
> [!TIP]
> We highly recommend the [graphical interface](https://sastutorials.org/RigidBody/RigidBodyGUI.html) for rigid-body refinement. It lets you define the bodies, constraints and symmetries visually and writes the configuration script for you, which makes setting up a refinement much simpler than writing the script by hand.

Here we build the dimer of the SARS-CoV-2 main protease from a single chain, [SASDJG5_single.pdb](https://raw.githubusercontent.com/AUSAXS/AUSAXS/master/tests/files/SASDJG5_single.pdb), by refining a two-fold symmetry against a SAXS measurement of the dimer, [SASDJG5.dat](https://raw.githubusercontent.com/AUSAXS/AUSAXS/master/tests/files/SASDJG5.dat). Save the following script as `dimer.conf`. It declares the symmetry, keeps the two copies close to each other, and runs the refinement:

```
output output/dimer
load {
	pdb SASDJG5_single.pdb
	saxs SASDJG5.dat
}
symmetry p2
constrain {
	first b1s1
	second b1
	type attract
	distance 30
}
save initial.fit

parameters {
	iterations 1000
}
loop
	optimize_once
		on_improvement
			print "{iteration}/{iterations_total}: Accepted with new chi2 {chi2}"
		end
	end
end
save final.fit
save dimer.pdb
```

=== "Command line"

    ```bash
    ausaxs rigidbody dimer.conf
    ```

=== "pyAUSAXS"

    ```python
    import pyausaxs as ausaxs
    with open("dimer.conf") as f:
        rb = ausaxs.prepare_rigidbody_refinement(f.read())
    fit = rb.run() # columns q, I, I_err, I_fit
    ```

Before refinement, the two copies sit too far apart to fit the data; the refined dimer fits it well.

![Before refinement, the two copies of the monomer sit too far apart and fit the data poorly; the refined dimer follows the measured data across the full q range.](../assets/figures/rigidbody-fit.svg#only-light){ width="100%" }
![Before refinement, the two copies of the monomer sit too far apart and fit the data poorly; the refined dimer follows the measured data across the full q range.](../assets/figures/rigidbody-fit-dark.svg#only-dark){ width="100%" }

For a walkthrough in the graphical interface, see the [rigid-body tutorial](https://sastutorials.org/RigidBody/RigidBodyGUI.html). Every option of `ausaxs rigidbody`, and every element of the configuration scripts, is listed in its [documentation](../documentation/cli/rigidbody.md).

**In Python:** the pyAUSAXS reference for [rigid-body refinement](../pyausaxs/reference/rigidbody.md) shows how to run and follow a refinement from a script.
