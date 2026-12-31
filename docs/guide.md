# Glint Inertia · Studio guide

<p align="center">
  <a href="../README.md">← Home</a> &emsp;
  <a href="guide.ru.md" title="Переключить на русский"><img src="ui/language-en.svg" width="170" alt="Русский"></a>
</p>

[Quick start](#quick-start) · [Selected prints](#selected-prints) · [Small molecules](#small-molecules) · [Ribbon](#04-ribbon) · [Riso and Raster](#riso-and-raster) · [Controls](#inside-the-studio) · [Build](#build-and-test) · [Film](#form-colour-depth-motion)

## Quick start

**Try GFP in your browser**<br>
Save the [standalone HTML](../downloads/Glint-Inertia.html?raw=true) and open it locally. Press **Space** to rotate GFP. Use **Open file** to load your own file. For mmCIF, open the structure in PyMOL first.

**Install in PyMOL**

1. Download the [plugin ZIP](../downloads/glint-inertia.zip?raw=true) and keep it zipped.
2. In PyMOL, choose **Plugin → Plugin Manager → Install new plugin → Choose file**. Select the ZIP. Restart PyMOL if the menu entry is missing.
3. Load a structure and set the view. Choose **Plugin → Glint Inertia** and select an object or enter a selection such as `chain A`. The studio opens in your browser.

Both routes run locally in a **WebGL 2** browser. The plugin requires PyMOL with Python 3 and the Qt interface.

**EN / RU** switches the studio and comparison grid together. The studio starts in Russian for a Russian browser and in English otherwise. It remembers your choice when the browser allows local storage for this file. You can switch during playback without changing the model, camera or colours.

## Selected prints

On the [home page](../README.md), each finish pairs a protein with a small molecule. Select the structure in **Gallery** and choose the finish in **Appearance**. Use **Steady orbit** for a continuous turn. The examples below use different scales.

| Finish | Protein | Small molecule | Molecule settings |
| --- | --- | --- | --- |
| Glint | GFP · [1EMA](https://www.rcsb.org/structure/1EMA) | Caffeine | Ball and stick · Balance · Show H |
| Riso | Calmodulin · [1CLL](https://www.rcsb.org/structure/1CLL) | DMSO | Space filling · Balance · Show H |
| Raster | IgG2a · [1IGT](https://www.rcsb.org/structure/1IGT) | Aspirin | Ball and stick · Style · Hide H |
| Ribbon · Tide | Myoglobin · [1A6M](https://www.rcsb.org/structure/1A6M) | Adamantane | Ball and stick · Style · Hide H |

[Protein loop](prints/proteins.webp) · [Small molecule loop](prints/molecules.webp) · Six seconds per turn, 100 frames.

## Small molecules

[**Compare eight views**](../downloads/Glint-Balance.html) · [Watch caffeine rotate](../examples/molecules/caffeine-balance-h.mp4) · [All six clips](../examples/molecules/README.md)

Save **Glint-Balance.html** with **Download raw file** and open it locally in a WebGL 2 browser. It opens on caffeine with explicit hydrogens in **Balance**. The first row shows ball and stick, the second shows space filling. **Style**, **Balance** and **CPK** switch all eight views without changing the angle. Drag any model horizontally or press **Rotate** for an eight-second orbit.

**Studio** returns to the editor with the selected molecule, palette mode and angle. **Compare 8 views** also works with imported small molecules. The grid uses the default print settings and the Tide preset for Ribbon. Use **EN / RU** in the grid to change the language while the models rotate.

[![Caffeine in the original, Balance and CPK palettes](../examples/molecules/caffeine-palettes.jpg)](../downloads/Glint-Balance.html)

[![Caffeine in Glint, benzene in Riso, aspirin in Raster and adamantane in Ribbon](molecules.jpg)](../downloads/Glint-Molecules.html)

Download [Glint-Molecules.html](../downloads/Glint-Molecules.html) with **Download raw file** and open it locally. It starts with caffeine. The same 16 examples are under **Small molecules** in the plugin and both full studios. The arrows cycle within the selected collection.

- **Model** switches between **Ball and stick** and **Space filling**. Glint, Riso and Raster share a depth buffer for atoms and bonds. **04 Ribbon** draws the molecular geometry as voxels with the current Ribbon palette. The fourth print above uses **Прилив / Tide**.
- **Hydrogen → Auto** shows explicit H and D for up to 12 input atoms. **Show** and **Hide** override this independently of the protein filters. The formula describes the whole example. Counts describe the visible model.
- **Element groups** starts with teal carbon, coral oxygen, pale hydrogen and sand for the remaining elements. These are artistic palettes. Riso and Raster translate them into print inks. In Ribbon, **Accents** changes the non-carbon palette.
- **Atom colours → Balance** gives each finish its own palette. Carbon stays darker than nitrogen, oxygen uses a warm accent and hydrogen stays pale. In the paired view, the left half of each swatch shows Riso and the right half shows Raster.
- **Atom colours → CPK** keeps the elements recognisable across all four finishes. The key follows the visible atoms. This stylised palette covers C, H/D, N, O, S, P, Cl, F, Br, I, B, Si and Fe. Other elements share a mauve fallback. **Style** restores the original colours without changing the camera.
- **Open file** accepts MOL and the first record of SDF in **V2000** format. Coordinates are used as supplied, including flat 2D layouts. Single, double and triple bonds use one, two or three cylinders. Aromatic type 4 adds a broken line. Charges and stereochemical annotations are not drawn.
- A single residue of 2–256 atoms without a protein backbone can also come from PyMOL or PDB. The studio uses the PyMOL bond table or PDB **CONECT** records. With neither, it marks estimated single bonds based on distance. Use a bond table to preserve multiple bonds.

[Gallery structures and generation notes](../examples/molecules/README.md)

## 04 Ribbon

Open **Appearance → 04 Ribbon → Style** in the plugin or either offline studio. Ribbon starts with its original **Default** palette and copper ligands. The six additional presets change ribbon colours, background and ligands together while keeping the camera and motion. Cobalt, Lichen and Tide use copper. Garnet, Mother of Pearl and Sunset use jade.

Use **Ligands & ions** to select **Copper**, **Jade** or **Hide**. Hidden ligands and ions stay hidden across palette changes. The six ribbon swatches run from shadows to highlights. **Ligand colours** and **Background** are independent. Manual edits show **Custom**. Select **Default** or **Reset colours** to restore the original Ribbon colours. Save the choice with **Save style**, or export the active view as PNG or GIF.

The 28 protein gallery models use fixed secondary structure ranges in `glint_inertia/ribbon.json`. These index the displayed Cα traces, starting at zero. GFP uses the 1EMA sheet and helix records. Other gallery ranges were estimated from backbone geometry. Imports use PyMOL secondary structure or PDB HELIX/SHEET records, with a geometric approximation for unannotated chains. Include Cα atoms in the selection. Protein Ribbon omits water and hydrogen. Ligands are schematic. Heme is a flat ring around iron, and small side groups may be omitted. Use PyMOL for bond-level inspection.

## Riso and Raster

[![One full GFP view with indigo and rose inks on the left and a black screen on yellow paper on the right](finishes.jpg)](../downloads/Glint-360.html)

The plugin, the [standalone studio](../downloads/Glint-Inertia.html) and the [comparison shortcut](../downloads/Glint-360.html) use the same editor. The first two open in **Glint**. The comparison starts with **Riso + Raster**. Use **Download raw file** on GitHub and open the saved HTML in a WebGL 2 browser.

Choose the current structure or one of [28 proteins](../examples/orbit/README.md) or [16 small molecules](../examples/molecules/README.md) at the top. Arrow buttons step through the examples. **Open file** keeps the original scene available in the list. The PyMOL menu also offers **Gallery · proteins and small molecules** without a selection.

| Control | Effect |
| --- | --- |
| **View** | **Single** shows one finish. **Riso + Raster** shares one camera between prints. Click a title to edit that side. **ML off / on** compares one print with and without the lighting correction. |
| **Glint**, **Riso**, **Raster** | Each finish keeps its own colours when you switch proteins. The defaults are the original Glint pigments, indigo and rose Riso, and a dark Raster screen on yellow. |
| **Style** | Choose any of the 36 built-in atlas presets. Entries 01–12 use Riso, 13–24 Raster and 25–36 Glint. A choice selects the finish and keeps the camera, motion and atom filters. Each side of the Riso + Raster view keeps its own style. Manual edits show **Custom**. |
| **Palette** | Six starting palettes. The first three swatches set pigments, the others set outlines, foil and paper. **Transitions & light** controls the three transition colours, shadows, highlights and finish-specific tints. **Auto** restores automatic transitions. |
| **Inks and background** | Edit either Riso ink or the Raster dot ink, stock and lit paper. **Background** overrides the colour outside the molecule. **Auto background** restores the paper mix. Raster also has a separately tinted circle and two switches for the circle and grain. Turn both off for a flat background. |
| **Highlights** in Raster | **Paper** shrinks dots, **Matte** removes the glint and **Gloss** adds a reflection. |
| **Save style / Load style** | One JSON stores all four palettes. Earlier styles retain their original finishes. **Reset colours** affects only the selected finish. **Reset all** restores all four. Export uses the selected finish, including in comparison view. |

For an exact atlas view, select a gallery entry before choosing a style. Styles based on gallery groups use sequence bands on protein imports and element groups on small molecules. All 36 atlas styles and six Ribbon presets are also available in compact scenes with the gallery omitted.

**Use gallery settings** restores the selected palette and size-dependent print settings. **ML lighting** runs locally in Riso and Raster. It adjusts brightness from a 48 × 48 depth and coverage map. The renderer controls pigment, dots and motion. [Model, training and validation](../training/README.md)

## Inside the studio

<img src="studio.png" width="100%" alt="GFP at 520% in the Indigo palette. The EN / RU switch sits above the four finishes and print controls.">

**Watch the ink when the turn stops.** At high magnification, a contour breaks into two, three, five or six hollow squares. They travel over the atom and rejoin the line. The grid settles first, then the pigment and fine lines catch up.

Inertia responds to **acceleration**. A steady orbit produces no new impulses. The four responses fade within 320 ms. Set **Inertia → Response** to zero to see the underlying Glint Pixel style.

| Action | In the studio |
| --- | --- |
| Frame the molecule | Drag to rotate, Shift-drag to pan and scroll to zoom. Double-click to reset the view. |
| Colour a chain | Choose **Colour by → Chains**, pick a chain and change its swatch. |
| Compare motion | Select **Turn & stop**, **Steady orbit** or **Shift & stop**. Press **Space** to play or pause. |
| Reuse a look | **Save style** writes a JSON file. **Load style** applies it to the current structure. |
| Export | **PNG** up to 4096 px with optional transparency. **GIF** at 320–800 px and 12, 20 or 25 fps. |

<details>
<summary><strong>Palette, print and motion settings</strong></summary>

- **Colour by** offers sequence bands, spatial patches, chains, element groups (C, O, other), one pigment and imported PyMOL colours. In PyMOL mode select a source colour to remap it. The example set provides fixed gallery groups instead of chain names and imported colours.
- **Print** adjusts atom radius, contour weight, fine lines, relief, contrast and pigment crossover. Set **Pigment** to zero in single-pigment mode for a uniform hue.
- **Pixel & squares** sets cell size, pixelation, density and square size. The shader checks atom identity before sampling a cell so colours stay within each atom.
- **Inertia** controls response, grid delay, compression, pigment and line delays, and loop duration from 4 to 18 seconds.
- For proteins, **Structure** filters water, hydrogen, ligands and ions. Water and hydrogen start hidden unless this would hide the entire selection. The ligand filter retains common modified residues including CRO and MSE.

</details>

<details>
<summary><strong>PyMOL commands and scene privacy</strong></summary>

With a structure loaded, run any one of these commands.

```pml
glint
glint chain A
glint (chain A or chain B) and polymer.protein
glint all, 1, my-print.html, 0
```

The arguments are selection (default `enabled`), state (default `-1` for current), optional new HTML filename and launch (1 or 0). The last command saves a portable snapshot of state 1 without opening a browser. Existing files are never overwritten. The optional fifth argument controls the bundled examples. Use `glint all, 1, compact.html, 0, 0` for a smaller scene without the gallery.

The plugin copies the camera rotation and recentres the selected atoms. Rerun the command to refresh the snapshot after changing the structure or state. The original PyMOL scene remains unchanged.

**Scene HTML contains coordinates and colours.** Temporary scenes are removed on normal PyMOL exit. A named HTML stays on disk. Keep it private for sensitive structures. Style JSON can include chain and object names. Exported images contain no coordinate table.

</details>

<details>
<summary><strong>Input limits and interpretation</strong></summary>

The limit is 200,000 atoms before filtering. The PDB reader takes the first model and prefers blank alternate locations, then A. Use a PyMOL selection for finer control. Rendering speed depends on GPU, zoom and overlap.

Sequence bands, colour patches and square marks are decorative. Atom radii are display approximations. The WebGL port uses analytic spheres and screen-space relief. Its lighting and ornament placement differ from the original offline renderer.

</details>

## Build and test

Python 3.9+ builds the plugin and standalone demo with the standard library. The Python suite checks PyMOL integration when PyMOL is importable. The JavaScript tests use Node 18+.

```sh
python3 build.py
python3 -m unittest discover -s tests -v
node tests/core.cjs
node tests/finishes.cjs
node tests/ribbon.cjs
node tests/molecules.cjs
```

For a browser check, run `python3 tests/browser.py /path/to/chrome` after building. This opens a temporary headless profile and compares rendered pixels in WebGL 2.

For the full browser suite, install the optional Playwright Python package and run `python3 tests/browser.py --playwright /path/to/chrome`. This also checks the synchronized grid across three palettes, four finishes, both geometries and both hydrogen states.

The build writes to `dist/`. Run `python3 build.py --publish-files` to refresh all five files in `downloads/` locally.

## Four Glint prints and their styles

<p align="center">
  <a href="../examples/gfp.json"><img width="49%" src="gallery/gfp.gif" alt="01 · GFP, 1EMA. Sequence bands in teal, coral and ochre. Open the Glint Pixel style."></a>
  <a href="../examples/hemoglobin.json"><img width="49%" src="gallery/hemoglobin.gif" alt="02 · Haemoglobin, 2HHB. Four chains in a steady orbit. Open the Indigo style."></a><br>
  <a href="../examples/nucleosome.json"><img width="49%" src="gallery/nucleosome.gif" alt="03 · Nucleosome, 1KX5. Warm DNA strands around a blue histone core. Open the Copper style."></a>
  <a href="../examples/groel.json"><img width="49%" src="gallery/groel.gif" alt="04 · GroEL, 1AON. A single seven-subunit ring seen through its pore. Open the Sea glass style."></a>
</p>

Download the JSON from the selected print with GitHub’s **Download raw file** button. Open the matching structure in the studio and choose **Load style**. Styles store colour, rendering controls and loop duration. Set the camera and motion separately.

| Print and style | Structure and selection | View and motion |
| --- | --- | --- |
| 01 · [Glint Pixel](../examples/gfp.json) | GFP · [1EMA](https://www.rcsb.org/structure/1EMA) · [Bundled PDB](../examples/1ema.pdb) | Demo view at 105% · Turn & stop |
| 02 · [Indigo](../examples/hemoglobin.json) | Haemoglobin · [2HHB](https://www.rcsb.org/structure/2HHB) · `all` | Orient the assembly and tilt slightly at 109% · Steady orbit |
| 03 · [Copper](../examples/nucleosome.json) | Nucleosome · [1KX5](https://www.rcsb.org/structure/1KX5) · `polymer.nucleic or (polymer.protein and resi 30-120)` | Face the DNA wrap and tilt down slightly at 109% · Turn & stop |
| 04 · [Sea glass](../examples/groel.json) | GroEL · [1AON](https://www.rcsb.org/structure/1AON) · `chain H+I+J+K+L+M+N and polymer.protein` | Start with the ring axis vertical, then tilt towards the pore at 105% · Steady orbit |

The nucleosome view trims the histone tails by residue range. The GroEL view isolates one ring of a larger assembly. Each print rotates fixed coordinates over six seconds. The gallery adds captions and colour samples to the rendered frames.

## Form. Colour. Depth. Motion.

https://github.com/user-attachments/assets/6e6e16ef-a401-4500-ac7c-bd51f69643b5

<p align="center">
  <a href="https://github.com/spicmaff/glint-inertia/raw/refs/heads/main/docs/media/Glint-Inertia.mp4"><strong>Download Full HD</strong></a> &nbsp; 1080p · 48 fps · 22.4 MB<br>
  <a href="https://github.com/spicmaff/glint-inertia/raw/refs/heads/main/docs/media/Glint-Inertia-Web.mp4">Smaller file</a> &nbsp; 720p · 24 fps · 9.3 MB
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
