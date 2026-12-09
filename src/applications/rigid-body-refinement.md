---
title: Rigid-body refinement against SAXS data - AUSAXS
description: Refine multi-domain proteins and symmetric complexes against SAXS data with AUSAXS by moving rigid bodies of an atomic model under constraints.
journey: apps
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

<div class="ausaxs-figure-row" markdown>
<figure markdown="span">
![The five rigid bodies of the LAR1-2 protein, drawn as backbone traces in different colours, shift and rotate relative to each other while staying connected as the refinement fits them to SAXS data.](../assets/figures/rigidbody-trajectory.gif#only-light)
![The five rigid bodies of the LAR1-2 protein, drawn as backbone traces in different colours, shift and rotate relative to each other while staying connected as the refinement fits them to SAXS data.](../assets/figures/rigidbody-trajectory-dark.gif#only-dark)
<figcaption>Five domains, kept connected through their linkers.</figcaption>
</figure>
<figure markdown="span">
![A single chain of T4 lysozyme, in gold, stays in place while its five grey copies swing around it into a closed six-fold ring.](../assets/figures/rigidbody-symmetry.gif#only-light)
![A single chain of T4 lysozyme, in gold, stays in place while its five grey copies swing around it into a closed six-fold ring.](../assets/figures/rigidbody-symmetry-dark.gif#only-dark)
<figcaption>One chain, six copies: only the symmetry is refined (simulated data).</figcaption>
</figure>
</div>

Since the data hold only low-resolution information, a good fit does not prove that a model is correct. It should be checked against what else is known about the system.

> [!IMPORTANT]
> Rigid-body refinement is still in active development.

## Example
> [!TIP]
> We highly recommend the [graphical interface](https://sastutorials.org/RigidBody/RigidBodyGUI.html) for rigid-body refinement. It lets you define the bodies, constraints and symmetries visually and writes the configuration script for you, which makes setting up a refinement much simpler than writing the script by hand.

=== "Command line"

    ``` title="dimer.conf"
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
    	iterations 100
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

    ```bash
    ausaxs rigidbody dimer.conf
    ```

=== "pyAUSAXS"

    ```python {.run}
    import pyausaxs as ausaxs
    import matplotlib.pyplot as plt

    script = """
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
    parameters {
    	iterations 100
    }
    loop
    	optimize_once
    	end
    end
    save dimer.pdb
    """
    rb = ausaxs.prepare_rigidbody_refinement(script)
    q, I, Ierr, I_fit = rb.run().T
    plt.errorbar(q, I, Ierr, fmt=".", ms=2, color="gray", label="SASDJG5")
    plt.plot(q, I_fit, label="refined dimer")
    plt.yscale("log")
    plt.xlabel("q [Å⁻¹]")
    plt.ylabel("I(q)")
    plt.legend()
    plt.show()
    ```

![Before refinement, the two copies of the monomer sit too far apart and fit the data poorly; the refined dimer follows the measured data across the full q range.](../assets/figures/rigidbody-fit.svg#only-light){ width="100%" }
![Before refinement, the two copies of the monomer sit too far apart and fit the data poorly; the refined dimer follows the measured data across the full q range.](../assets/figures/rigidbody-fit-dark.svg#only-dark){ width="100%" }
