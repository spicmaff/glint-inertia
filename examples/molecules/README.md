# Small molecules

<p align="center">
  <a href="../../README.md">← Home</a> &emsp;
  <a href="README.ru.md" title="Переключить на русский"><img src="../../docs/ui/language-en.svg" width="170" alt="Русский"></a>
</p>

[Open the offline studio](../../downloads/Glint-Molecules.html) using **Download raw file**. The first example is caffeine. Select a molecule by name or use the arrows to step through the list.

## Synchronized views

[Glint-Balance.html](../../downloads/Glint-Balance.html) opens directly on the eight-view comparison. The four columns are Glint, Riso, Raster and Ribbon. **Style** uses each finish's original colours. **Balance** assigns element colours separately for each finish. **CPK** starts with a common element palette. Each of the 16 molecules supports both ball-and-stick and space-filling views.

[![Three palette modes applied to caffeine](caffeine-palettes.jpg)](../../downloads/Glint-Balance.html)

Each H.264 example shows one full turn in eight seconds at 30 fps. The hydrogen switch changes the atoms shown, keeping the molecular formula and the 3D source intact.

| Palette | Hydrogen shown | Hydrogen hidden |
| --- | --- | --- |
| Style | [MP4](caffeine-style-h.mp4) | [MP4](caffeine-style.mp4) |
| Balance | [MP4](caffeine-balance-h.mp4) | [MP4](caffeine-balance.mp4) |
| CPK | [MP4](caffeine-cpk-h.mp4) | [MP4](caffeine-cpk.mp4) |

## Coordinates and bonds

The [gallery](../../glint_inertia/molecules.json) stores neutral structures. Each atom row contains X, Y, Z in ångströms and an uppercase element symbol. Each bond row contains two zero-based atom indices and a bond order. The gallery uses explicit hydrogens and Kekulé forms for aromatic rings. The displayed coordinates are illustrative conformers, not experimental measurements. The ring form of glucose is β-D-glucopyranose.

| Molecule | Formula | Atoms including H | SMILES |
| --- | --- | ---: | --- |
| Caffeine | C8H10N4O2 | 24 | `Cn1c(=O)c2c(ncn2C)n(C)c1=O` |
| Aspirin | C9H8O4 | 21 | `CC(=O)Oc1ccccc1C(=O)O` |
| Benzene | C6H6 | 12 | `c1ccccc1` |
| Pyridine | C5H5N | 11 | `n1ccccc1` |
| Naphthalene | C10H8 | 18 | `c1ccc2ccccc2c1` |
| Cyclohexane | C6H12 | 18 | `C1CCCCC1` |
| Ethanol | C2H6O | 9 | `CCO` |
| Acetone | C3H6O | 10 | `CC(C)=O` |
| Acetonitrile | C2H3N | 6 | `CC#N` |
| Acetic acid | C2H4O2 | 8 | `CC(=O)O` |
| DMSO | C2H6OS | 10 | `CS(C)=O` |
| Dichloromethane | CH2Cl2 | 5 | `ClCCl` |
| Glycine | C2H5NO2 | 10 | `NCC(=O)O` |
| Vanillin | C8H8O3 | 19 | `COc1cc(C=O)ccc1O` |
| β-D-Glucose | C6H12O6 | 24 | `OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O` |
| Adamantane | C10H16 | 26 | `C1C2CC3CC1CC(C2)C3` |

## Regeneration

The checked-in gallery is sufficient for the normal build. To regenerate it, run `python3 examples/molecules/generate.py` with NumPy and RDKit (generated with RDKit 2026.09.3). The script embeds 12 conformers per molecule with ETKDGv3, minimizes them with MMFF94 and takes the lowest-energy converged result. A rigid rotation reduces overlaps in the initial projection. The script does not add either dependency to the studio or PyMOL plugin.
