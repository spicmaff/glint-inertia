# Glint Inertia on GitHub Pages

Run these commands from the repository root with Python 3.9 or later.

```sh
python3 web/build_site.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the project page](http://127.0.0.1:8000/pages/) or [the studio](http://127.0.0.1:8000/pages/studio/). Serving the site under a directory keeps the relative links under test.

## How the site uses the renderer

- `turntable.js` is a build template. It uses the studio’s renderer, shaders, inertia code and the 1EMA gallery record. The illustration stays static if WebGL 2 is unavailable. The page respects reduced motion and suspends the animation off screen.
- `studio/` contains the complete editor. `launch.js` adds a home link and handles the predefined scenes on the project page. The hosted studio and the four public HTML builds allow connections only to `https://files.rcsb.org/download/`. An explicit PDB ID or a valid `?pdb=` launch link requests one entry. Opening a scene JSON never makes a request. The editor parses the response and local files on the device. Assembly operators and chain selection use this same data locally. On a gallery print the picker first asks the user to load the full entry by ID. Private PyMOL snapshots omit the lookup code and keep `connect-src 'none'`.
- `?lang=ru` and `?lang=en` set the language. Without a parameter the site and editor use the same local preference.
- `studio/?scene=1CLL` opens calmodulin in Riso. The two Tempera prints use `studio/?scene=1CRN` for crambin and `studio/?scene=vanillin` for ball-and-stick vanillin in Pigment II (Balance, H on O, N, S). Other scene keys are `1EMA`, `1IGT`, `1A6M`, `caffeine`, `dmso`, `aspirin`, `adamantane` and `compare`. The last one opens ten caffeine views.
- The homepage button plays the 20-second film at 60 fps. Open [adenylate kinase in Raster](https://spicmaff.github.io/glint-inertia/studio/?gallery=4AKE&render=raster&lang=en) to rotate the protein from the third scene. The README and guide link to its player with `?demo=1`. The previous film remains available at `?demo=original`. Both links open a paused player.
- Scene links take one source (`pdb`, `gallery`, `molecule` or `demo`). For example, `studio/?pdb=1OUT&assembly=1&chain=A&chain=A-2&render=glint&color=chains` shows two copies from assembly 1. Repeat `chain` for each additional copy. The `#v1=` fragment holds the camera, motion, layout and custom settings as base64url-encoded UTF-8 JSON. Links over 8192 characters and local sources use the JSON file instead.
- The MP4 loads on demand. The offline HTML files and ZIP in `downloads/` come from the normal release build.

## Hemoglobin in three crystals

Open [the atlas in English](http://127.0.0.1:8000/pages/hemoglobin/?lang=en) or [assembly 1 in Russian](http://127.0.0.1:8000/pages/hemoglobin/?lang=ru&view=assembly). The examples follow the [PDB-101 guide to biological assemblies](https://pdb101.rcsb.org/learn/guide-to-understanding-pdb-data/biological-assemblies).

| PDB entry | Asymmetric unit | Biological assembly 1 |
| --- | --- | --- |
| [1OUT](https://www.rcsb.org/structure/1OUT) · rainbow trout | A, B | A, B plus their twofold symmetry mates |
| [2HHB](https://www.rcsb.org/structure/2HHB) · human | A–D | A–D |
| [1HV4](https://www.rcsb.org/structure/1HV4) · bar-headed goose | A–H | A–D. The second tetramer comprises E–H. |

The page draws only protein atoms. Teal marks α chains and orange marks β chains. Each model has its own scale and starting frame, based on the chain centroids. Dragging, the slider and playback apply the same change in angle to all three frames. The trout diagram projects the Cα traces along the twofold axis from the entry’s assembly operator. Its rotation shows how to place a copy of the dimer. Intermediate positions have no experimental interpretation.

The page bundles the coordinates, renderer and shaders locally. Without WebGL 2 the same switch compares Glint stills. With reduced motion enabled, rotation starts paused. **Open in Studio** sends the entry ID, selected assembly, camera and colours to the hosted editor, which requests the full mmCIF from RCSB.

### Refresh the coordinates

Only a data refresh requires Node.js and the RCSB files. From the repository root, run the following commands with Node.js 18 or later.

```sh
mkdir -p dist/hemoglobin-cif
for id in 1OUT 2HHB 1HV4 1OUT-assembly1 2HHB-assembly1 1HV4-assembly1 1HV4-assembly2; do
  curl -fsSL "https://files.rcsb.org/download/$id.cif" -o "dist/hemoglobin-cif/$id.cif" || exit 1
done
node web/hemoglobin/prepare.cjs dist/hemoglobin-cif
node tests/hemoglobin.cjs
python3 web/build_site.py
```

The preparation script uses the Studio parser, assembly operators and default protein filter. It checks each generated assembly against the separate RCSB file to within 0.00051 Å per coordinate. It also checks both views atom by atom against Studio before writing `models.json`. Each residue stores its element string, the index of its Cα and the coordinates in thousandths of an ångström. The 1OUT symmetry mates are computed at runtime.

## Browser checks

With the Playwright Python package and a WebGL 2 browser installed, run the following command after building.

```sh
python3 web/check_site.py /path/to/chromium
```

The check starts a local HTTP server. It covers language switching, touch-sized layouts, gallery links, animation, downloads, the fallback image, PDB ID requests with a synthetic response, assembly and chain selection, cancellation, local mmCIF imports with and without gzip, scene links and offline JSON restoration. The atlas checks cover linked rotation, the two assembly views, highlights, scene URLs, the symmetry diagram and both languages from 320 to 1920 pixels. Add `--images` to regenerate the ten gallery prints in `web/assets` and the five Glint stills and social card in `web/hemoglobin`. Build again to include updated illustrations.

## Publishing

Publish the contents of `dist/pages/` at the root of the `gh-pages` branch, including `.nojekyll`. The project site and the studio use relative links. Rebuild and republish after changes to the site, renderer, galleries or downloadable files.
