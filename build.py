"""Reproducible, dependency-free distribution files for Glint Inertia."""
import argparse
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from glint_inertia import __version__, gallery_file, studio

ROOT = Path(__file__).resolve().parent
EXTENSIONS = {'.py', '.html', '.css', '.js', '.frag', '.vert', '.json'}


def demo():
    """Match the starting orientation of the original 1EMA print."""
    return studio(dict(name='1EMA · GFP', pdb=(ROOT/'examples'/'1ema.pdb').read_text('ascii'),
                       view=[.399236, .325256, -.857216, -.781812, -.367627, -.503607,
                             -.478937, .871240, .107519]), pdb_lookup=True)


def comparison():
    """The same studio, starting in side-by-side gallery mode."""
    return studio(pdb_lookup=True)


def build(out=None):
    """Pack only the plugin files. Fix ZIP metadata for portable builds."""
    out = ROOT/'dist' if out is None else Path(out)
    out.mkdir(exist_ok=True, parents=True)
    (out/'Glint-Inertia.html').write_bytes(demo().encode('utf-8'))
    small = studio(molecules_only=True, pdb_lookup=True)
    (out/'Glint-Molecules.html').write_bytes(small.encode('utf-8'))
    balance = small.replace('<body>', '<body data-start="balance">', 1)
    (out/'Glint-Balance.html').write_bytes(balance.encode('utf-8'))
    (out/'Glint-360.html').write_bytes(comparison().encode('utf-8'))
    with ZipFile(out/'glint-inertia.zip', 'w') as archive:
        files = {path.name: path for path in (ROOT/'glint_inertia').iterdir()
                 if path.is_file() and path.suffix in EXTENSIONS}
        files['gallery.json'] = gallery_file()
        for name in ('LICENSE', 'LICENSES/CC-BY-4.0.txt', 'NOTICE.md', 'CITATION.cff'):
            files[name] = ROOT / name
        for name, path in sorted(files.items()):
            entry = ZipInfo('glint_inertia/' + name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED,
                             compresslevel=9)
    print(out/'Glint-Inertia.html')
    print(out/'glint-inertia.zip')
    print(out/'Glint-360.html')
    print(out/'Glint-Molecules.html')
    print(out/'Glint-Balance.html')


def release(out):
    """Verify the published downloads, then stage the exact bytes for GitHub."""
    out = Path(out)
    if out.exists() and any(out.iterdir()):
        raise FileExistsError(f'Use an empty release directory: {out}')
    files = {}
    with TemporaryDirectory() as work:
        build(work)
        for path in sorted(Path(work).iterdir()):
            checked_in = ROOT / 'downloads' / path.name
            data = checked_in.read_bytes()
            if path.suffix == '.zip':
                # Deflate output can vary with the installed zlib version.
                with ZipFile(path) as a, ZipFile(checked_in) as b:
                    same = a.namelist() == b.namelist() and all(
                        a.read(name) == b.read(name) for name in a.namelist())
            else:
                same = path.read_bytes() == data
            if not same:
                raise ValueError(f'Stale download: {path.name}. Run build.py --publish-files.')
            files[path.name] = data
    out.mkdir(exist_ok=True, parents=True)
    lines = []
    for name, data in files.items():
        (out / name).write_bytes(data)
        lines.append(f'{sha256(data).hexdigest()}  {name}\n')
    (out / 'SHA256SUMS').write_bytes(''.join(lines).encode('ascii'))
    print(f'Glint Inertia v{__version__} release files: {out}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--publish-files', action='store_true',
                      help='Refresh downloads/ locally instead of dist/')
    mode.add_argument('--release', action='store_true',
                      help='Check downloads and prepare versioned release assets locally')
    args = parser.parse_args()
    if args.release:
        release(ROOT / 'dist' / f'v{__version__}')
    else:
        build(ROOT/'downloads' if args.publish_files else ROOT/'dist')
