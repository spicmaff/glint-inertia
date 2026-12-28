<p align="center">
  <img src="docs/glint.svg" width="100%" alt="Glint Inertia · Molecular print studio">
</p>

<p align="center">
  <b>Turn a PyMOL selection into an animated molecular print.</b><br>
  Tune the ink, pigment and pixel grid in your browser. Export transparent PNGs or looping GIFs.
</p>

<p align="center">
  <a href="https://github.com/spicmaff/glint-inertia/raw/refs/heads/main/downloads/glint-inertia.zip"><b>Download PyMOL plugin</b></a>
  &nbsp; · &nbsp; <a href="https://github.com/spicmaff/glint-inertia/raw/refs/heads/main/downloads/Glint-Inertia.html">Offline GFP demo</a>
  &nbsp; · &nbsp; <a href="#quick-start">Quick start</a>
  &nbsp; · &nbsp; <a href="README.ru.md">По-русски</a>
</p>

<table align="center" width="100%">
  <tr>
    <td width="50%" align="center">
      <a href="docs/gallery/gfp.gif"><img width="100%" src="docs/gallery/gfp.gif" alt="GFP turning in three bands of ochre, coral and teal"></a><br>
      <b>01 &nbsp; Green fluorescent protein</b><br>
      <a href="https://www.rcsb.org/structure/1EMA">1EMA</a> · Sequence bands · <a href="examples/gfp.json">Glint Pixel</a>
    </td>
    <td width="50%" align="center">
      <a href="docs/gallery/hemoglobin.gif"><img width="100%" src="docs/gallery/hemoglobin.gif" alt="Four individually coloured haemoglobin chains in a steady orbit"></a><br>
      <b>02 &nbsp; Haemoglobin</b><br>
      <a href="https://www.rcsb.org/structure/2HHB">2HHB</a> · Four chains · <a href="examples/hemoglobin.json">Indigo</a>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="docs/gallery/nucleosome.gif"><img width="100%" src="docs/gallery/nucleosome.gif" alt="Gold and vermilion DNA wrapping a cool blue histone core"></a><br>
      <b>03 &nbsp; Nucleosome</b><br>
      <a href="https://www.rcsb.org/structure/1KX5">1KX5</a> · DNA and histone core · <a href="examples/nucleosome.json">Copper</a>
    </td>
    <td width="50%" align="center">
      <a href="docs/gallery/groel.gif"><img width="100%" src="docs/gallery/groel.gif" alt="Seven GroEL subunits rotating around an open central cavity"></a><br>
      <b>04 &nbsp; GroEL ring</b><br>
      <a href="https://www.rcsb.org/structure/1AON">1AON</a> · Seven subunits · <a href="examples/groel.json">Sea glass</a>
    </td>
  </tr>
</table>

## Quick start

