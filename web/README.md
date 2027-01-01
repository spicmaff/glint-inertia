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
- `studio/?scene=1CLL` opens calmodulin in Riso. Other scene keys are `1EMA`, `1IGT`, `1A6M`, `caffeine`, `dmso`, `aspirin`, `adamantane` and `compare`. The last one opens the eight caffeine views.
- Scene links take one source (`pdb`, `gallery`, `molecule` or `demo`). For example, `studio/?pdb=1OUT&assembly=1&chain=A&chain=A-2&render=glint&color=chains` shows two copies from assembly 1. Repeat `chain` for each additional copy. The `#v1=` fragment holds the camera, motion, layout and custom settings as base64url-encoded UTF-8 JSON. Links over 8192 characters and local sources use the JSON file instead.
- The MP4 loads on demand. The offline HTML files and ZIP in `downloads/` come from the normal release build.

## Browser checks

With the Playwright Python package and a WebGL 2 browser installed, run the following command after building.

```sh
python3 web/check_site.py /path/to/chromium
```

The check starts a local HTTP server. It covers language switching, touch-sized layouts, gallery links, animation, downloads, the fallback image, PDB ID requests with a synthetic response, assembly and chain selection, cancellation, local mmCIF imports with and without gzip, scene links and offline JSON restoration. Add `--images` to regenerate the eight WebP illustrations in `web/assets` using the hosted editor. Build again to include updated illustrations.

## Publishing

Publish the contents of `dist/pages/` at the root of the `gh-pages` branch, including `.nojekyll`. The project site and the studio use relative links. Rebuild and republish after changes to the site, renderer, galleries or downloadable files.
