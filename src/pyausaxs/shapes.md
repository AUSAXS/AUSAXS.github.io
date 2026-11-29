---
title: Scattering from geometric shapes in Python - AUSAXS
description: "Calculate the small-angle scattering of spheres, cylinders, ellipsoids and any homogeneous shape in Python with pyAUSAXS, by filling the shape with a lattice."
---

# Scattering from geometric shapes

pyAUSAXS calculates the scattering of any body of uniform density that you can describe with a function. This works for shapes without an analytical form factor, and for combinations of shapes.

## Uniform densities
A shape here is a _uniform density_: the scattering length density is the same everywhere inside the body, and zero outside. To calculate its scattering, pyAUSAXS fills the body with the cells of a cubic lattice. A lattice of point scatterers would not be uniform, however: it is mostly empty space between the points, and those gaps scatter too, adding features at high q that the real body does not have. Each cell therefore carries a space-filling Gaussian spherical form factor, a smooth blob with the volume of the cell, so that neighbouring cells blend into one continuous density. This is the same representation as the grid excluded volume model of [SAXS profiles](scattering-profiles.md#excluded-volume-models), which describes the volume a molecule takes from the solvent.

??? example "Plotting helper"

    The examples on this page draw their plots and shapes with these functions, so that they show only the pyAUSAXS calls. It runs by itself before them.

    ```python {.run .setup}
    import numpy as np
    import matplotlib.pyplot as plt

    def draw(bodies, step=3):
        """Draw a dict {label: Lattice} of bodies as their cells, with a quarter cut away to show the inside.
        step: draw only every step-th cell along each axis, so the cells stay visible
        """
        fig = plt.figure(figsize=(3.5*len(bodies), 3.8))
        fig.subplots_adjust(left=0, right=1, bottom=0, top=0.92, wspace=0)
        for i, (label, body) in enumerate(bodies.items()):
            sites = np.round(body.cells/body.spacing).astype(int)
            x, y, z = body.cells[np.all(sites % step == 0, axis=1) & ~((body.cells[:, 0] > 0) & (body.cells[:, 1] < 0))].T
            ax = fig.add_subplot(1, len(bodies), i + 1, projection="3d")
            ax.scatter(x, y, z, s=4, c=np.sqrt(x**2 + y**2 + z**2), cmap="viridis", depthshade=False)
            ax.set_box_aspect((np.ptp(x), np.ptp(y), np.ptp(z)))
            ax.view_init(elev=20, azim=-60)
            ax.set_title(label)
            ax.set_axis_off()
        plt.show()

    def plot(x=None, curves=None, data=None, reference=None, logx=False, logy=True, xlabel="q [Å⁻¹]", ylabel="I(q)", **style):
        """Plot a curve, or a dict {label: curve} of curves, against x.
        data:      measured data (q, I, Ierr), drawn as points with error bars
        reference: a (label, curve) pair, drawn as a black dashed line, e.g. an exact result
        """
        if data is not None:
            plt.errorbar(*data, fmt=".", color="gray", label="data")
        if isinstance(curves, dict):
            for label, y in curves.items():
                plt.plot(x, y, label=label, **style)
        elif curves is not None:
            plt.plot(x, curves, **style)
        if reference is not None:
            plt.plot(x, reference[1], "k--", label=reference[0])
        if logx:
            plt.xscale("log")
        if logy:
            plt.yscale("log")
        plt.xlabel(xlabel)
        plt.ylabel(ylabel)
        if plt.gca().get_legend_handles_labels()[1]:
            plt.legend()
        plt.show()
    ```

## A sphere
Describe the shape by a function of the coordinates in Å that is true inside it, and give the half-width of the box to search:
```python {.run}
import numpy as np
import pyausaxs as ausaxs

R = 30
sphere = ausaxs.shape.lattice(lambda x, y, z: x**2 + y**2 + z**2 <= R**2, extent=R, spacing=1)
q = np.linspace(0.01, 0.5, 500)
_, I = sphere.debye(q)
print(len(sphere), sphere.volume)    # number of cells, and their total volume in Å³
```
The function is called once on whole arrays of coordinates, so write it with NumPy operations. `debye()` takes the q values to calculate at, or uses the [default q axis](first-steps.md#units-and-q-range) without them. The intensity is on an absolute scale, with unit density: at q = 0 it equals the volume squared. For a sphere, it agrees with the exact form factor:
```python {.run .continue}
x = q*R
I_exact = (4*np.pi*R**3*(np.sin(x) - x*np.cos(x))/x**3)**2
plot(q, {"lattice": I}, reference=("exact", I_exact), ylabel="I(q) [Å⁶]")
```

## Other shapes
Any condition that NumPy can evaluate describes a shape. The box is searched from `-extent` to `extent` along each axis; give one extent per axis for elongated shapes:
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
draw(bodies)
```
Their profiles, normalised at q = 0:
```python {.run .continue}
profiles = {}
for name, body in bodies.items():
    _, I = body.debye(q)
    profiles[name] = I/I[0]
plot(q, profiles, ylabel="I(q)/I(0)")
```

## Choosing the lattice spacing
A smaller spacing follows the surface of the body more closely, and gives a better profile at high q, at the cost of more cells. As a rule, keep the spacing well below the smallest feature of the shape, and check that halving it does not change the profile in the q range you need:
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
plot(q, profiles, reference=("exact", I_exact), ylabel="I(q) [Å⁶]")
```
??? info "Large lattices and high q"

    The distances between the cells are counted with a fast Fourier transform, so even millions of cells are fast: a sphere of radius 30 Å at a spacing of 0.25 Å has about 7 million cells, and takes a few seconds.

    Beyond q ≈ 0.5 Å⁻¹, the width of the distance histogram limits the accuracy as well: for a sphere of radius 30 Å at q = 1.2 Å⁻¹, a spacing of 0.5 Å is 30% below the exact profile with the default bin width of 0.25 Å, and 5% with `ausaxs.settings.histogram(bin_width=0.05)`.

For your own lattices, e.g. cells read from a voxel map, create the body directly from the cell centres, which must lie on one lattice with the given spacing:
```python {.run}
import numpy as np
import pyausaxs as ausaxs

cells = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0]], dtype=float)
body = ausaxs.shape.Lattice(cells, spacing=1)
q, I = body.debye()
print(len(body), body.volume)
```

## Shapes from points: Shape2SAS
[Shape2SAS](https://github.com/andreashlarsen/Shape2SAS) ([Larsen et al., 2023](https://doi.org/10.1107/S1600576723005848)) calculates the scattering of shapes too, but with another philosophy. It fills a shape with randomly placed points, and sums their scattering with the Debye equation, for which it can use AUSAXS. Each point samples the density of the body, rather than filling a part of it:

| | pyAUSAXS lattices | Shape2SAS |
|---|---|---|
| The body | Cells of a lattice, which together form a continuous, uniform density | Random points, which sample the density |
| At high q | Follows the exact profile, as far as the lattice resolves the surface | Levels off where the finite number of points shows, unless many points are used |
| Each run | Gives the same result | Varies a little, with the random points |
| Built for | Any shape given as a function, as part of your own Python code | Models assembled from geometric subunits of different contrasts, with polydispersity, structure factors and simulated noisy data, from the command line, a web app or [SasView](https://www.sasview.org/) |

For a homogeneous body at high q, the lattice is the more accurate. For a quick model of a particle with several parts, or simulated data to plan an experiment, Shape2SAS has more of the pieces ready.

## Next steps
- For atomic structures instead of homogeneous bodies, see [SAXS profiles](scattering-profiles.md).
- The [homogeneous shapes example](https://github.com/AUSAXS/pyAUSAXS/blob/master/examples/8_homogeneous_shapes.py) compares lattices of different spacings with the exact sphere.