**With PyMOL** · Download the [plugin ZIP](https://github.com/spicmaff/glint-inertia/raw/refs/heads/main/downloads/glint-inertia.zip) and keep it zipped. In PyMOL, choose **Plugin → Plugin Manager → Install new plugin → Choose file**. Load a structure, set the view and open **Plugin → Glint Inertia**. Select an object or type a selection expression. The studio opens in your browser.

**Without PyMOL** · Save the [standalone HTML](https://github.com/spicmaff/glint-inertia/raw/refs/heads/main/downloads/Glint-Inertia.html) and open it locally. GFP is built in. Choose **Open PDB** to replace it with a local PDB file. For mmCIF, open the file in PyMOL and use the plugin.

Both paths use **WebGL 2**. The plugin also needs a Python 3 build of PyMOL with the Qt interface. No server, account or external render service is needed.

| In the studio | Action |
| --- | --- |
| Rotate · Pan · Zoom | Drag · Shift-drag · Scroll |
| Restore the view | Double-click the canvas or click the zoom percentage |
| Match a gallery print | Download its linked JSON using GitHub’s download button, then choose **Load style** |
| Change a single chain | Choose **Colour by → Chains**, pick the chain and edit its swatch |
| Compare the motion | Switch between **Turn & stop**, **Steady orbit** and **Shift & stop**. Press Space to play or pause |
| Save the result | **Export → PNG** up to 4096 px with optional transparency, or **GIF** at 320–800 px and 12, 20 or 25 fps |

## What moves

Zoom in on a square as the molecule slows down. A short piece of ink splits into two, three, five or six hollow tiles and folds back together. The main outline stays with the atom. The grid settles first, followed by the pigment and the fine inner lines.

**Inertia responds to changes in velocity.** A constant orbit produces no new impulses. The four response curves settle within 320 ms. Set **Inertia → Response** to zero to isolate the underlying Glint Pixel style.

<details>
<summary><b>Recreate the four gallery views</b></summary>

Load one structure at a time in PyMOL. Each example uses a six-second cycle. The JSON files store appearance and timing. Set the view and motion separately. The gallery GIFs were rendered by the studio shader and compressed for this page.

| Print | PyMOL selection | Starting view | Motion |
| --- | --- | --- | --- |
| [GFP](examples/gfp.json) | Bundled [1EMA](examples/1ema.pdb) | Default demo view, about 105% | Turn & stop |
| [Haemoglobin](examples/hemoglobin.json) | `all` | Orient the assembly, then tilt slightly, 109% | Steady orbit |
| [Nucleosome](examples/nucleosome.json) | `polymer.nucleic or (polymer.protein and resi 30-120)` | Face the DNA wrap, tilt down slightly, 109% | Turn & stop |
| [GroEL](examples/groel.json) | `chain H+I+J+K+L+M+N and polymer.protein` | Start with the ring axis vertical in PyMOL, then tilt the view towards the pore in the studio, 105% | Steady orbit |

The nucleosome print keeps the DNA and crops the histone tails by residue range. The GroEL print isolates one ring from a larger assembly. These are illustrative selections. The animation rotates fixed coordinates.

</details>

<details>
<summary><b>PyMOL command and data handling</b></summary>

With a structure loaded, run any one of these commands.

```pml
glint
glint chain A
glint (chain A or chain B) and polymer.protein
glint all, 1, my-print.html, 0
```

The arguments are selection (default `enabled`), state (default `-1` for current), optional new HTML filename, and launch (1 or 0). The last command saves a portable snapshot of state 1 without opening a browser. Existing files are never overwritten.

The plugin copies the camera rotation and recentres the selected atoms. Rerun the command to refresh the snapshot after changing the structure or state. The original PyMOL scene remains unchanged.

**A scene HTML contains coordinates and colours.** Temporary scenes are removed on normal PyMOL exit. A named HTML stays on disk. Keep it private for sensitive structures. Style JSON can include chain and object names. Exported images contain no coordinate table.

</details>

<details>
<summary><b>Print controls and limits</b></summary>

- **Palette** controls three pigments, ink, foil and paper. Start with one of six palettes. Colour by sequence, spatial patches, chains, element groups (C, O, other), a single pigment or imported PyMOL colours.
- **Print** adjusts radius, contour weight, fine lines, relief, contrast and pigment crossover. Set Pigment to zero for a uniform hue in the one-pigment mode.
- **Pixel & squares** sets cell size, mix, density and tile size. The shader checks atom identity before sampling a cell so colours stay within the projected atom.
- **Inertia** adjusts response, grid delay, compression, pigment delay, line delay and loop duration (4–18 seconds).
- **Structure** controls water, hydrogen, ligands and ions. Water and hydrogen start hidden unless this would hide the entire selection. The ligand filter retains common modified residues including CRO and MSE.

Input is limited to 200,000 atoms before filtering. The PDB reader takes the first model and prefers blank alternate locations, then A. Use a PyMOL selection for finer control. Rendering speed depends on the GPU, zoom and overlap. Select a smaller assembly if necessary.

Sequence bands, colour patches and square marks are graphic choices. They carry no assigned biological meaning. Atom radii are display approximations. The WebGL port uses analytic spheres and screen-space relief. Its lighting and ornament placement differ from the original offline renderer.

</details>

## Build from source

Python 3.9+ builds the plugin and standalone demo with the standard library. The Python suite checks PyMOL integration when PyMOL is importable. The JavaScript tests use Node 18+.

```sh
python3 build.py
python3 -m unittest discover -s tests -v
node tests/core.cjs
```

The build writes to `dist/`. Run `python3 build.py --publish-files` to refresh the two downloadable files in `downloads/` locally.

---

Coordinates from the Protein Data Bank · [1EMA](https://www.rcsb.org/structure/1EMA) · [2HHB](https://www.rcsb.org/structure/2HHB) · [1KX5](https://www.rcsb.org/structure/1KX5) · [1AON](https://www.rcsb.org/structure/1AON)<br>
[PyMOL plugin documentation](https://pymolwiki.org/index.php/PluginArchitecture) · [Русская инструкция](README.ru.md)
