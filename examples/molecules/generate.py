"""Optional gallery regeneration. The studio and build do not need RDKit."""
import json
from pathlib import Path

import numpy as np
from rdkit import Chem
from rdkit.Chem import AllChem, rdMolDescriptors

# Neutral examples. The last column is the in-plane rotation of the print.
EXAMPLES = [
    ('Caffeine', 'Cn1c(=O)c2c(ncn2C)n(C)c1=O', 20),
    ('Aspirin', 'CC(=O)Oc1ccccc1C(=O)O', -22),
    ('Benzene', 'c1ccccc1', 0),
    ('Pyridine', 'n1ccccc1', 10),
    ('Naphthalene', 'c1ccc2ccccc2c1', 22),
    ('Cyclohexane', 'C1CCCCC1', -16),
    ('Ethanol', 'CCO', 21),
    ('Acetone', 'CC(C)=O', -12),
    ('Acetonitrile', 'CC#N', 30),
    ('Acetic acid', 'CC(=O)O', 25),
    ('DMSO', 'CS(C)=O', -15),
    ('Dichloromethane', 'ClCCl', 18),
    ('Glycine', 'NCC(=O)O', 18),
    ('Vanillin', 'COc1cc(C=O)ccc1O', -32),
    ('β-D-Glucose', 'OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O', 24),
    ('Adamantane', 'C1C2CC3CC1CC(C2)C3', -12),
]


def orient(coords, heavy, roll):
    # Face the broad plane, then tilt enough to separate projected hydrogens.
    p = coords - coords[:heavy].mean(axis=0)
    _, _, axes = np.linalg.svd(p[:heavy], full_matrices=True)
    axes[2] = np.cross(axes[0], axes[1])
    p = p @ axes.T
    # The default view omits hydrogens for larger examples. Give the
    # projected backbone and short multiple bonds priority in that case.
    count = heavy if len(p) > 12 else len(p)
    i, j = np.triu_indices(count, k=1)
    radii = np.where(np.arange(len(p)) < heavy, .50, .29)

    def try_view(x, y):
        a, b, t = np.radians([x, y, roll])
        ca, cb, ct = np.cos([a, b, t])
        sa, sb, st = np.sin([a, b, t])
        q = p @ [[cb, 0, sb], [0, 1, 0], [-sb, 0, cb]]
        q = q @ [[1, 0, 0], [0, ca, sa], [0, -sa, ca]]
        q = q @ [[ct, st, 0], [-st, ct, 0], [0, 0, 1]]
        dist = np.linalg.norm(q[i, :2]-q[j, :2], axis=1)
        clash = np.maximum(0, 1.38-dist/(radii[i]+radii[j]))
        loss = np.sum(clash**2 * np.where(j < heavy, 8, 1))
        return loss + .00014*((abs(x)-16)**2+(abs(y)-9)**2), q

    return min((try_view(x, y) for x in range(-39, 40, 4) for y in range(-39, 40, 4)),
               key=lambda v: v[0])[1]


def example(name, smiles, roll):
    mol = Chem.AddHs(Chem.MolFromSmiles(smiles))
    params = AllChem.ETKDGv3()
    params.randomSeed = 171
    params.numThreads = 1
    AllChem.EmbedMultipleConfs(mol, numConfs=12, params=params)
    results = AllChem.MMFFOptimizeMoleculeConfs(mol, maxIters=1000)
    best = min((energy, i) for i, (status, energy) in enumerate(results) if status == 0)[1]
    positions = orient(mol.GetConformer(best).GetPositions(), mol.GetNumHeavyAtoms(), roll)
    Chem.Kekulize(mol, clearAromaticFlags=True)
    return dict(name=name, smiles=smiles, formula=rdMolDescriptors.CalcMolFormula(mol),
                atoms=[[*v.round(4), a.GetSymbol().upper()] for v, a in zip(positions, mol.GetAtoms())],
                bonds=[[b.GetBeginAtomIdx(), b.GetEndAtomIdx(), int(b.GetBondTypeAsDouble())]
                       for b in mol.GetBonds()])


if __name__ == '__main__':
    target = Path(__file__).resolve().parents[2] / 'glint_inertia' / 'molecules.json'
    rows = [json.dumps(example(*e), ensure_ascii=False, separators=(',', ':')) for e in EXAMPLES]
    target.write_text('[\n  ' + ',\n  '.join(rows) + '\n]\n', encoding='utf-8')
