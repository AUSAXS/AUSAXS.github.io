---
title: Validating EM maps in Python - AUSAXS
description: "Validate cryo-EM maps against SAXS data in Python with pyAUSAXS: scan the threshold level, read the chi-square landscape, and save the dummy structure."
---

# Validating EM maps in Python

An EM map has no absolute density scale, so the shape of the molecule depends on the level at which the map is cut. pyAUSAXS cuts the map at a range of levels, turns the voxels above each into a dummy structure, and fits its SAXS profile to the data. The [EM map validation](../applications/em.md) page explains the method.

The examples use the map of [EMD-24889](https://www.ebi.ac.uk/emdb/EMD-24889) and the SAXS data [SASDJG5](https://www.sasbdb.org/data/SASDJG5/). [This link](../../playground/notebook/?file=https%3A%2F%2Fftp.ebi.ac.uk%2Fpub%2Fdatabases%2Femdb%2Fstructures%2FEMD-24889%2Fmap%2Femd_24889.map.gz&file=https%3A%2F%2Fraw.githubusercontent.com%2FAUSAXS%2FAUSAXS%2Fmaster%2Ftests%2Ffiles%2FSASDJG5.dat) adds both to the folder of the [playground notebook](../playground/notebook.md), where you can paste and run the code below.

## Fitting a map to data
```python
import pyausaxs as ausaxs
import matplotlib.pyplot as plt

ausaxs.settings.em(sample_frequency=2)        # one voxel in eight: faster
emap = ausaxs.read_em_map("emd_24889.map")
fit = emap.fit("SASDJG5.dat", levels=(6, 15)) # the levels to scan
print(f"level {fit.level():.2f}, {fit.mass():.1f} kDa, chi2r {fit.chi2r():.2f}")
fit.plot_landscape()
fit.plot()
plt.show()
```
Levels are those of PyMOL: multiples of the root-mean-square of the map. Low levels give large dummy structures, which take longer to fit, so start with a coarse sampling and a range around the level you expect.

## Reading the landscape
The fit is a `FitResult` like any other, with the level and the χ² landscape of the scan in addition:
```python
level, chi2r, mass = fit.landscape("evaluated")    # every level evaluated, sorted
level, chi2r, mass = fit.landscape("minima")       # the local minima of the smoothed scan
level, chi2r, mass = fit.landscape("near_minimum") # the levels sampled around the minimum
print(f"chi2r near the minimum: {chi2r.mean():.2f} ± {chi2r.std():.2f}")
```
- **The minimum should be inside the range.** A minimum at the edge of the scan means that the best level may lie outside it: widen the range.
- **The hydration shell makes the χ² noisy near the minimum.** The mean χ² of the levels sampled around the minimum is a more honest figure than the minimum itself, and their spread shows how large a difference between two fits is noise.
- **Several minima of similar χ²** mean that the data cannot choose between their dummy structures.
- **The χ² is not the whole story.** SAXS and EM measure different things, so the agreement is rarely perfect; compare the shape of the fitted profile with the data, and look for systematic residuals.

## Looking at the dummy structure
```python
emap.save_model(fit.level(), "model.pdb")    # the dummy structure, with its hydration shell
print(f"{emap.mass(fit.level()):.1f} kDa")   # its approximate mass
```
Open `model.pdb` next to the map, cut at the same level, in PyMOL or ChimeraX to see what was fitted.

## Settings
`ausaxs.settings.em(sample_frequency=..., hydrate=...)` sets how densely the map is sampled, and whether the dummy structures get a hydration shell, which they do by default. The [API reference](reference/em.md) lists every method.
