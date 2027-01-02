# Small molecules

<p align="center">
  <a href="../../README.md">← Home</a> &emsp;
  <a href="README.ru.md" title="Переключить на русский"><img src="../../docs/ui/language-en.svg" width="170" alt="Русский"></a>
</p>

[Glint-Molecules.html](../../downloads/Glint-Molecules.html?raw=true) contains 16 molecules and opens on caffeine. Select a molecule by name or use the arrows to step through the list.

## Vanillin in Tempera

[Open vanillin in Pigment II](https://spicmaff.github.io/glint-inertia/studio/?scene=vanillin&lang=en). **Facets** and **Graphic detail** control the paint on the atoms. The H in the OH group is visible. Choose **Hydrogen → Show** to see all eight.

## Caffeine in motion

[Glint-Balance.html](../../downloads/Glint-Balance.html?raw=true) shows one molecule in all five renderers. The ball-and-stick models in the top row rotate in sync with the space-filling models below.

**Original** keeps each renderer’s inks. **Balance** picks distinct element colours from each renderer’s palette. **CPK** uses the same base colours across all five.

[![Caffeine in three palettes](caffeine-palettes.jpg)](../../downloads/Glint-Balance.html?raw=true)

The clips below show the first four renderers, with caffeine making one full turn in eight seconds (H.264, 30 fps). Hiding hydrogen leaves the formula and coordinates unchanged.

| Palette | Hydrogen shown | Hydrogen hidden |
| --- | --- | --- |
| Original | [MP4](caffeine-style-h.mp4) | [MP4](caffeine-style.mp4) |
| Balance | [MP4](caffeine-balance-h.mp4) | [MP4](caffeine-balance.mp4) |
| CPK | [MP4](caffeine-cpk-h.mp4) | [MP4](caffeine-cpk.mp4) |

## Coordinates and bonds

[molecules.json](../../glint_inertia/molecules.json) stores neutral structures with explicit hydrogens. Each atom row contains XYZ coordinates in ångströms and an uppercase element symbol. Each bond row contains two zero-based atom indices and a bond order.

The coordinates are calculated for illustration and may differ from experimental measurements. Aromatic rings use Kekulé forms. Glucose appears as β-D-glucopyranose.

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

## Regenerating the coordinates

Run `python3 examples/molecules/generate.py` from the repository root with NumPy and RDKit installed. The current gallery was generated with RDKit 2026.09.3. The editor, plugin and standard build all use the existing file.

The script generates 12 conformers per molecule with ETKDGv3 and minimises their energies with MMFF94. It selects the lowest-energy conformer among those that converged, then rotates it to reduce atom overlap in the initial view.
