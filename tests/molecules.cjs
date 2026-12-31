// Test the same chemistry and geometry paths that run offline in WebGL.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const code=read('downloads/Glint-Molecules.html').split('<script>\n')[1].split('try{init();}')[0];
const {moleculeScene,parseMol,parsePDB,prepareMolecule,filterAtoms,atomData,Ribbon,
  readStyle,styleData,defaults,forPress,atlasStyles,applyPreset,elementPalette,balanceSteps}=new Function(code+`
return {moleculeScene,parseMol,parsePDB,prepareMolecule,filterAtoms,atomData,Ribbon,
  readStyle,styleData,defaults,forPress,atlasStyles,applyPreset,elementPalette,balanceSteps}`)();
const data=JSON.parse(read('glint_inertia/molecules.json'));
assert.equal(data.length,16);
assert.equal(new Set(data.map(m=>m.name)).size,data.length);
const opts={...defaults(),mode:'element'};
assert.equal(opts.atomColours,'style');
// The element override is global across finishes, independent of style presets.
const chemistry={...opts,atomColours:'cpk',smallHydrogen:'show'};
const original=moleculeScene(data[0]);
const coffee=filterAtoms(original,chemistry);
const pixels=atomData(coffee,forPress(chemistry));
const slots=coffee.atoms.map((a,i)=>pixels[(i+1)*16+11]);
const byElement=new Map(coffee.atoms.map((a,i)=>[a.element,slots[i]]));
assert.equal(new Set(slots).size,4);
assert(coffee.atoms.every((a,i)=>slots[i]===byElement.get(a.element)));
assert.equal(byElement.get('N'),3);
assert.equal(byElement.get('O'),4);
const voxels=Ribbon.build(coffee,original.view).body;
const voxelSlots=new Set();
for(let i=3;i<voxels.length;i+=4)voxelSlots.add(Math.floor(voxels[i]/36));
assert.deepEqual(voxelSlots,new Set([0,...slots]));
assert.deepEqual(coffee.rods,filterAtoms(original,{...chemistry,atomColours:'style'}).rods);
for(const atomColours of ['style','balance','cpk']){
  const options={...chemistry,atomColours};
  const saved=readStyle(styleData(options).settings,['element']);
  assert.equal(saved.atomColours,atomColours);
  const mol=filterAtoms(original,saved);
  assert.deepEqual(mol.rods,coffee.rods);
  assert.deepEqual(mol.bonds,coffee.bonds);
  assert.equal(mol.elementPalette,atomColours==='style'?null:atomColours);
  if(atomColours==='balance'){
    assert.deepEqual(atomData(mol,forPress(saved)),pixels);
    assert.deepEqual(Ribbon.build(mol,original.view).body,voxels);
  }
}
const ramps=[0,1,2,3].map(finish=>elementPalette('balance',finish));
for(const colours of ramps){
  assert.equal(colours.length,15);
  assert(colours.every(c=>/^#[0-9a-f]{6}$/.test(c)));
  assert.equal(new Set(colours).size,15);
}
for(const k of slots)assert.equal(new Set(ramps.map(r=>r[k])).size,4);
assert.equal(balanceSteps.length,30);
assert.equal(readStyle({cpk:true},['element']).atomColours,'cpk');
assert.equal(readStyle({cpk:'false'},['element']).atomColours,'style');
const sample=moleculeScene({name:'Test',atoms:['C','H','N','O','S','P','CL','D'].map((el,i)=>[i,0,0,el]),bonds:[]});
const elements=filterAtoms(sample,chemistry);
for(let i=0;i<4;i++){
  const cloud=atomData(elements,forPress(chemistry,i));
  const colours=elements.atoms.map((_,j)=>cloud.slice((j+1)*16+8,(j+1)*16+11).join(','));
  assert.equal(new Set(colours).size,7);
  assert.equal(colours[1],colours[7]);
}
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
