#!/usr/bin/env python3
"""Measure how much the implicit hydrogens of AUSAXS change the SANS profile, for the sans-hydrogens application page.

For each structure, pdbfixer strips any hydrogens and adds them back at pH 7. The AMBER force field is passed on purpose:
without one, pdbfixer leaves every X-H bond about 1.19 Å long. The structure is then written twice:
  - <name>_H2O.pdb, with every hydrogen as protium;
  - <name>_D2O.pdb, with the exchangeable hydrogens (bonded to N, O or S) relabelled as deuterium, i.e. full exchange.

`ausaxs debye --neutron` then calculates the scattering of the molecule itself (no excluded volume, no hydration shell)
from the explicit hydrogens, and again from the implicit hydrogens AUSAXS adds to the heavy atoms in their place. The
implicit ones take their isotope from the solvent, with full exchange as well, so both describe the same molecule and
differ only in where the hydrogens sit. Writes figures/sans-hydrogens.csv: q, then the relative deviation
I_implicit/I_explicit - 1 in percent, both normalised at q = 0, for every structure and solvent.

Needs pdbfixer (pip install pdbfixer) and the ausaxs executable. Runs on the CPU.
Usage: python scripts/run_sans_hydrogens.py [--ausaxs PATH] [--work DIR]
"""
import argparse
import subprocess
import sys
import urllib.request
from pathlib import Path

import numpy as np
from openmm.app import ForceField, Modeller, PDBFile
from pdbfixer import PDBFixer

DOCS = Path(__file__).resolve().parent.parent
OUTPUT = DOCS / "figures" / "sans-hydrogens.csv"
RCSB = "https://files.rcsb.org/download/{}.pdb"
SASBDB = "https://www.sasbdb.org/media/pdb_file/{}_fit1_model1.pdb"

# name: (label on the page, url). Globular proteins of several sizes, two elongated rods and a hollow cage.
STRUCTURES = {
    "gb3":               ("GB3 (1P7F)",                     RCSB.format("1P7F")),
    "ubiquitin":         ("Ubiquitin (1UBQ)",               RCSB.format("1UBQ")),
    "lysozyme":          ("Lysozyme (6LYZ)",                RCSB.format("6LYZ")),
    "ovalbumin":         ("Ovalbumin (SASDWA3)",            SASBDB.format("SASDWA3")),
    "bsa":               ("Serum albumin (3B9L)",           RCSB.format("3B9L")),
    "dystrophin_r1-3":   ("Dystrophin R1–3 (SASDDJ9)",      SASBDB.format("SASDDJ9")),
    "dystrophin_r11-15": ("Dystrophin R11–15 (SASDFT4)",    SASBDB.format("SASDFT4")),
    "ferritin":          ("Ferritin 24-mer (SASDWC3)",      SASBDB.format("SASDWC3")),
}
QMAX = 0.5


def protonate(source: Path, work: Path, name: str) -> None:
    fixer = PDBFixer(filename=str(source))
    fixer.findMissingResidues()
    fixer.missingResidues = {}  # complete the residues that are there, but do not build missing loops
    fixer.findNonstandardResidues()
    fixer.replaceNonstandardResidues()
    fixer.removeHeterogens(keepWater=False)
    modeller = Modeller(fixer.topology, fixer.positions)
    modeller.delete([a for a in modeller.topology.atoms() if a.element is not None and a.element.symbol in ("H", "D")])
    fixer.topology, fixer.positions = modeller.topology, modeller.positions
    fixer.findMissingAtoms()
    fixer.addMissingAtoms()
    fixer.addMissingHydrogens(7.0, forcefield=ForceField("amber14-all.xml"))

    h2o = work / f"{name}_H2O.pdb"
    with open(h2o, "w") as file:
        PDBFile.writeFile(fixer.topology, fixer.positions, file, keepIds=True)

    exchangeable = set()
    for a, b in fixer.topology.bonds():
        for h, heavy in ((a, b), (b, a)):
            if h.element.symbol == "H" and heavy.element.symbol in ("N", "O", "S"):
                exchangeable.add(h.index)
    lines, index = [], -1
    for line in h2o.read_text().splitlines(keepends=True):
        if line.startswith(("ATOM", "HETATM")):
            index += 1
            if index in exchangeable:
                line = line[:12] + line[12:16].replace("H", "D", 1) + line[16:76] + " D" + line[78:]
        lines.append(line)
    (work / f"{name}_D2O.pdb").write_text("".join(lines))
    print(f"{name}: {index + 1} atoms, {len(exchangeable)} exchangeable hydrogens")


def debye(ausaxs: str, pdb: Path, out: Path, d2o: int, explicit: bool) -> np.ndarray:
    hydrogens = ["--keep"] if explicit else ["--discard", "--implicit"]
    subprocess.run(
        [ausaxs, "debye", str(pdb), "--neutron", "--no-gpu", "--qmax", "1", "-n", "401", "-o", f"{out}/",
         "hydrogens", *hydrogens, "solv", "--d2o", str(d2o)],
        check=True, capture_output=True,
    )
    return np.loadtxt(next(out.glob("simulated/*/debye.dat")), skiprows=2)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--ausaxs", default="ausaxs", help="the ausaxs executable")
    parser.add_argument("--work", type=Path, default=DOCS / ".cache" / "sans-hydrogens", help="downloads and intermediate files")
    args = parser.parse_args()
    args.work.mkdir(parents=True, exist_ok=True)

    columns, header, q = [], ["q"], None
    for name, (_, url) in STRUCTURES.items():
        source = args.work / f"{name}.pdb"
        if not source.exists():
            urllib.request.urlretrieve(url, source)
        protonate(source, args.work, name)
        for d2o, solvent in ((0, "H2O"), (1, "D2O")):
            pdb = args.work / f"{name}_{solvent}.pdb"
            explicit = debye(args.ausaxs, pdb, args.work / f"{name}_{solvent}_explicit", d2o, True)
            implicit = debye(args.ausaxs, args.work / f"{name}_H2O.pdb", args.work / f"{name}_{solvent}_implicit", d2o, False)
            q = explicit[:, 0]
            columns.append(100*((implicit[:, 1]/implicit[0, 1])/(explicit[:, 1]/explicit[0, 1]) - 1))
            header.append(f"{name}_{solvent}")

    keep = q <= QMAX + 1e-9
    np.savetxt(OUTPUT, np.column_stack([q, *columns])[keep], delimiter=",", header=",".join(header), comments="", fmt="%.5g")
    print(f"-> {OUTPUT.relative_to(DOCS)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
