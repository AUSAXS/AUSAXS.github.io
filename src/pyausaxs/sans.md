---
title: Calculating SANS profiles in Python - AUSAXS
description: "Calculate SANS profiles of proteins in Python with pyAUSAXS: neutron scattering lengths, explicit hydrogens, the D2O fraction of the solvent and hydrogen exchange."
---

# Calculating SANS profiles in Python

Switch to neutrons, and set the solvent and hydrogens to match the sample. The [SANS application page](../applications/sans.md) explains the physics.

??? example "Plotting helper"

    The examples on this page draw their plots with this function, so that they show only the pyAUSAXS calls. It runs by itself before them.

    ```python {.run .setup}
    import matplotlib.pyplot as plt

    def plot(x=None, curves=None, logx=False, logy=True, xlabel="q [Å⁻¹]", ylabel="I(q)", gradient=False, **style):
        """Plot a curve, or a dict {label: curve} of curves, against x.
        gradient: colour the curves along a gradient, in order, instead of in distinct colours
        """
        if isinstance(curves, dict):
            n = len(curves)
            for i, (label, y) in enumerate(curves.items()):
                colour = plt.cm.viridis(0.9*i/max(n - 1, 1)) if gradient else None
                plt.plot(x, y, label=label, color=colour, **style)
        else:
            plt.plot(x, curves, **style)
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

## Switching to neutrons
Set the radiation before reading the structure:
```python {.run}
import pyausaxs as ausaxs

q, I_xray = ausaxs.create_molecule("2epe.pdb").debye()

ausaxs.settings.set("radiation", "neutron")
_, I_sans = ausaxs.create_molecule("2epe.pdb").debye()
plot(q, {"SAXS": I_xray/I_xray[0], "SANS": I_sans/I_sans[0]}, ylabel="I(q)/I(0)")
```

## Hydrogens
Keep the hydrogens of the structure, if it has them:
```python
ausaxs.settings.set("radiation", "neutron")
ausaxs.settings.set("keep_hydrogens", "true")
mol = ausaxs.create_molecule("model_with_hydrogens.pdb")
```

## The D₂O fraction of the solvent
The solvent is set by its scattering length density in fm/Å³:
```python {.run}
import pyausaxs as ausaxs

def solvent_density(d2o):
    return (1 - d2o)*(-0.0559) + d2o*0.6363    # from pure H₂O to pure D₂O

ausaxs.settings.set("radiation", "neutron")
profiles = {}
for d2o in (0, 0.2, 0.4, 0.6, 0.8, 1):
    ausaxs.settings.set("neutron_solvent_density", str(solvent_density(d2o)))
    mol = ausaxs.create_molecule("2epe.pdb")
    mol.clear_hydration()                       # before a fit, the shell hides the match point
    q, I = mol.debye()
    profiles[f"{d2o:.0%} D₂O"] = I/I[0]
plot(q, profiles, ylabel="I(q)/I(0)", gradient=True)
```

## Hydrogen exchange
The fraction of the exchangeable hydrogens, those bound to N, O or S, that has exchanged with the solvent:
```python {.run}
import pyausaxs as ausaxs

ausaxs.settings.set("radiation", "neutron")
profiles = {}
for exchange in (0, 0.5, 1):
    ausaxs.settings.set("neutron_exchange_efficiency", str(exchange))
    mol = ausaxs.create_molecule("2epe.pdb")
    mol.clear_hydration()
    q, profiles[f"{exchange:.0%} exchanged"] = mol.debye()
plot(q, profiles, gradient=True)
```

## Fitting SANS data
As for [SAXS](fitting.md), with the settings of the measurement:
```python
import pyausaxs as ausaxs

ausaxs.settings.set("radiation", "neutron")
ausaxs.settings.set("keep_hydrogens", "true")
mol = ausaxs.create_molecule("4f5s.pdb")
mol.hydrate()
fit = mol.fit("SASDWB3.dat")
```

## Next steps
- Calculate the [SAXS profile](scattering-profiles.md) of the same structure.
- See every setting in the [settings reference](reference/settings.md).
