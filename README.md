<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/media/Glint-Inertia-dark.svg">
    <img src="docs/media/Glint-Inertia.svg" width="352" alt="Glint Inertia">
  </picture>
</p>

<p align="center">
  <strong>A molecular illustration studio for the browser and PyMOL</strong>
</p>

<p align="center">
  <a href="downloads/Glint-Inertia.html?raw=true"><strong>Studio&nbsp;(HTML)</strong></a> &emsp;
  <a href="downloads/glint-inertia.zip?raw=true">PyMOL&nbsp;plugin&nbsp;(ZIP)</a> &emsp;
  <a href="docs/guide.md">Guide</a> &emsp;
  <a href="README.ru.md">Русский</a>
</p>

**Glint Inertia** turns 3D structures into prints and looping animations. Start with a protein or a small molecule, colour it by chain or element, then set the angle and pace of the turn.

Watch the outlines in the close-ups. When the molecule comes to a stop, the ink and fine lines keep moving for a fraction of a second. That slight delay gives Glint its inertia.

https://github.com/user-attachments/assets/6e6e16ef-a401-4500-ac7c-bd51f69643b5

<p align="center">
  <strong>Form. Colour. Depth. Motion.</strong> &nbsp;·&nbsp; 15 s<br>
  GFP &nbsp;·&nbsp; Haemoglobin &nbsp;·&nbsp; Nucleosome &nbsp;·&nbsp; GroEL<br>
  <a href="docs/media/Glint-Inertia.mp4?raw=true">Download 1080p · 48 fps</a> &emsp;
  <a href="docs/media/Glint-Inertia-Web.mp4?raw=true">720p · 24 fps</a>
</p>

## Four styles, two scales

Each style pairs a protein with a small molecule. **Glint** traces the contours of individual atoms. **Riso** layers two inks, **Raster** builds shadows from halftone dots, and **Ribbon** shapes the protein backbone into stepped ribbons.

<p align="center">
  <a href="docs/guide.md#selected-prints"><picture>
    <source media="(max-width: 700px)" srcset="docs/prints/proteins-mobile.jpg">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/prints/proteins.jpg">
    <img width="100%" src="docs/prints/proteins.webp" alt="Glint · GFP (1EMA), Riso · calmodulin (1CLL), Raster · IgG2a (1IGT), Ribbon · myoglobin (1A6M).">
  </picture></a><br>
  <a href="downloads/Glint-Balance.html?raw=true"><picture>
    <source media="(max-width: 700px)" srcset="docs/prints/molecules-mobile.jpg">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/prints/molecules.jpg">
    <img width="100%" src="docs/prints/molecules.webp" alt="Glint · caffeine, Riso · space-filling DMSO, Raster · aspirin, Ribbon · adamantane. Download the eight-view comparison.">
  </picture></a>
</p>

See [caffeine in eight synchronized views](downloads/Glint-Balance.html?raw=true). Compare ball-and-stick and space-filling models across all four styles. Switch between **Style**, **Balance** and **CPK** to see how each palette distinguishes the elements.

## Quick start

1. Download the [offline studio](downloads/Glint-Inertia.html?raw=true) and open the HTML in a **WebGL 2** browser. For a PyMOL selection, [install the plugin](docs/guide.md#quick-start).
2. Load a PDB, MOL or SDF file, or choose from [28 proteins](examples/orbit/README.md) and [16 small molecules](examples/molecules/README.md).
3. Drag to rotate. Choose **Turn & stop** and press <kbd>Space</kbd> to see the inertia effect. Export a transparent **PNG** or a looping **GIF**.

[Studio controls](docs/guide.md#inside-the-studio) · [Gallery settings](docs/guide.md#selected-prints) · [Build and test](docs/guide.md#build-and-test)
