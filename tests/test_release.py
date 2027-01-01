"""Check the staged version, release manifest and stale-download guard."""
from hashlib import sha256
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import release
from glint_inertia import __version__, studio


class ReleaseTests(unittest.TestCase):
    def test_release(self):
        names = ['Glint-360.html', 'Glint-Balance.html', 'Glint-Inertia.html',
                 'Glint-Molecules.html', 'glint-inertia.zip']
        version = f'Glint Inertia {__version__}'
        notes = (ROOT / 'docs/releases' / f'v{__version__}.md').read_text('utf-8')
        self.assertIn(version, notes)
        metadata = (ROOT / 'CITATION.cff').read_text('utf-8').splitlines()
        self.assertIn(f'version: "{__version__}"', metadata)
        meta = f'<meta name="generator" content="{version}">'
        self.assertIn('license: MIT', metadata)
        self.assertIn('    orcid: "https://orcid.org/0009-0000-3077-3344"', metadata)
        mit = (ROOT / 'LICENSE').read_text('utf-8')
        for page in [studio(gallery=False), studio()]:
            self.assertIn(meta, page)
            self.assertIn(' '.join(mit.split()), ' '.join(page.split()))
        with tempfile.TemporaryDirectory() as work:
            folder = Path(work) / 'release'
            release(folder)
            self.assertEqual({p.name for p in folder.iterdir()}, set(names) | {'SHA256SUMS'})
            manifest = []
            for name in names:
                self.assertIn(name, notes)
                data = (folder / name).read_bytes()
                self.assertEqual(data, (ROOT / 'downloads' / name).read_bytes())
                manifest.append(f'{sha256(data).hexdigest()}  {name}\n')
                if name.endswith('.html'):
                    page = data.decode('utf-8')
                    self.assertIn(meta, page)
                    self.assertIn(' '.join(mit.split()), ' '.join(page.split()))
                    self.assertIn('https://creativecommons.org/licenses/by/4.0/', page)
                    self.assertIn('https://orcid.org/0009-0000-3077-3344', page)
            self.assertEqual((folder / 'SHA256SUMS').read_bytes(), ''.join(manifest).encode('ascii'))
            with ZipFile(folder / 'glint-inertia.zip') as archive:
                for name in ('LICENSE', 'LICENSES/CC-BY-4.0.txt', 'NOTICE.md', 'CITATION.cff'):
                    self.assertEqual(archive.read('glint_inertia/' + name), (ROOT / name).read_bytes())
                header = archive.read('glint_inertia/__init__.py').decode().splitlines()[0]
                self.assertEqual(header, '# Version: ' + __version__)

    def test_stale_download(self):
        with tempfile.TemporaryDirectory() as work:
            target = Path(work) / 'release'
            with patch('build.demo', return_value='outdated'):
                with self.assertRaisesRegex(ValueError, 'Glint-Inertia.html'):
                    release(target)
            self.assertFalse(target.exists())
