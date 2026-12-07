---
title: Scattering from geometric shapes in Python - AUSAXS
description: "Calculate the small-angle scattering of spheres, cylinders, ellipsoids and any homogeneous shape in Python with pyAUSAXS, by filling the shape with a lattice."
---

# Scattering from geometric shapes

pyAUSAXS calculates the scattering of any body of uniform density that you can describe with a function. This works for shapes without an analytical form factor, and for combinations of shapes.

## Uniform densities
A shape here is a _uniform density_: the scattering length density is the same everywhere inside the body, and zero outside. To calculate its scattering, pyAUSAXS fills the body with the cells of a cubic lattice. Each cell carries a space-filling Gaussian spherical form factor, a smooth blob with the volume of the cell, so that neighbouring cells blend into one continuous density.

![A one-dimensional cut through a lattice body. Nine point scatterers sit at equal spacing d, each carrying a Gaussian density. Their sum is nearly flat inside the body, rippling by about 9% around the uniform density, and falls off smoothly over about one spacing at the surface.](../assets/figures/uniform-density.svg#only-light){ width="100%" }
![A one-dimensional cut through a lattice body. Nine point scatterers sit at equal spacing d, each carrying a Gaussian density. Their sum is nearly flat inside the body, rippling by about 9% around the uniform density, and falls off smoothly over about one spacing at the surface.](../assets/figures/uniform-density-dark.svg#only-dark){ width="100%" }

??? example "Plotting helper"

    The examples on this page draw their plots and shapes with these functions, so that they show only the pyAUSAXS calls. It runs by itself before them.

    ```python {.run .setup}
    import numpy as np
    import matplotlib.pyplot as plt

    def cells(ax, body, step, colour=None, size=4, zoom=1):
        """Draw a body as its cells on a 3D axes, with a quarter cut away to show the inside.
        step:   draw only every step-th cell along each axis, so the cells stay visible
        colour: one colour for all cells, or by default, colours by the distance from the centre
        zoom:   how much of its axes the body fills; 3D axes leave a wide margin at 1
        """
        sites = np.round(body.cells/body.spacing).astype(int)
        x, y, z = body.cells[np.all(sites % step == 0, axis=1) & ~((body.cells[:, 0] > 0) & (body.cells[:, 1] < 0))].T
        if colour is None:
            ax.scatter(x, y, z, s=size, c=np.sqrt(x**2 + y**2 + z**2), cmap="viridis", depthshade=False)
        else:
            ax.scatter(x, y, z, s=size, color=colour, depthshade=True)
        ax.set_box_aspect((np.ptp(x), np.ptp(y), np.ptp(z)), zoom=zoom)
        ax.view_init(elev=20, azim=-60)
        ax.set_axis_off()

    def draw(bodies, step=3):
        """Draw a dict {label: Lattice} of bodies as their cells, with a quarter cut away to show the inside.
        step: draw only every step-th cell along each axis, so the cells stay visible
        """
        fig = plt.figure(figsize=(3.5*len(bodies), 3.8))
        fig.subplots_adjust(left=0, right=1, bottom=0, top=0.92, wspace=0)
        for i, (label, body) in enumerate(bodies.items()):
            ax = fig.add_subplot(1, len(bodies), i + 1, projection="3d")
            cells(ax, body, step)
            ax.set_title(label)
        plt.show()

    def plot(x=None, curves=None, data=None, reference=None, shapes=None, residuals=False, logx=True, logy=True, xlabel="q [Å⁻¹]", ylabel="I(q)", **style):
        """Plot a curve, or a dict {label: curve} of curves, against x.
        data:      measured data (q, I, Ierr), drawn as points with error bars
        reference: a (label, curve) pair, drawn as a black dashed line, e.g. an exact result
        shapes:    a Lattice, or a dict {label: Lattice} with the labels of the curves, drawn in the bottom-left
                   corner in the colours of their curves
        residuals: also plot the relative deviation of each curve from the reference, in a pane below
        """
        if residuals:
            fig, (ax, below) = plt.subplots(2, 1, sharex=True, figsize=(9, 6), height_ratios=(3, 1.3))
            fig.subplots_adjust(hspace=0.06)
        else:
            fig, ax = plt.subplots(figsize=(9, 4.5))
        lines = {}
        if data is not None:
            ax.errorbar(*data, fmt=".", color="gray", label="data")
        if isinstance(curves, dict):
            for label, y in curves.items():
                lines[label], = ax.plot(x, y, label=label, **style)
        elif curves is not None:
            lines[None], = ax.plot(x, curves, **style)
        if reference is not None:
            ax.plot(x, reference[1], "k--", label=reference[0])
        if logx:
            ax.set_xscale("log")
        if logy:
            ax.set_yscale("log")
        ax.set_ylabel(ylabel)
        if residuals:
            for line in lines.values():
                below.plot(x, line.get_ydata()/reference[1] - 1, color=line.get_color())
            below.axhline(0, color="k", ls="--")
            below.set_ylim(-0.5, 0.5)
            below.set_ylabel("relative deviation")
            below.set_xlabel(xlabel)
        else:
            ax.set_xlabel(xlabel)
        if ax.get_legend_handles_labels()[1]:
            ax.legend(loc="upper right")
        if shapes is not None:
            if not isinstance(shapes, dict):
                shapes = {None: shapes}
            first = next(iter(lines.values())).get_color() if lines else "C0"
            box, width = ax.get_position(), min(0.45, 0.6/len(shapes))
            zoom = 1.5 if len(shapes) == 1 else 1.15   # narrow boxes clip tall bodies at a larger zoom
            for i, (label, body) in enumerate(shapes.items()):
                colour = lines[label].get_color() if label in lines else first
                inset = fig.add_axes((box.x0 + (0.01 + i*width)*box.width, box.y0 + 0.08*box.height, width*box.width, 0.56*box.height), projection="3d")
                inset.patch.set_alpha(0)
                cells(inset, body, step=max(1, round(np.ptp(body.cells)/body.spacing/14)), colour=colour, size=2, zoom=zoom)
                if label is not None:
                    inset.text2D(0.5, 0, label, transform=inset.transAxes, ha="center", va="top", fontsize=9, color=colour)
        plt.show()
    ```

## A sphere
Describe the shape by a function of the coordinates in Å that is true inside it. The interior of a sphere of radius $R$ is

$$
x^2 + y^2 + z^2 \le R^2,
$$

and `extent` is the half-width of the box searched for it. The function is called once on whole arrays of coordinates, so write it with NumPy operations. The intensity is on an absolute scale with unit density, so for a sphere it should match the exact form factor:
```python {.run}
import numpy as np
import pyausaxs as ausaxs

R = 30
sphere = ausaxs.shape.lattice(lambda x, y, z: x**2 + y**2 + z**2 <= R**2, extent=R, spacing=1)
q = np.linspace(0.01, 0.5, 500)
_, I = sphere.debye(q)

x = q*R
I_exact = (4*np.pi*R**3*(np.sin(x) - x*np.cos(x))/x**3)**2
plot(q, {f"lattice ({len(sphere)} points)": I}, reference=("exact", I_exact), shapes=sphere, ylabel="I(q) [Å⁶]")
```

## Other shapes
```python {.run}
import numpy as np
import pyausaxs as ausaxs

q = np.linspace(0.01, 0.5, 500)

# a cylinder of radius 20 Å and length 100 Å along z
cylinder = ausaxs.shape.lattice(lambda x, y, z: (x**2 + y**2 <= 20**2) & (np.abs(z) <= 50), extent=(20, 20, 50))

# an ellipsoid with semi-axes 20, 30 and 50 Å
ellipsoid = ausaxs.shape.lattice(lambda x, y, z: (x/20)**2 + (y/30)**2 + (z/50)**2 <= 1, extent=(20, 30, 50))

# a hollow sphere: a shell between 25 and 30 Å
shell = ausaxs.shape.lattice(lambda x, y, z: (x**2 + y**2 + z**2 <= 30**2) & (x**2 + y**2 + z**2 >= 25**2), extent=30)

bodies = {"cylinder": cylinder, "ellipsoid": ellipsoid, "hollow sphere": shell}

profiles = {}
for name, body in bodies.items():
    _, I = body.debye(q)
    profiles[name] = I/I[0]
plot(q, profiles, shapes=bodies, ylabel="I(q)/I(0)")
```

## Choosing the lattice spacing
A smaller spacing follows the surface more closely, at the cost of more cells:
```python {.run}
import numpy as np
import pyausaxs as ausaxs

R = 30
q = np.linspace(0.01, 0.5, 500)
x = q*R
I_exact = (4*np.pi*R**3*(np.sin(x) - x*np.cos(x))/x**3)**2

profiles = {}
for spacing in (4, 2, 1):
    body = ausaxs.shape.lattice(lambda x, y, z: x**2 + y**2 + z**2 <= R**2, extent=R, spacing=spacing)
    _, profiles[f"spacing {spacing} Å"] = body.debye(q)
plot(q, profiles, reference=("exact", I_exact), residuals=True, ylabel="I(q) [Å⁶]")
```
Keep the spacing well below the smallest feature of the shape. Even millions of cells are fast, as their distances are counted with a fast Fourier transform. Beyond q ≈ 0.5 Å⁻¹, also narrow the distance histogram, e.g. `ausaxs.settings.histogram(bin_width=0.05)`.

## Shapes from points: Shape2SAS
[Shape2SAS](https://github.com/andreashlarsen/Shape2SAS) ([Larsen et al., 2023](https://doi.org/10.1107/S1600576723005848)) calculates the scattering of shapes too, but evaluates it differently. The intensity of a uniform body is an integral over all pairs of points in it,

$$
I(q) = \rho^2 \int_V \int_V \frac{\sin(q|\mathbf{r} - \mathbf{r}'|)}{q|\mathbf{r} - \mathbf{r}'|} \, d\mathbf{r} \, d\mathbf{r}',
$$

which Shape2SAS estimates by Monte Carlo integration: it draws $N$ random points in the body, and sums the Debye equation over their pairs. The estimate is exact only in the limit $N \to \infty$. At finite $N$ it carries statistical noise, which is largest relative to the signal at high q, where it fills in the minima, and which changes from run to run. pyAUSAXS instead tiles the body with space-filling cells. The tiling is exact in the interior, and its error lies at the surface, where the cubic cells follow the curved boundary as a staircase; a smaller spacing follows it more closely.

![A cut through a sphere, filled in two ways with 80 elements each. Left: random points scattered over the disc, sampling it unevenly. Right: square cells that tile the disc without gaps, with a staircase edge that sticks out of the circle in some places and falls short of it in others.](../assets/figures/sampling.svg#only-light){ width="100%" }
![A cut through a sphere, filled in two ways with 80 elements each. Left: random points scattered over the disc, sampling it unevenly. Right: square cells that tile the disc without gaps, with a staircase edge that sticks out of the circle in some places and falls short of it in others.](../assets/figures/sampling-dark.svg#only-dark){ width="100%" }

Here is the same sphere in both:
```python {.run}
from shape2sas.models import getPointDistribution
from shape2sas.theoretical_scattering import calc_pr_func, calc_Pq_func

import numpy as np
import pyausaxs as ausaxs

R = 30
q = np.linspace(0.01, 0.5, 500)
x = q*R
P_exact = (3*(np.sin(x) - x*np.cos(x))/x**3)**2

# pyAUSAXS: a lattice of 1 Å cells
sphere = ausaxs.shape.lattice(lambda x, y, z: x**2 + y**2 + z**2 <= R**2, extent=R, spacing=1)
_, I = sphere.debye(q)

# Shape2SAS: 8000 random points, its default
points = getPointDistribution(["sphere"], [1], [[R]], [[0, 0, 0]], [[0, 0, 0]], True, 8000)
r, _, pr, _ = calc_pr_func(points, use_ausaxs=False)
_, P = calc_Pq_func(q, r, pr, 1, points.volume_total)

plot(q, {f"pyAUSAXS ({len(sphere)} cells)": I/sphere.volume**2, "Shape2SAS (8000 points)": P},
     reference=("exact", P_exact), residuals=True, ylabel="I(q)/I(0)")
```
The biggest advantage of Shape2SAS is that each point carries its own contrast, so a body need not be uniform, which a tiling of identical cells handles poorly. It is also better suited to extended models, since its predefined subunits can be combined as you please, and it adds polydispersity, structure factors and simulated noisy data, from the command line, a web app or [SasView](https://www.sasview.org/).

For modelling shapes in general, we recommend Shape2SAS. The lattice is for the niche where the body is truly uniform and speed matters.

## Next steps
- For atomic structures instead of homogeneous bodies, see [SAXS profiles](scattering-profiles.md).
- The [homogeneous shapes example](https://github.com/AUSAXS/pyAUSAXS/blob/master/examples/8_homogeneous_shapes.py) compares lattices of different spacings with the exact sphere.
