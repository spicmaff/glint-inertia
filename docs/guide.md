# Glint Inertia · User guide

<p align="center">
  <a href="../README.md">← Home</a> &emsp;
  <a href="guide.ru.md" title="Переключить на русский"><img src="ui/language-en.svg" width="170" alt="Русский"></a>
</p>

[Quick start](#quick-start) · [Selected prints](#selected-prints) · [Controls](#inside-the-studio) · [Small molecules](#small-molecules) · [Ribbon](#04-ribbon) · [Tempera](#05-tempera) · [Riso and Raster](#riso-and-raster) · [Glint presets](#glint-presets) · [Video](#video) · [Build](#build-and-test)

## Quick start

Open the [studio](https://spicmaff.github.io/glint-inertia/studio/?lang=en) in a browser with WebGL 2. For offline work, download [Glint-Inertia.html](../downloads/Glint-Inertia.html?raw=true). It opens in Russian if your browser uses Russian, and in English otherwise. The **EN / RU** switch remembers your choice if the browser allows local storage.

The first structure is green fluorescent protein (GFP). Press <kbd>Space</kbd> to set it turning. The list at the top includes [proteins](../examples/orbit/README.md) and [small molecules](../examples/molecules/README.md). The arrows step through the current collection.

### Load a structure

**PDB ID** opens a record from RCSB PDB. Enter `4HHB` or `pdb_00004hhb` and press **Load** to see haemoglobin. Click the ID above the model to open the [original entry](https://www.rcsb.org/structure/4HHB). The studio starts with the first model in the deposited mmCIF file.

**Open file** reads PDB, mmCIF (`.cif`, `.mmcif`), MOL and SDF locally. Browsers with gzip decompression also open `.cif.gz` and `.mmcif.gz`. The original scene stays in the list alongside the most recent import.

Studio contacts RCSB when you submit a PDB ID or open a link containing `pdb`. Local files stay on your device. HTML snapshots created by PyMOL keep network access disabled.

### Share or reopen a scene

**Scene → Copy link** works for gallery models and structures loaded by PDB ID. The link restores the camera, zoom, assembly, selected chains, renderer and colours. PDB links request the latest entry from RCSB. No coordinates travel in the URL.

You can also write a short link by hand. For example, `studio/?pdb=1OUT&assembly=1&render=glint&color=chains` shows trout haemoglobin assembly 1 coloured by chain. Append `&chain=A&chain=A-2` to show just those two copies of chain A.

**Scene → Save JSON** writes the styling, camera, motion type, loop duration and **all source coordinates, including hidden chains**, to `glint-scene.json`. Use this file for local structures and PyMOL selections. Before sharing private data, remove sensitive atoms from the original file or PyMOL selection.

Choose **Scene → Open JSON** or **Open file** to restore the saved view, paused. The file works offline without the original structure. To reuse only the styling on a different model, use **Save preset** and **Load preset**.

### Assembly and chains

Load [streptavidin](https://www.rcsb.org/structure/1STP) with **PDB ID → 1STP**. The file contains one protein chain. Open **Assembly & chains** above **Appearance**, choose **Assembly 1** and click **Apply**. The tetramer has four copies of A. Click **Only** beside `A-2` to isolate the second copy. Check `A-4` as well to keep both. **Original coordinates** and **All** restore the deposited model.

Some entries have several assemblies. [1BRS](https://www.rcsb.org/structure/1BRS) has three barnase–barstar pairs, A/D, B/E and C/F. Each assembly lists its own chains. The counts in the dialog include atoms hidden by the water, hydrogen, ligand and alternate-location filters. The caption counts visible atoms. A selection stays with its structure when you change the renderer or language. It also applies to PNG and GIF exports.

The studio builds each copy locally from the mmCIF assembly generators and Cartesian operators or from PDB `REMARK 350` records. The mmCIF operators address `label_asym_id`. The picker groups the transformed segments by author chain ID and copy, including associated ligands and water. Copy suffixes such as `-2` distinguish repeated instances in the studio.

If the file has no assembly instructions, select chains from the original coordinates. This also applies to PyMOL snapshots. The compact gallery prints lack chain IDs. In public builds **Assembly & chains** on a print opens **PDB ID** with the code filled in. Click **Load** to fetch the full entry. The 200,000 atom limit applies to the input model and the selected copies before filtering. For larger assemblies, select fewer copies.

### Send a selection from PyMOL

1. Download the [plugin ZIP](../downloads/glint-inertia.zip?raw=true) and leave it zipped.
2. In PyMOL with Python 3 and Qt, choose **Plugin → Plugin Manager → Install new plugin → Choose file**. Select the ZIP. If the **Glint Inertia** menu entry is missing, restart PyMOL.
3. Set the view, then choose **Plugin → Glint Inertia**. Pick an object or enter a selection such as `chain A`. The selection opens in your browser. To browse the examples without a selection, choose **Gallery · proteins and small molecules**.

## Selected prints

To reproduce a [home page](../README.md) example, select the structure first, then choose its renderer under **Appearance**. The last column gives the representation, atom colours and hydrogen setting for the small molecule.

| Renderer | Protein | Small molecule | Molecule settings |
| --- | --- | --- | --- |
| Glint | GFP · [1EMA](https://www.rcsb.org/structure/1EMA) | Caffeine | Ball and stick · Balance · Show H |
| Riso | Calmodulin · [1CLL](https://www.rcsb.org/structure/1CLL) | DMSO | Space filling · Balance · Show H |
| Raster | IgG2a · [1IGT](https://www.rcsb.org/structure/1IGT) | Aspirin | Ball and stick · Original · Hide H |
| Ribbon · Tide | Myoglobin · [1A6M](https://www.rcsb.org/structure/1A6M) | Adamantane | Ball and stick · Original · Hide H |
| Tempera | Crambin · [1CRN](https://www.rcsb.org/structure/1CRN) | [Vanillin](https://spicmaff.github.io/glint-inertia/studio/?scene=vanillin&lang=en) | Ball and stick · Balance · H on O, N, S |

Each turn in the [protein](prints/proteins.webp) and [small molecule](prints/molecules.webp) animations takes six seconds (100 frames). Choose **Steady spin** for the same motion. Each structure has its own scale.

## Inside the studio

<img src="studio.png" width="100%" alt="GFP at 520% zoom in the Indigo palette. Fine lines and hollow squares follow the edges of the atoms.">

Zoom in to about 500% on GFP and play **Turn & pause**. When the turn ends, the pixel grid settles first, followed by the ink and fine lines. The last traces of motion fade within 320 ms. Inertia responds to changes in speed, so a **Steady spin** gives the layers no new impulse.

| Task | Controls |
| --- | --- |
| Frame the model | Drag to rotate, hold <kbd>Shift</kbd> and drag to pan, or scroll to zoom. Double-click to reset the view. |
| Pick out a chain | On an imported structure, choose **Colour by → Chains**, select the chain and click its swatch. |
| Animate | Below the model, choose **Turn & pause**, **Steady spin** or **Pan & pause**. Press Space to play or pause. |
| Reuse settings | **Save preset** writes settings for all five renderers to a JSON file. **Load preset** applies them to the current structure. Older JSON files still work. |
| Export | Save a PNG up to 4096 px on the long edge with optional transparency, or a GIF at 320–800 px and 12, 20 or 25 fps. In a comparison, the export uses the selected panel. |

<details>
<summary><strong>Colour, texture and motion controls</strong></summary>

- **Colour by** groups atoms by sequence, position, chain or element. You can also use a single colour or select a PyMOL colour to replace. The protein gallery has its own predefined groups.
- **Rendering** controls atom radius, contours, fine lines, relief, contrast and colour blending. For a uniform hue, choose **Single colour** and set **Colour blending** to zero.
- **Texture** controls cell size, pixelation, square density and square size. The shader checks which atom a cell belongs to before sampling its colour.
- **Inertia** sets the response to acceleration, compression and the delays for the grid, ink and lines. At zero response, the layers move with the model. The loop can last from 4 to 18 seconds.
- **Structure** filters water, hydrogen, ligands and ions in proteins. Water and hydrogen start hidden unless that would leave the view empty. The ligand filter retains common modified residues including CRO and MSE.

</details>

## Small molecules

[Glint-Molecules.html](../downloads/Glint-Molecules.html?raw=true) opens on caffeine. The file contains 24 atoms, but the counter reads 14. Choose **Hydrogen → Show** to bring the ten hydrogens into view. The formula C₈H₁₀N₄O₂ describes the whole molecule. The counter tracks only visible atoms.

**Auto** shows hydrogen and deuterium for structures with up to 12 input atoms. The editor can display only atoms present in the file.

### Ten views of one molecule

Choose **Compare 10 views** for your own molecule or download [Glint-Balance.html](../downloads/Glint-Balance.html?raw=true) for caffeine with hydrogens visible. The top row shows ball-and-stick models, the bottom row space-filling models. All ten share the same viewing angle.

Drag any model horizontally or press **Rotate** for an eight-second turn. **Editor** takes the molecule, rotation angle, atom colours and hydrogen setting back to the main view. The comparison itself uses the default renderer settings and the Tide preset for Ribbon.

[![Caffeine in Original, Balance and CPK colours](../examples/molecules/caffeine-palettes.jpg)](../downloads/Glint-Balance.html?raw=true)

| Atom colours | How elements appear |
| --- | --- |
| **Original** | The renderer sets the colours. Glint starts with teal carbon, coral oxygen and pale hydrogen. Several elements can share a colour. In Ribbon, **Accents** changes the colours of non-carbon atoms. |
| **Balance** | Each renderer has its own element palette. Carbon stays darker than nitrogen and oxygen has a warm accent. In **Riso + Raster** the left half of each swatch shows Riso and the right half shows Raster. |
| **CPK** | All five renderers use the same base colours. The key lists the visible elements. C, H/D, N, O, S, P, Cl, F, Br, I, B, Si and Fe have assigned colours. Other elements share a mauve tint. |

[![Caffeine in Glint, benzene in Riso, aspirin in Raster and adamantane in Ribbon](molecules.jpg)](../downloads/Glint-Molecules.html?raw=true)

### Coordinates and bonds

- The editor reads V2000 MOL files and the first record of a V2000 SDF file. A flat 2D layout stays flat. Single, double and triple bonds use one, two or three cylinders. Aromatic type 4 adds a dashed line. Charges and stereochemical annotations are omitted.
- The editor treats a single residue of 2–256 atoms with no protein backbone as a small molecule. This applies to PDB and mmCIF files and PyMOL selections. Bonds come from PyMOL or PDB `CONECT` records. Without a bond table the editor estimates single bonds from distances. Include a bond table to preserve bond orders.
- Glint, Riso and Raster share a depth buffer between atoms and bonds. Ribbon draws both representations with voxels.

[Caffeine in motion](../examples/molecules/caffeine-balance-h.mp4) · [Six clips and coordinate sources](../examples/molecules/README.md)

## 04 Ribbon

Open myoglobin (1A6M), select **Ribbon** and choose **05 · Tide**. The folded chain surrounds a haem group. Use **Ligands & ions** to change its colour or hide it. Once hidden, it stays hidden when you change presets.

**Default** uses copper for ligands. Six more presets set the ribbon, background and ligand colours together. Cobalt, Lichen and Tide use copper. Garnet, Mother of Pearl and Sunset use jade. The camera and motion stay as you set them.

The six ribbon swatches run from shadows to highlights. **Ligand colours** and **Background** can be edited separately. Manual changes set the preset to **Custom**. Use **Reset colours** to restore the original Ribbon palette.

<details>
<summary><strong>How Ribbon builds the protein trace</strong></summary>

Include Cα atoms in your selection. The editor reads secondary structure assignments from PyMOL, PDB `HELIX` and `SHEET` records, or mmCIF `_struct_conf` helices and `_struct_sheet_range` strands. For unannotated chains it estimates the assignments from backbone geometry.

The 28 gallery proteins have fixed ranges in [ribbon.json](../glint_inertia/ribbon.json). Indices start at zero and refer to the displayed Cα trace. GFP uses the assignments from 1EMA. The other entries use estimates from backbone geometry.

Ribbon omits water and hydrogen in proteins. Ligands are schematic. Haem appears as a flat ring around the iron atom, with some side groups omitted. Use PyMOL to inspect individual bonds.

</details>

## 05 Tempera

Open [crambin in Tempera](https://spicmaff.github.io/glint-inertia/studio/?gallery=1CRN&render=tempera&lang=en). Move **Graphic detail** left for softer washes or right for sharper facets and stronger lines. The default is 57%. Rotate the model to see the pigment follow the folds.

Choose a palette and move **Pigment balance** to the right to give A more space, or left to favour B. **Swap pigments** exchanges the two colours without moving the boundary. The other swatches control the seam, ink, accents and paper. A custom background stays in place until you click **Automatic background**.

The protein surface is a smoothed envelope of the visible atoms. Fine features can merge or disappear. The colour boundary and lines are decorative and carry no information about domains or experimental density.

For small molecules, **Tempera** switches to **Pigment II**. Open [vanillin](https://spicmaff.github.io/glint-inertia/studio/?scene=vanillin&lang=en) and turn the model. The brushstrokes turn with each atom. **Facets** (26%) controls how distinct the patches of colour are. **Graphic detail** (73%) sharpens the transitions between light and shadow and brings out the fine strokes. The protein slider keeps its own setting.

In **Ball and stick**, the two lines of each double bond stay separate. **Space filling** shows how the atoms fit together. **H on O, N, S** keeps only the hydrogen or deuterium sites bonded to those elements. In vanillin this leaves the H in the OH group visible. The molecular formula still includes all eight hydrogens.

## Riso and Raster

[![GFP in two inks on the left and black halftone dots on yellow paper on the right](finishes.jpg)](../downloads/Glint-360.html?raw=true)

[Glint-360.html](../downloads/Glint-360.html?raw=true) opens the same protein in Riso and Raster side by side. In the [standard editor](../downloads/Glint-Inertia.html?raw=true) and the PyMOL plugin, choose **View → Riso + Raster**. Both panels share a camera. Click a panel title to edit that side.

### Ink and paper

**Riso** starts with indigo and rose. A third colour appears where the two inks overlap.

Turn [adenylate kinase in Raster](https://spicmaff.github.io/glint-inertia/studio/?gallery=4AKE&render=raster&lang=en). The highlights stay clear, dots appear in the midtones, and the deepest shadows fill with navy ink. The dot grid stays still as the protein turns. Gold and blue bring out the surface relief. They do not mark protein domains. Adjust **Dot size** under **Colour and lighting**.

Small molecules appear on navy paper in **Original**. **Balance** and **CPK** use lighter paper so dark carbon atoms stand out. A background you choose stays in place when you switch modes.

| Control | Effect |
| --- | --- |
| **Effect strength** | At zero you see the underlying shading. Increase the value to bring out the print texture. |
| **Ink mix** | Sets how much the Riso or Raster inks change the base colours. |
| **Highlights** in Raster | **Paper** leaves the highlights clear of dots, **Matte** removes the glint and **Gloss** adds a reflection. |
| **Background** | Sets the colour outside the model. In Raster, turn off **Circle** and **Paper grain** for a flat background. **Automatic background** matches the paper again and restores the default circle and grain. |

### Lighting correction

Choose **View → Compare lighting**. Both panels use the same renderer, colours and camera angle. The right panel shows the correction. Adjust **Correction strength** or click **Auto** to set it by atom count.

In Riso and Raster a small neural network runs locally in the browser. It adjusts brightness using a 48 × 48 map of depth and coverage. The renderer handles the inks, dots and motion. [Model, training and validation](../training/README.md)

### Presets and palettes

In the **Preset** list, entries 01–12 select Riso, 13–24 Raster and 25–36 Glint. A preset changes colours and rendering settings. It keeps the camera, motion and atom filters. Each side of the paired view has its own preset.

To change just the colours, choose one of six palettes. The first three swatches set the pigments, the others set the outline, foil and paper. Open **Colour and lighting** for finer adjustments. After editing a transition colour, click **Recalculate** to derive the transitions from the pigments again.

- **Apply gallery settings** restores the renderer’s gallery colours and adjusts detail and lighting to the atom count.
- **Reset colours** applies to the selected renderer. **Reset all** restores settings for all five.
- To match a gallery example, pick the structure first. On imported models, presets that rely on gallery groups use sequence bands for proteins and element groups for small molecules. Files without the gallery still include all 36 presets and the six Ribbon presets.

## Glint presets

<p align="center">
  <a href="../examples/gfp.json?raw=true"><img width="49%" src="gallery/gfp.gif" alt="01 · GFP, 1EMA. Sequence bands in teal, coral and ochre."></a>
  <a href="../examples/hemoglobin.json?raw=true"><img width="49%" src="gallery/hemoglobin.gif" alt="02 · Haemoglobin, 2HHB. Four chains in a steady spin."></a><br>
  <a href="../examples/nucleosome.json?raw=true"><img width="49%" src="gallery/nucleosome.gif" alt="03 · Nucleosome, 1KX5. Warm DNA strands around a blue histone core."></a>
  <a href="../examples/groel.json?raw=true"><img width="49%" src="gallery/groel.gif" alt="04 · GroEL, 1AON. A single seven-subunit ring seen through its pore."></a>
</p>

Each image links to a JSON preset. Open the matching structure and choose **Load preset**. The file sets the colours, rendering controls and loop duration. Set the view and motion separately.

| Preset | Structure and selection | View and motion |
| --- | --- | --- |
| 01 · [Glint Pixel](../examples/gfp.json) | GFP · [1EMA](https://www.rcsb.org/structure/1EMA) · [Bundled PDB](../examples/1ema.pdb) | Initial view at 105% · Turn & pause |
| 02 · [Indigo](../examples/hemoglobin.json) | Haemoglobin · [2HHB](https://www.rcsb.org/structure/2HHB) · `all` | Orient the assembly and tilt slightly at 109% · Steady spin |
| 03 · [Copper](../examples/nucleosome.json) | Nucleosome · [1KX5](https://www.rcsb.org/structure/1KX5) · `polymer.nucleic or (polymer.protein and resi 30-120)` | Face the DNA wrap and tilt down slightly at 109% · Turn & pause |
| 04 · [Sea glass](../examples/groel.json) | GroEL · [1AON](https://www.rcsb.org/structure/1AON) · `chain H+I+J+K+L+M+N and polymer.protein` | Start with the ring axis vertical, then tilt towards the pore at 105% · Steady spin |

The nucleosome selection keeps the DNA and histone residues 30–120. The GroEL selection isolates one ring from the GroEL/GroES complex. Each loop lasts six seconds. Captions and colour samples were added after rendering.

## Scene data

<details>
<summary><strong>PyMOL commands and saved files</strong></summary>

```pml
glint
glint chain A
glint (chain A or chain B) and polymer.protein
glint all, 1, my-print.html, 0
```

The first four arguments set the selection (default `enabled`), state (`-1` for the current state), output filename and whether to launch the browser (1 or 0). The last command saves state 1 to `my-print.html` without opening a browser. Existing files are never overwritten. Set the fifth argument to zero to leave out the gallery, as in `glint all, 1, compact.html, 0, 0`.

The plugin copies the camera rotation and fits the selection to the frame. The original PyMOL scene stays intact. Run the command again after changing the structure or state.

**Scene HTML contains atomic coordinates and colours.** Temporary scenes are removed on normal PyMOL exit. Named files stay on disk. A preset can include object and chain names. PNG and GIF exports contain no coordinate table.

</details>

<details>
<summary><strong>Input limits and accuracy</strong></summary>

The editor reads up to 50 MB (including after decompression) and 200,000 atoms before filtering. PDB and mmCIF imports use the first model. For mmCIF the editor reads Cartesian coordinates from `_atom_site` in the first data block. It uses author chain IDs and residue numbers when available, retaining insertion codes and distinct label chains. BinaryCIF, fractional coordinates and chemical component dictionaries are outside the scope of this reader. For alternate locations it prefers a blank label, then A. Use a PyMOL selection for finer control. Rendering speed depends on the GPU, zoom and atom overlap.

Colour bands, patches and squares are decorative. Atom radii are approximate. The WebGL renderer uses analytic spheres and calculates relief in screen space. Lighting and pattern placement can differ from the original offline renderer.

</details>

## Citation

[Michael Fofonov](https://orcid.org/0009-0000-3077-3344) · Alferov University · [spicmaff@gmail.com](mailto:spicmaff@gmail.com)

> Fofonov, M. *Glint Inertia* (v1.0.0). [GitHub](https://github.com/spicmaff/glint-inertia).

Use [CITATION.cff](../CITATION.cff) for the software. In a figure caption, include the version you used, the PDB ID and any assembly or chain selection. Credit the structure authors by citing the primary publication.

> Rainbow trout hemoglobin, [PDB 1OUT](https://www.rcsb.org/structure/1OUT), biological assembly 1. Protein chains rendered in Glint Inertia 1.0.0. Coordinates from [Tame et al. (1996)](https://doi.org/10.1006/jmbi.1996.0355).

PDB archive data are available under [CC0](https://www.wwpdb.org/about/usage-policies). See the [RCSB PDB citation guidance](https://www.rcsb.org/pages/policies) and the [gallery sources](../examples/orbit/README.md#structure-sources). For local models, follow the terms of the original source.

## Build and test

The build uses the Python 3.9+ standard library. The Python tests include PyMOL integration when PyMOL is importable. The JavaScript tests require Node.js 18+.

```sh
python3 build.py
python3 -m unittest discover -s tests -v
node tests/core.cjs
node tests/finishes.cjs
node tests/ribbon.cjs
node tests/molecules.cjs
node tests/mmcif.cjs
node tests/assemblies.cjs
node tests/scenes.cjs
node tests/hemoglobin.cjs
```

The build writes to `dist/`. Run `python3 build.py --publish-files` to update all five files in `downloads/`.

Run `python3 build.py --release` in a clean checkout to verify all five downloads and stage the release files with `SHA256SUMS` under `dist/v1.0.0/`. To check a complete download on Linux, run `sha256sum -c SHA256SUMS` in that directory. The command keeps all files local.

- `python3 tests/browser.py /path/to/chrome` opens a temporary browser profile and compares pixels rendered in WebGL 2.
- `python3 tests/browser.py --playwright /path/to/chrome` requires the Playwright Python package. The full suite checks language switching and 60 combinations of five renderers, two representations, three palettes and two hydrogen settings.

## Video

<p align="center">
  <a href="https://spicmaff.github.io/glint-inertia/?demo=1&amp;lang=en"><picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="media/Five-renderers.jpg">
    <img width="100%" src="media/Five-renderers.webp" alt="GFP and caffeine in Glint, four more pairs in Riso, Raster, Ribbon and Tempera, then a flight through the GroEL ring.">
  </picture></a>
</p>

<p align="center">
  <a href="https://spicmaff.github.io/glint-inertia/?demo=1&amp;lang=en"><strong>Watch with sound · 20 s</strong></a> &emsp;
  <a href="media/Glint-Inertia.mp4?raw=true">Download 1080p · 60 fps</a> &ensp;
  <a href="media/Glint-Inertia-Web.mp4?raw=true">720p · 60 fps</a>
</p>

---

<p align="center">
  <a href="media/Glint-Inertia.svg">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="media/Glint-Inertia-dark.svg">
      <img src="media/Glint-Inertia.svg" width="284" alt="Glint Inertia">
    </picture>
  </a>
</p>

<p align="center">
  Logo &nbsp; <a href="media/Glint-Inertia.svg">SVG</a> · <a href="media/Glint-Inertia.png">PNG</a> &nbsp; · &nbsp; <a href="guide.ru.md">По-русски</a> &nbsp; · &nbsp; <a href="https://pymolwiki.org/index.php/PluginArchitecture">PyMOL plugins</a><br>
  Protein Data Bank &nbsp; <a href="https://www.rcsb.org/structure/1EMA">1EMA</a> · <a href="https://www.rcsb.org/structure/2HHB">2HHB</a> · <a href="https://www.rcsb.org/structure/1KX5">1KX5</a> · <a href="https://www.rcsb.org/structure/1AON">1AON</a>
</p>
