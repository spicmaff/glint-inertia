// Feed the trainer the same centred, float32 coordinates as the renderer.
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const {parsePDB, filterAtoms, atomData} = new Function(
  read('glint_inertia/structure.js') + '\nreturn {parsePDB, filterAtoms, atomData};'
)();
const options = {hetero:true, mode:'segments'};
const model = filterAtoms(parsePDB(read('examples/1ema.pdb'), 'GFP'), options);
const data = atomData(model, options);
const rows = Buffer.alloc(16 * model.atoms.length);
for (let i=0; i<model.atoms.length; i++) {
  for (let j=0; j<4; j++) {
    rows.writeFloatLE(data[16*(i+1)+j] / Math.fround(model.extent), 16*i+4*j);
  }
}
process.stdout.write(rows);
