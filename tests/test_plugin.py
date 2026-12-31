"""Standard library checks plus an optional PyMOL integration check."""
import json
from pathlib import Path
import re
import sys
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from glint_inertia import studio, snapshot
from build import demo, build


class BuildTests(unittest.TestCase):
    def test_isolation(self):
        scene = {'name': '</script><img src=x>', 'atoms': [], 'view': []}
        html = studio(scene)
        payload = re.search('application/json">(.*?)</script>', html)[1]
        self.assertNotIn('<', payload)
        self.assertEqual(json.loads(payload), scene)
        self.assertNotIn('src="http', html)
        self.assertNotIn('1EMA · GFP', html)

    def test_demo(self):
        html = demo()
        self.assertNotIn('<!--', html)
        self.assertIn('ATOM      1', html)
        self.assertIn('#version 300 es', html)

    def test_zip(self):
        build()
        with ZipFile(ROOT/'dist/glint-inertia.zip') as archive:
            self.assertIsNone(archive.testzip())
            self.assertIn('glint_inertia/__init__.py', archive.namelist())
            self.assertFalse(any('__pycache__' in name for name in archive.namelist()))

    def test_bond_orders(self):
        try:
            from pymol import cmd
        except ImportError:
            self.skipTest('Optional PyMOL package unavailable')
        mol = """Acetonitrile
  Glint

  3  2  0  0  0  0  0  0  0  0999 V2000
   -1.4690    0.0000    0.0000 C   0  0
    0.0000    0.0000    0.0000 C   0  0
    1.1570    0.0000    0.0000 N   0  0
  1  2  1  0
  2  3  3  0
M  END
"""
        cmd.read_molstr(mol, 'glint_mol')
        try:
            result = snapshot(cmd, 'glint_mol', -1)
            self.assertEqual(len(result['atoms']), 3)
            self.assertEqual(result['bonds'], [[0, 1, 1], [1, 2, 3]])
        finally:
            cmd.delete('glint_mol')

    def test_pymol(self):
        try:
            from pymol import cmd
        except ImportError:
            self.skipTest('Optional PyMOL package unavailable')
        cmd.load(str(ROOT/'examples/1ema.pdb'), 'glint_test')
        try:
            cmd.color('red', 'glint_test and elem O')
            result = snapshot(cmd, 'glint_test and elem O', -1)
            self.assertEqual(len(result['atoms']), cmd.count_atoms('glint_test and elem O'))
            self.assertEqual(len(result['view']), 9)
            self.assertTrue(all(a[3]=='O' and a[11]==[255,0,0] for a in result['atoms']))
            with self.assertRaises(ValueError):
                snapshot(cmd, 'none', 1)
        finally:
            cmd.delete('glint_test')


if __name__ == '__main__':
    unittest.main()
