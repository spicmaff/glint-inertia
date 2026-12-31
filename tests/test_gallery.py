"""Ensure download assets and README gallery links survive a source update."""
from pathlib import Path
from zipfile import ZipFile
from tempfile import TemporaryDirectory
import json
import re
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import build


class GalleryTests(unittest.TestCase):
    def test_selected_prints(self):
        for suffix in ('.md', '.ru.md'):
            home = (ROOT / ('README' + suffix)).read_text('utf-8')
            self.assertIn('docs/guide' + suffix, home)
            for name in ('proteins', 'molecules'):
                for ending in ('.webp', '.jpg', '-mobile.jpg'):
                    path = 'docs/prints/' + name + ending
                    self.assertIn(path, home)
                    image = (ROOT / path).read_bytes()
                    if ending == '.webp':
                        self.assertEqual(image[8:12], b'WEBP')
                        self.assertIn(b'ANIM', image)
                        self.assertIn(b'ANMF', image)
                    else:
                        self.assertTrue(image.startswith(b'\xff\xd8'))

    def test_examples(self):
        for name in ('docs/guide.md', 'docs/guide.ru.md'):
            readme = (ROOT/name).read_text('utf-8')
            paths = set(re.findall(r'gallery/([a-z]+)\.gif', readme))
            self.assertEqual(paths, {'gfp', 'hemoglobin', 'groel', 'nucleosome'})
            for slug in paths:
                gif = (ROOT/'docs/gallery'/f'{slug}.gif').read_bytes()
                self.assertEqual(gif[:6], b'GIF89a')
                self.assertIn(b'NETSCAPE2.0', gif)
                preset = ROOT/'examples'/f'{slug}.json'
                self.assertIn('../examples/' + preset.name, readme)
                self.assertEqual(json.loads(preset.read_text('utf-8'))['glint'], 1)

    def test_downloads(self):
        with TemporaryDirectory() as d:
            build(d)
            for name in ('Glint-Inertia.html', 'Glint-Molecules.html', 'Glint-360.html', 'Glint-Balance.html'):
                self.assertEqual((Path(d)/name).read_bytes(), (ROOT/'downloads'/name).read_bytes())
            with ZipFile(Path(d)/'glint-inertia.zip') as a, ZipFile(ROOT/'downloads/glint-inertia.zip') as b:
                self.assertEqual(a.namelist(), b.namelist())
                self.assertIsNone(b.testzip())
                for name in a.namelist():
                    self.assertEqual(a.read(name), b.read(name))
                    source = 'examples/orbit/structures.json' if name == 'glint_inertia/gallery.json' else name
                    self.assertEqual(a.read(name), (ROOT/source).read_bytes())
