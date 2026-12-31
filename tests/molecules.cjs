// Test the same chemistry and geometry paths that run offline in WebGL.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const code=read('downloads/Glint-Molecules.html').split('<script>\n')[1].split('try{init();}')[0];
const {moleculeScene,parseMol,parsePDB,prepareMolecule,filterAtoms,atomData,Ribbon,
  readStyle,styleData,defaults,forPress,atlasStyles,applyPreset}=new Function(code+`
return {moleculeScene,parseMol,parsePDB,prepareMolecule,filterAtoms,atomData,Ribbon,
  readStyle,styleData,defaults,forPress,atlasStyles,applyPreset}`)();
const data=JSON.parse(read('glint_inertia/molecules.json'));
assert.equal(data.length,16);
assert.equal(new Set(data.map(m=>m.name)).size,data.length);
const opts={...defaults(),mode:'element'};
for(const entry of data){
  const scene=moleculeScene(entry);
  const elements=entry.atoms.map(a=>a[3]);
  const counts=new Map();
  elements.forEach(el=>counts.set(el,(counts.get(el)||0)+1));
  const formula=['C','H',...[...counts.keys()].filter(e=>e!=='C'&&e!=='H').sort()].map(el=>el[0]+el.slice(1).toLowerCase()+
    (counts.get(el)===1?'':counts.get(el))).join('');
  assert.equal(formula,entry.formula);
  const valence=elements.map(()=>0);
  for(const [i,j,order] of entry.bonds){
    assert.notEqual(i,j);
    assert([1,2,3].includes(order));
    valence[i]+=order;valence[j]+=order;
  }
  assert.deepEqual(valence,elements.map(el=>({C:4,N:3,O:2,H:1,S:4,CL:1})[el]),entry.name);
  for(const smallHydrogen of ['auto','show','hide']){
    const model=filterAtoms(scene,{...opts,smallHydrogen});
    const show=smallHydrogen==='show'||(smallHydrogen==='auto'&&elements.length<=12);
    assert.equal(model.atoms.length,elements.length-(show?0:counts.get('H')));
    assert.equal(model.bonds.length,entry.bonds.length-(show?0:counts.get('H')));
    assert.equal(model.rods.length,model.bonds.reduce((n,b)=>n+b[2],0));
    const cloud=atomData(model,forPress(opts));
    assert(cloud.every(Number.isFinite));
    for(const {a,b,r} of model.rods){
      for(const p of [a,b])assert(Math.hypot(...p)+r<=model.extent+.001,entry.name);
    }
    const fill=filterAtoms(scene,{...opts,smallHydrogen,spaceFill:true});
    assert(fill.extent>model.extent);
    assert.deepEqual(fill.bonds,model.bonds);
    assert.equal(fill.rods.length,0);
    if(smallHydrogen==='auto'){
      const mesh=Ribbon.build(model,scene.view);
      assert(mesh.body.length>0&&mesh.ligand.length===0);
      assert(mesh.pitch>0&&mesh.span>0);
    }
  }
}
const mol=`Acetonitrile
  Glint

  3  2  0  0  0  0  0  0  0  0999 V2000
   -1.4690    0.0000    0.0000 C   0  0
    0.0000    0.0000    0.0000 C   0  0
    1.1570    0.0000    0.0000 N   0  0
  1  2  1  0
  2  3  3  0
M  END
`;
assert.throws(()=>parseMol(mol.replace('M  END','')+'$$$$\n'+mol,'incomplete'));
const scene=parseMol(mol+'$$$$\n'+mol,'sample');
assert.equal(scene.atoms.length,3);
assert.deepEqual(scene.bonds,[[0,1,1],[1,2,3]]);
assert.equal(filterAtoms(scene,opts).rods.length,4);
const aromatic=parseMol(mol.replace('  3  3  0','  3  4  0'),'aromatic');
assert.equal(filterAtoms(aromatic,opts).rods.length,7);
for(const invalid of [' ',mol.replace('V2000','V3000'),mol.replace('  3  3  0','  4  3  0'),
    mol.replace('  3  3  0','  1  1  0'),mol.replace('1.1570','   NaN'),mol.replace('M  END','')]){
  assert.throws(()=>parseMol(invalid,'invalid'));
}
// Real PyMOL ligand exports can repeat names. Endpoints must survive filtering.
const repeated=moleculeScene(data[0]);
delete repeated.small;
repeated.atoms.forEach(row=>row[7]=row[3]);
prepareMolecule(repeated);
assert.equal(filterAtoms(repeated,opts).atoms.length,14);
assert.equal(filterAtoms(repeated,opts).bonds.length,15);
const pdb=`MODEL        1
HETATM   17  C1  UNK A   1      -1.469   0.000   0.000  1.00  0.00           C
HETATM   19  C2  UNK A   1       0.000   0.000   0.000  1.00  0.00           C
HETATM   20  N1  UNK A   1       1.157   0.000   0.000  1.00  0.00           N
ENDMDL
`;
const known=parsePDB(pdb+'CONECT   17   19\nCONECT   19   17   20   20   20\nCONECT   20   19   19   19','known');
prepareMolecule(known);
assert.deepEqual(known.bonds,scene.bonds);
const guess=parsePDB(pdb,'guess');
prepareMolecule(guess);
assert(guess.estimated);
assert.deepEqual(guess.bonds,[[0,1,1],[1,2,1]]);
const protein=parsePDB(read('examples/1ema.pdb'),'GFP');
prepareMolecule(protein);
assert(!protein.small);
const style={...opts,spaceFill:true,smallHydrogen:'hide'};
const modes=['element','domains','mono'];
for(const preset of atlasStyles){
  applyPreset(style,preset,modes);
  assert(modes.includes(style.mode));
  const saved=readStyle(JSON.parse(JSON.stringify(styleData(style))).settings,modes);
  assert.equal(saved.smallHydrogen,'hide');
  assert(saved.spaceFill);
  assert.equal(saved.mode,style.mode);
}
console.log('16 molecules, valences, geometry, imports, hydrogen filters and style round trips passed.');
