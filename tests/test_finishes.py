"""Portable distribution, scene isolation and PyMOL command registration."""
import importlib.util
import json
from pathlib import Path
import re
import sys
import tempfile
from types import ModuleType, SimpleNamespace
import unittest
from unittest.mock import patch
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import build, comparison
from glint_inertia import studio as private_studio


def payload(html, key='data'):
    return json.loads(re.search(r'<script id="' + key + r'" type="application/json">(.*?)</script>', html, re.S)[1])


class FinishTests(unittest.TestCase):
    def test_comparison(self):
        html = comparison()
        self.assertEqual(html.encode(), (ROOT / 'downloads' / 'Glint-360.html').read_bytes())
        self.assertNotIn('<!--', html)
        self.assertIn("connect-src https://files.rcsb.org/download/;", html)
        self.assertIn('id="pdbDialog"', html)
        self.assertIsNone(payload(html))
        entries = payload(html, 'library')
        studio = (ROOT / 'downloads' / 'Glint-Inertia.html').read_text('utf-8')
        self.assertEqual(entries, payload(studio, 'library'))
        self.assertEqual(html.split('<script>')[-1], studio.split('<script>')[-1])
        self.assertEqual(len(entries), 28)
        self.assertEqual(len({entry['id'] for entry in entries}), 28)
        for entry in entries:
            self.assertEqual(len(entry['view']), 9)
            for row in entry['rows']:
                self.assertIn(row[0], (0, 1, 2))
                self.assertGreater(len(row), 1)
                self.assertEqual(len(row) % 4, 1)

    def test_molecules(self):
        tiny = (ROOT / 'downloads' / 'Glint-Molecules.html').read_text('utf-8')
        full = comparison()
        collection = payload(tiny, 'molecules')
        self.assertEqual(len(collection), 16)
        self.assertEqual(payload(full, 'molecules'), collection)
        self.assertEqual(payload(tiny, 'library'), [])
        self.assertIsNone(payload(tiny))
        balance = (ROOT / 'downloads' / 'Glint-Balance.html').read_text('utf-8')
        self.assertIn('<body data-start="balance">', balance)
        self.assertEqual(balance.replace('<body data-start="balance">', '<body>'), tiny)
        self.assertIn('id="goCompare"', tiny)
        self.assertIn('id="compare"', tiny)
        self.assertNotIn('<!--', tiny)
        self.assertEqual(tiny.split('<script>')[-1], full.split('<script>')[-1])
        with ZipFile(ROOT / 'downloads' / 'glint-inertia.zip') as archive:
            self.assertEqual(json.loads(archive.read('glint_inertia/molecules.json')), collection)

    def test_presets(self):
        presets = (ROOT / 'glint_inertia' / 'presets.json').read_text('utf-8')
        entries = json.loads(presets)
        self.assertEqual([x['id'] for x in entries], [f'{i:02}' for i in range(1, 37)])
        ribbon = (ROOT / 'glint_inertia' / 'ribbon-presets.json').read_text('utf-8')
        self.assertEqual([x['title'] for x in json.loads(ribbon)],
                         ['Кобальт', 'Гранат', 'Лишайник', 'Перламутр', 'Прилив', 'Закат'])
        for name in ('Glint-Inertia.html', 'Glint-360.html'):
            page = (ROOT / 'downloads' / name).read_text('utf-8')
            self.assertEqual(page.count('id="stylePreset"'), 1)
            self.assertEqual(page.count(presets), 1)
            self.assertEqual(page.count('id="ribbonStyle"'), 1)
            self.assertEqual(page.count(ribbon), 1)
        with ZipFile(ROOT / 'downloads' / 'glint-inertia.zip') as archive:
            self.assertEqual(archive.read('glint_inertia/presets.json').decode('utf-8'), presets)
            self.assertEqual(archive.read('glint_inertia/ribbon-presets.json').decode('utf-8'), ribbon)
            self.assertIn('glint_inertia/presets.js', archive.namelist())

    def test_installed_plugin(self):
        registered = {}
        menu = {}
        fake = ModuleType('pymol')
        atom = SimpleNamespace(model='test', index=5, name='CA', symbol='C', coord=(1, 2, 3),
                               chain='A', resi='1', resn='GLY', alt='', hetatm=0, segi='')
        fake.cmd = SimpleNamespace(
            extend=lambda n, fn: registered.update({n: fn}),
            get_state=lambda: 1,
            get_model=lambda selection, state: SimpleNamespace(atom=[atom]),
            get_view=lambda: [1, 0, 0, 0, 1, 0, 0, 0, 1],
            get_color_tuple=lambda idx: (1, .25, .5),
            iterate=lambda selection, expr, space: space['out'].update({('test', 5): 1}),
        )
        fake.plugins = SimpleNamespace(addmenuitemqt=lambda n, fn: menu.update({n: fn}))
        with tempfile.TemporaryDirectory() as folder, patch.dict(sys.modules, pymol=fake):
            build(folder)
            d = Path(folder)
            with ZipFile(d / 'glint-inertia.zip') as archive:
                self.assertIn('glint_inertia/light.json', archive.namelist())
                self.assertIn('glint_inertia/gallery.json', archive.namelist())
                archive.extractall(d)
            spec = importlib.util.spec_from_file_location('plugin', d / 'glint_inertia' / '__init__.py')
            plugin = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(plugin)
            plugin.__init_plugin__()
            self.assertIn('Glint Inertia', menu)
            target = d / 'snapshot.html'
            registered['glint']('enabled', -1, str(target), 0)
            html = target.read_text('utf-8')
            self.assertNotIn('<!--', html)
            self.assertEqual(len(payload(html, 'library')), 28)
            self.assertNotIn('collection', payload(html))
            small = d / 'small.html'
            registered['glint']('enabled', -1, str(small), 0, 0)
            compact = small.read_text('utf-8')
            self.assertEqual(payload(compact, 'library'), [])
            self.assertEqual(payload(compact, 'molecules'), [])
            for rendered in (html, compact):
                self.assertIn("connect-src 'none'", rendered)
                self.assertNotIn('fetch(', rendered)
                self.assertNotIn('id="pdbDialog"', rendered)
                self.assertIn('function parseMMCIF(', rendered)
                self.assertIn((ROOT / 'glint_inertia' / 'presets.json').read_text('utf-8'), rendered)
                self.assertIn((ROOT / 'glint_inertia' / 'ribbon-presets.json').read_text('utf-8'), rendered)
            self.assertEqual(payload(compact), payload(html))
            examples = d / 'examples.html'
            registered['glint']('', -1, str(examples), 0)
            self.assertEqual(examples.read_text('utf-8'), private_studio())
            self.assertEqual(payload(html)['atoms'][0][11], [255, 64, 128])
            self.assertIn((ROOT / 'glint_inertia' / 'light.json').read_text('utf-8'), html)
            with self.assertRaises(FileExistsError):
                registered['glint']('enabled', -1, str(target), 0)
