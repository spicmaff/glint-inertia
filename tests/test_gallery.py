"""Check the downloads, language links and media in the project guides."""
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
    def test_language_switches(self):
        pages = ('README', 'docs/guide', 'examples/orbit/README', 'examples/molecules/README')
        languages = {'en': '.md', 'ru': '.ru.md'}
        for stem in pages:
            for language, suffix in languages.items():
                page = ROOT / (stem + suffix)
                with self.subTest(page=page):
                    source = page.read_text('utf-8')
                    links = re.findall(r'<a href="([^"]+)"[^>]*>\s*<img src="([^"]+/language-[^"]+)"', source)
                    self.assertEqual(len(links), 1)
                    url, icon = links[0]
                    other = 'ru' if language == 'en' else 'en'
                    self.assertEqual(page.parent / url, ROOT / (stem + languages[other]))
                    self.assertEqual(Path(icon).name, f'language-{language}.svg')
                    for asset in re.findall(r'(?:src|srcset)="([^"]+)"', source):
                        self.assertTrue((page.parent / asset).is_file(), asset)

    def test_film(self):
        for suffix in ('.md', '.ru.md'):
            home = (ROOT / ('README' + suffix)).read_text('utf-8')
            guide = (ROOT / 'docs' / ('guide' + suffix)).read_text('utf-8')
            lang = 'ru' if suffix == '.ru.md' else 'en'
            player = f'https://spicmaff.github.io/glint-inertia/?demo=1&amp;lang={lang}'
            for page, folder in [(home.split('docs/prints/')[0], 'docs/media/'), (guide, 'media/')]:
                self.assertIn(f'<a href="{player}"><picture>', page)
                self.assertIn(f'src="{folder}Five-renderers.webp"', page)
                self.assertIn(f'srcset="{folder}Five-renderers.jpg"', page)
                self.assertIn('20 с</strong>' if lang == 'ru' else '20 s</strong>', page)
                self.assertEqual(page.count('60 кадров/с' if lang == 'ru' else '60 fps'), 2)
                for video in ('Glint-Inertia.mp4', 'Glint-Inertia-Web.mp4'):
                    self.assertIn(f'href="{folder}{video}?raw=true"', page)
                    self.assertTrue((ROOT / 'docs/media' / video).is_file())
            preview = (ROOT / 'docs/media/Five-renderers.webp').read_bytes()
            self.assertIn(b'ANIM', preview)
            self.assertIn(b'ANMF', preview)
            # WebP animation frame durations are 24-bit millisecond counts.
            pos = 12
            duration = 0
            while pos + 8 <= len(preview):
                size = int.from_bytes(preview[pos+4:pos+8], 'little')
                if preview[pos:pos+4] == b'ANMF':
                    duration += int.from_bytes(preview[pos+20:pos+23], 'little')
                pos += 8 + size + size % 2
            self.assertEqual(duration, 20_000)

    def test_selected_prints(self):
        for suffix in ('.md', '.ru.md'):
            home = (ROOT / ('README' + suffix)).read_text('utf-8')
            self.assertIn('docs/guide' + suffix, home)
            for key in ('1CRN', 'vanillin'):
                self.assertIn('/studio/?scene=' + key + '&', home)
            folder = 'docs/prints/ru/' if suffix == '.ru.md' else 'docs/prints/'
            for name in ('proteins', 'molecules'):
                for ending in ('.webp', '.jpg', '-mobile.jpg'):
                    path = folder + name + ending
                    self.assertIn(path, home)
                    image = (ROOT / path).read_bytes()
                    if ending == '.webp':
                        self.assertEqual(image[8:12], b'WEBP')
                        # Five 284-pixel cards in the animated WebP canvas.
                        self.assertEqual(image[12:16], b'VP8X')
                        self.assertEqual(int.from_bytes(image[24:27], 'little') + 1, 5 * 284)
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
                    source = {
                        'glint_inertia/gallery.json': 'examples/orbit/structures.json',
                        'glint_inertia/LICENSE': 'LICENSE',
                        'glint_inertia/LICENSES/CC-BY-4.0.txt': 'LICENSES/CC-BY-4.0.txt',
                        'glint_inertia/NOTICE.md': 'NOTICE.md',
                        'glint_inertia/CITATION.cff': 'CITATION.cff',
                    }.get(name, name)
                    self.assertEqual(a.read(name), (ROOT/source).read_bytes())
