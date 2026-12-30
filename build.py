"""Reproducible, dependency-free distribution files for Glint Inertia."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from glint_inertia import assemble, studio

ROOT = Path(__file__).resolve().parent
EXTENSIONS = {'.py', '.html', '.css', '.js', '.frag', '.vert', '.json'}


def demo():
    """Match the starting orientation of the original 1EMA print."""
    return studio(dict(name='1EMA · GFP', pdb=(ROOT/'examples'/'1ema.pdb').read_text('ascii'),
                       view=[.399236, .325256, -.857216, -.781812, -.367627, -.503607,
                             -.478937, .871240, .107519]))


def comparison():
    """Build the offline comparison from the same GLSL, motion and lighting as the plugin."""
    folder = ROOT / 'examples' / 'orbit'
    view = (folder / 'view.html').read_text(encoding='utf-8')
    js = (folder / 'comparison.js').read_text(encoding='utf-8')
    collection = json.loads((folder / 'structures.json').read_text(encoding='utf-8'))
    return assemble(view.replace('<!--comparison.js-->', js), {'collection': collection})


def build(out=None):
    """Pack only the plugin files. Fix ZIP metadata for portable builds."""
    out = ROOT/'dist' if out is None else Path(out)
    out.mkdir(exist_ok=True, parents=True)
    (out/'Glint-Inertia.html').write_bytes(demo().encode('utf-8'))
    (out/'Glint-360.html').write_bytes(comparison().encode('utf-8'))
    with ZipFile(out/'glint-inertia.zip', 'w') as archive:
        for path in sorted((ROOT/'glint_inertia').iterdir()):
            if path.is_file() and path.suffix in EXTENSIONS:
                entry = ZipInfo(path.relative_to(ROOT).as_posix())
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED,
                                 compresslevel=9)
    print(out/'Glint-Inertia.html')
    print(out/'glint-inertia.zip')
    print(out/'Glint-360.html')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--publish-files', action='store_true',
                        help='Refresh downloads/ locally instead of dist/')
    args = parser.parse_args()
    build(ROOT/'downloads' if args.publish_files else ROOT/'dist')
