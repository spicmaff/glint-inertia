<p align="center">
  <a href="https://spicmaff.github.io/glint-inertia/?lang=en"><picture>
    <source media="(max-width: 580px)" srcset="docs/ui/masthead-en-mobile.jpg">
    <img src="docs/ui/masthead-en.jpg" width="100%" alt="Glint Inertia · Molecular graphics · PyMOL and WebGL 2">
  </picture></a>
</p>

<p align="center">
  <a href="https://spicmaff.github.io/glint-inertia/studio/?lang=en"><img src="docs/ui/studio-en.svg" width="140" alt="Open studio"></a>&nbsp;<a href="downloads/glint-inertia.zip?raw=true"><img src="docs/ui/pymol.svg" width="133" alt="Download the PyMOL plugin (ZIP)"></a>
  <a href="docs/guide.md"><img src="docs/ui/guide-en.svg" width="110" alt="User guide"></a>&nbsp;<a href="README.ru.md" title="Переключить на русский"><img src="docs/ui/language-en.svg" width="170" alt="Русский"></a>
</p>

**Glint Inertia** renders proteins and small molecules in your browser. You can draw an entire PDB structure or isolate a single chain in PyMOL. Save a still image as a PNG or a rotating model as a looping GIF.

When the model stops turning, the ink and fine lines drift across the atoms for a fraction of a second. The ink settles just before the lines do. The atomic coordinates stay fixed.

<p align="center">
  <a href="https://spicmaff.github.io/glint-inertia/?demo=1&amp;lang=en"><picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/Five-renderers.jpg">
    <img width="100%" src="docs/media/Five-renderers.webp" alt="GFP and caffeine in Glint, four more pairs in Riso, Raster, Ribbon and Tempera, then a flight through the GroEL ring.">
  </picture></a>
</p>

<p align="center">
  <a href="https://spicmaff.github.io/glint-inertia/?demo=1&amp;lang=en"><strong>Watch with sound · 20 s</strong></a> &emsp;
  <a href="docs/media/Glint-Inertia.mp4?raw=true">Download 1080p · 60 fps</a> &ensp;
  <a href="docs/media/Glint-Inertia-Web.mp4?raw=true">720p · 60 fps</a>
</p>

## Proteins and small molecules

<p align="center">
  <a href="docs/guide.md#selected-prints"><picture>
    <source media="(max-width: 700px)" srcset="docs/prints/proteins-mobile.jpg">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/prints/proteins.jpg">
    <img width="100%" src="docs/prints/proteins.webp" alt="Glint · GFP (1EMA), Riso · calmodulin (1CLL), Raster · IgG2a (1IGT), Ribbon · myoglobin (1A6M), Tempera · crambin (1CRN).">
  </picture></a><br>
  <a href="https://spicmaff.github.io/glint-inertia/studio/?scene=compare&amp;lang=en"><picture>
    <source media="(max-width: 700px)" srcset="docs/prints/molecules-mobile.jpg">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/prints/molecules.jpg">
    <img width="100%" src="docs/prints/molecules.webp" alt="Glint · caffeine, Riso · space-filling DMSO, Raster · aspirin, Ribbon · adamantane, Tempera · ball-and-stick vanillin in Pigment II. Compare ten views of caffeine.">
  </picture></a>
</p>

**Glint** draws a fine outline around each atom. **Riso** layers two inks, while [**Raster**](https://spicmaff.github.io/glint-inertia/studio/?gallery=4AKE&render=raster&lang=en) uses halftone dots in the midtones. **Ribbon** traces the fold of a protein chain and uses voxels to draw small molecules. **Tempera** lays two colours over the folds of [crambin](https://spicmaff.github.io/glint-inertia/studio/?scene=1CRN&lang=en). For small molecules it switches to **Pigment II**. In [vanillin](https://spicmaff.github.io/glint-inertia/studio/?scene=vanillin&lang=en), short strokes follow the curve of each atom. The double bonds stay visible.

[**Compare all five renderers on caffeine**](https://spicmaff.github.io/glint-inertia/studio/?scene=compare&lang=en). The ball-and-stick and space-filling models rotate in sync. With **Balance**, carbon is deep teal in Glint and indigo in Riso. Switch to **CPK** to give each element the same base colour in all ten views.

[**Hemoglobin in three crystals**](https://spicmaff.github.io/glint-inertia/hemoglobin/?lang=en). Compare the structures of trout, human and goose hemoglobin. Switch from the asymmetric unit to the biological assembly to see how each set of chains forms a tetramer.

## Quick start

1. [Open the studio](https://spicmaff.github.io/glint-inertia/studio/?lang=en) in a browser with WebGL 2. For offline use, download the [HTML file](downloads/Glint-Inertia.html?raw=true). Use **EN / RU** to change languages.
2. Click **PDB ID** and enter `4HHB` to load haemoglobin from RCSB. You can also open a **PDB, mmCIF, MOL or SDF** file, [send a PyMOL selection](docs/guide.md#quick-start) or browse [28 proteins](examples/orbit/README.md) and [16 small molecules](examples/molecules/README.md).
3. Use **Assembly & chains** to choose a biological assembly or isolate chains. Drag to rotate the model. For animation, choose **Turn & pause** and press <kbd>Space</kbd>. Use **Export** to set PNG transparency or the GIF frame rate.
4. Open **Scene** to copy a link to a gallery model or RCSB entry. Choose **Save JSON** to reopen the scene offline.

[Controls](docs/guide.md#inside-the-studio) · [Gallery settings](docs/guide.md#selected-prints) · [Build and test](docs/guide.md#build-and-test)

---

[Michael Fofonov](https://orcid.org/0009-0000-3077-3344) · Alferov University &emsp; [Version 1.0.0](docs/releases/v1.0.0.md) · [Citation](docs/guide.md#citation) · [Licenses](NOTICE.md)
