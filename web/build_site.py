"""Build the project site and browser studio with the Python standard library."""

import base64
import json
from pathlib import Path
import shutil
import sys

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
sys.path.insert(0, str(ROOT))
from build import build
from glint_inertia import assemble, gallery_file


def browser_studio(page):
    # Navigation and deep links belong to the hosted editor only. Keep the
    # offline and PyMOL exports self-contained, including their network policy.
    mount = (WEB / 'launch.js').read_text('utf-8')
    fallback = (WEB / 'unavailable.html').read_text('utf-8')
    data = base64.b64encode((WEB / 'assets/1EMA.webp').read_bytes()).decode('ascii')
    fallback = fallback.replace('<!--poster-->', data)
    marker = '</body></html>'
    if page.count(marker) != 1:
        raise ValueError('Missing studio mount point')
    return page.replace(marker, fallback + '<script>\n' + mount + '\n</script>' + marker)


def turntable():
    gfp = next(entry for entry in json.loads(gallery_file().read_text('utf-8'))
               if entry['id'] == '1EMA')
    return assemble((WEB / 'turntable.js').read_text('utf-8'), gfp)


def hemoglobin(out):
    """Render the lesson with a fixed, local copy of the three protein models."""
    src = WEB / 'hemoglobin'
    target = out / 'hemoglobin'
    target.mkdir(exist_ok=True)
    for pattern in ['index.html', 'plate.css', '*.webp', '*.jpg']:
        for path in src.glob(pattern):
            shutil.copyfile(path, target / path.name)
    page = (src / 'plate.js').read_text('utf-8')
    page = page.replace('<!--geometry-->', (src / 'geometry.js').read_text('utf-8'))
    data = json.loads((src / 'models.json').read_text('utf-8'))
    (target / 'plate.js').write_bytes(assemble(page, data).encode('utf-8'))


def build_site(out):
    out = Path(out)
    (out / 'studio').mkdir(parents=True, exist_ok=True)
    (out / '.nojekyll').write_bytes(b'')
    build(out / 'downloads')
    hemoglobin(out)
    editor = (out / 'downloads/Glint-Inertia.html').read_text('utf-8')
    (out / 'studio/index.html').write_bytes(browser_studio(editor).encode('utf-8'))
    (out / 'turntable.js').write_bytes(turntable().encode('utf-8'))
    for filename in ['index.html', 'site.css', 'site.js', 'mark.svg']:
        shutil.copyfile(WEB / filename, out / filename)
    shutil.copytree(WEB / 'assets', out / 'assets', dirs_exist_ok=True)
    shutil.copyfile(ROOT / 'docs/social.png', out / 'assets/social.png')
    for filename in ['Glint-Inertia.svg', 'Glint-Inertia-Web.mp4', 'Five-renderers.jpg']:
        shutil.copyfile(ROOT / 'docs/media' / filename, out / 'assets' / filename)


if __name__ == '__main__':
    build_site(ROOT / 'dist/pages')
