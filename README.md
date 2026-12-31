<p align="center">
  <picture>
    <source media="(max-width: 580px)" srcset="docs/ui/masthead-en-mobile.jpg">
    <img src="docs/ui/masthead-en.jpg" width="100%" alt="Glint Inertia · Molecular print studio for PyMOL and WebGL 2">
  </picture>
</p>

<p align="center">
  <a href="downloads/Glint-Inertia.html?raw=true"><img src="docs/ui/studio-en.svg" width="140" alt="Download the studio (HTML)"></a>&nbsp;<a href="downloads/glint-inertia.zip?raw=true"><img src="docs/ui/pymol.svg" width="133" alt="Download the PyMOL plugin (ZIP)"></a>
  <a href="docs/guide.md"><img src="docs/ui/guide-en.svg" width="110" alt="Studio guide"></a>&nbsp;<a href="README.ru.md" title="Переключить на русский"><img src="docs/ui/language-en.svg" width="170" alt="Русский"></a>
</p>

**Glint Inertia** turns proteins and small molecules into prints and looping animations. Open a structure in your browser or send a selection from PyMOL. Choose the inks, frame the molecule and set it in motion.

Watch the outlines in the close-ups. When the molecule stops turning, the ink and fine lines drift for another fraction of a second. That slight delay gives Glint its inertia.

https://github.com/user-attachments/assets/6e6e16ef-a401-4500-ac7c-bd51f69643b5

<p align="center">
  <strong>Form. Colour. Depth. Motion.</strong> &nbsp;·&nbsp; 15 s<br>
  GFP &nbsp;·&nbsp; Haemoglobin &nbsp;·&nbsp; Nucleosome &nbsp;·&nbsp; GroEL<br>
  <a href="docs/media/Glint-Inertia.mp4?raw=true">Download 1080p · 48 fps</a> &emsp;
  <a href="docs/media/Glint-Inertia-Web.mp4?raw=true">720p · 24 fps</a>
</p>

## Four styles, two scales

A protein and a small molecule share each style. **Glint** traces individual atoms, **Riso** layers two inks, and **Raster** builds shadows from halftone dots. In **Ribbon**, follow the folds of myoglobin around its orange heme.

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

[**Caffeine in eight views**](downloads/Glint-Balance.html?raw=true) · The ball-and-stick and space-filling models rotate together across all four styles. Switch between **Style**, **Balance** and **CPK** to see how each palette distinguishes the elements.

## Quick start

1. Download the [offline studio](downloads/Glint-Inertia.html?raw=true) and open the HTML in a **WebGL 2** browser. Switch languages with **EN / RU** in the header. For a PyMOL selection, [install the plugin](docs/guide.md#quick-start).
2. Load a PDB, MOL or SDF file, or choose from [28 proteins](examples/orbit/README.md) and [16 small molecules](examples/molecules/README.md).
3. Drag to rotate. Choose **Turn & stop** and press <kbd>Space</kbd> to see the inertia effect. Export a transparent **PNG** or a looping **GIF**.

[Studio controls](docs/guide.md#inside-the-studio) · [Gallery settings](docs/guide.md#selected-prints) · [Build and test](docs/guide.md#build-and-test)
