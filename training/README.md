# Reproducing the light model

The studio and the rotation viewer load the same [2,029 stored parameters](../glint_inertia/light.json) through [lighting.js](../glint_inertia/lighting.js). A local build, an installed plugin and a saved scene need no Python ML packages. Only retraining needs NumPy, SciPy and Node.js.

## What changes in a frame

The input grid contains depth, soft coverage and two camera-plane coordinates at 48 × 48. A small convolutional encoder and decoder with a skip connection predict key, fill and rim fields. The shader combines these fields into a bounded adjustment to surface brightness before the printing pass. The camera rotation, atom positions, pigment groups, ink separation, paper highlights, dots and inertia use fixed algorithms. Turning off ML keeps those stages active.

The strength defaults to 27% below 500 atoms, 49% above 5,000 and 38% between those thresholds. These values multiply the correction term. They do not measure the fraction of a rendered pixel produced by the network.

## Offline training and validation

The reference run used Python 3.12, NumPy 2.3.5 and SciPy 1.17.0. In an isolated environment with Node 18+ available, run from the project root.

```sh
python3 -m pip install -r training/requirements.txt
python3 training/train.py
node tests/finishes.cjs --trained
```

The trainer uses seed 433 and generates 336 orthographic views from the [bundled 1EMA structure](../examples/1ema.pdb) and random sphere clusters. Targets come from a procedural lighting calculation. The first 304 views train the model for 1,800 updates. The remaining 32 measure weighted mean absolute error against the same procedure. These numbers measure imitation of a lighting effect, with no biological or physical accuracy claim.

The script writes weights and a validation fixture to `dist/training/`. It reports whether the JSON matches the shipped model byte for byte. Floating-point libraries and CPU instruction sets can affect training. The Node check compares the stored browser model with the trainer's last validation output (absolute tolerance 0.00005). Inspect any discrepancy before adopting a new model. Training leaves the bundled weights intact.
