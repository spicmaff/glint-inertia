// No network. Exercise both coordinate readers, selections and render data.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const code=['structure','mmcif','assemblies'].map(s=>read('glint_inertia/'+s+'.js')).join('\n');
const {parseMMCIF,parsePDB,chainPlan,assemblyCatalog,selectChains,filterAtoms,atomData}=
  new Function(code+'\nreturn {parseMMCIF,parsePDB,chainPlan,assemblyCatalog,selectChains,filterAtoms,atomData}')();
const all=plan=>selectChains(plan,new Set(plan.chains.keys()));
const operators=['id'];
for(let i=1;i<=3;i++)operators.push('matrix['+i+'][1]','matrix['+i+'][2]','matrix['+i+'][3]','vector['+i+']');
const text=`data_test
loop_
_pdbx_struct_assembly.id
_pdbx_struct_assembly.oligomeric_count
1 2
2 1
3 1
loop_
_pdbx_struct_oper_list.`+operators.join('\n_pdbx_struct_oper_list.')+`
1 1 0 0 0 0 1 0 0 0 0 1 0
2 1 0 0 6 0 1 0 0 0 0 1 0
R 0 -1 0 1 1 0 0 3 0 0 1 4

loop_
_pdbx_struct_assembly_gen.assembly_id
_pdbx_struct_assembly_gen.oper_expression
_pdbx_struct_assembly_gen.asym_id_list
1 '(R)(1-2)' X
1 '(R)(1,2)' 'L,W'
2 1 Y
3 missing X

loop_
_atom_site.group_PDB
_atom_site.label_asym_id
_atom_site.auth_asym_id
_atom_site.auth_seq_id
_atom_site.label_atom_id
_atom_site.label_comp_id
_atom_site.type_symbol
_atom_site.Cartn_x
_atom_site.Cartn_y
_atom_site.Cartn_z
ATOM X AB 1 CA GLY C 1 2 3
ATOM X AB 2 CA GLY C 4.8 2 3
HETATM L AB 52 FE HEM Fe 0 1 0
HETATM W AB 70 O HOH O 1 2 1
ATOM Y B 1 CA GLY C 3 4 5
`;
const source=parseMMCIF(text,'test'),before=JSON.stringify(source.atoms);
assert.deepEqual([...assemblyCatalog(source).keys()],['1','2','3']);
const plan=chainPlan(source,'1');
assert.deepEqual([...plan.chains.keys()],['AB','AB-2']);
const full=all(plan),second=selectChains(plan,new Set(['AB-2']));
assert.equal(full.atoms.length,8);
assert.equal(second.atoms.length,4);
assert.deepEqual(full.atoms[0].slice(0,3),[-1,4,7]);
assert.deepEqual(second.atoms[0].slice(0,3),[-1,10,7]); // R after translation
assert.equal(second.atoms[2][6],'HEM');
assert.deepEqual(second.atoms.map(a=>a[12]),['X','X','L','W']);
assert.equal(JSON.stringify(source.atoms),before);
const model=(selection,opts={hetero:true})=>filterAtoms({...source,selection},opts);
const both=model(full),single=model(second);
assert.equal(both.atoms.length,6);
assert.equal(both.residues,6);
assert.equal(single.atoms.length,3);
assert.equal(model(second,{hetero:true,water:true}).atoms.length,4);
assert.equal(model(second,{hetero:false}).atoms.length,2);
assert.notEqual(both.atoms[0].polymer,both.atoms[3].polymer);
assert.deepEqual(single.chains,['AB-2']);
const colour=m=>atomData(m,{mode:'chains',overrides:{}});
assert.equal(colour(both)[4*16+4],colour(single)[16+4]);
assert.equal(colour(single)[16+4],1);
assert.deepEqual(all(chainPlan(source,'2')).names,['B']);
assert.throws(()=>chainPlan(source,'3'),/assembly/);
assert.throws(()=>selectChains(plan,new Set()),/one chain/);
assert.equal(all(chainPlan(source)),null);
assert.deepEqual(model(null).chains,['AB','B']);
assert.equal(selectChains(chainPlan(source),new Set(['B'])).atoms.length,1);
for(const expr of ['(1-9000000)','(1)(bad)','(2-1)','(R)(1)junk','(R','1,,2']){
  assert.throws(()=>chainPlan(parseMMCIF(text.replace('(R)(1-2)',expr)),'1'),/assembly/);
}
assert.throws(()=>chainPlan(parseMMCIF(text.replace('1 0 0 6','2 0 0 6')),'1'),/assembly/);
assert.throws(()=>chainPlan(parseMMCIF(text.replace("'L,W'","'L,Q'")),'1'),/assembly/);
const large=structuredClone(plan);
large.chains.get('AB').size=200000;
assert.throws(()=>all(large),/200,000/);
assert.equal(selectChains(large,new Set(['AB-2'])).atoms.length,4);

// A PyMOL selection may have two objects with the same chain ID.
const objects={atoms:['left','right'].map(name=>{const a=source.atoms[0].slice();a[10]=name;return a;})};
objects.selection=selectChains(chainPlan(objects),new Set(['right/AB']));
assert.deepEqual(filterAtoms(objects,{}).chains,['right/AB']);
assert.equal(assemblyCatalog(objects).size,0);

const gfp=parsePDB(read('examples/1ema.pdb'),'GFP');
assert.deepEqual(all(chainPlan(gfp,'1')).atoms,gfp.atoms);
const pdb=`REMARK 350 BIOMOLECULE: 1, 2
REMARK 350 APPLY THE FOLLOWING TO CHAINS: A,
REMARK 350                    AND CHAINS: B
REMARK 350   BIOMT1   1  1.000000  0.000000  0.000000   2.00000
REMARK 350   BIOMT2   1  0.000000  1.000000  0.000000   3.00000
REMARK 350   BIOMT3   1  0.000000  0.000000  1.000000   4.00000
ATOM      1  CA  GLY A   1       1.000   2.000   3.000  1.00  0.00           C
ATOM      2  CA  GLY B   1       1.000   1.000   1.000  1.00  0.00           C
`;
const parsed=parsePDB(pdb,'test');
assert.deepEqual(all(chainPlan(parsed,'1')).names,['A','B']);
assert.deepEqual(all(chainPlan(parsed,'2')).atoms[0].slice(0,3),[3,5,7]);
assert.throws(()=>chainPlan(parsePDB(pdb.replace(/REMARK 350   BIOMT2.*\n/,'')),'1'),/assembly/);
console.log('PDB/mmCIF assemblies, operator order, chain copies, filters and colour slots passed');
