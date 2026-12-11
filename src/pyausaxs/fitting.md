---
title: Fitting SAXS data in Python - AUSAXS
description: "Fit atomic structures to SAXS data in Python with pyAUSAXS: the fitted parameters, chi-square and residuals, and custom objectives."
---

# Fitting SAXS data in Python

A fit compares the calculated profile of a structure with a measurement, adjusting its scale, the background and the strength of the hydration shell until the two agree.

## Fitting a structure to data
```python {.run}
import pyausaxs as ausaxs
import matplotlib.pyplot as plt

mol = ausaxs.create_molecule("2epe.pdb")
mol.hydrate()
fit = mol.fit("2epe.dat")
print(f"reduced chi-square: {fit.chi2r():.2f}")
fit.plot()
plt.show()
```

## Reading the result
```python {.run .continue}
chi2 = fit.chi2()               # chi-square
dof = fit.dof()                 # degrees of freedom: data points minus fitted parameters
chi2r = fit.chi2r()             # reduced chi-square, chi2/dof
print(f"chi2 = {chi2:.1f}, dof = {dof}, chi2r = {chi2r:.2f}")

params = fit.fit_parameters()   # {name: (value, lower error, upper error)}, the lower error negative
for name, (value, lower, upper) in params.items():
    print(f"{name:>2} = {value:.4g}  {lower:+.2g} / {upper:+.2g}")

q, I, Ierr = fit.data_curve()   # the data used in the fit
I_fit = fit.fitted_curve()      # the fitted model at the same q values
r = fit.residuals()             # (I - I_fit)/Ierr
```
The model is `a·I(q) + b`, with the scale `a`, the background `b`, and the hydration shell `cw` fitted by default; the [API reference](reference/fitting.md#moleculefit) lists all parameters.

## What is fitted
`ausaxs.settings.fit` chooses which parameters are fitted, besides `a` and `b`:
```python {.run}
import pyausaxs as ausaxs

mol = ausaxs.create_molecule("2epe.pdb")
mol.hydrate()
ausaxs.settings.exv(ausaxs.ExvModel.fraser)   # cx needs a model other than the default, simple
ausaxs.settings.fit(
    fit_hydration=True,          # cw: almost always wanted
    fit_excluded_volume=True,    # cx
    fit_solvent_density=False,   # cr: prone to overfitting
)
fit = mol.fit("2epe.dat")
for name, (value, lower, upper) in fit.fit_parameters().items():
    print(f"{name:>2} = {value:.4g}  {lower:+.2g} / {upper:+.2g}")
```

## Custom fits and objectives
`ausaxs.manual_fit` evaluates the model for parameter values you choose, and leaves the fitting to you, e.g. for your own objective or several datasets at once:
```python {.run}
import numpy as np
import pyausaxs as ausaxs
from scipy.optimize import minimize_scalar

mol = ausaxs.create_molecule("2epe.pdb")
mol.hydrate()
ausaxs.settings.reset()                  # the default settings: only cw is fitted
data = ausaxs.read_data("2epe.dat")
q, I, Ierr = data.data()
model = ausaxs.manual_fit(mol, data)     # evaluates at the q values of the data

def chi2(cw):
    I_model = model.evaluate([cw])       # one value per fitted parameter: cw, then cx, cr
    # the best a and b for this profile follow from a weighted linear fit
    A = np.column_stack([I_model, np.ones_like(q)])/Ierr[:, None]
    (a, b), *_ = np.linalg.lstsq(A, I/Ierr, rcond=None)
    return np.sum(((I - a*I_model - b)/Ierr)**2)

best = minimize_scalar(chi2, bounds=(0, 5), method="bounded")
print(f"own fit:   cw = {best.x:.4f}, chi-square = {best.fun:.1f}")

fit = mol.fit(data)                      # the same fit, done by AUSAXS
print(f"mol.fit(): cw = {fit.fit_parameters()['cw'][0]:.4f}, chi-square = {fit.chi2():.1f}")
```

## Next steps
- Fit every frame of an [MD trajectory](trajectories.md).
- Refine the structure itself with [rigid-body refinement](../applications/rigid-body-refinement.md).
