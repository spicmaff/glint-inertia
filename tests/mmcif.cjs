// Node 18+. Use the same parser and download code as the public builds.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const code=['structure','mmcif','import','lookup'].map(n=>read('glint_inertia/'+n+'.js')).join('\n');
let requests=0;
const api=new Function('fetch','const renderer=null;\n'+code+
  '\nreturn {parseMMCIF,parsePDB,filterAtoms,pdbIdentifier,loadPDBEntry,structureText,checkSize}')(mock);
const {parseMMCIF,parsePDB,filterAtoms,pdbIdentifier,loadPDBEntry}=api;

const sample=`data_demo
_entry.id 4HHB
_struct.title
;A title
with # comments and _atom_site.tags
;
# Additional categories and reserved words inside quotes
loop_
_test.a
_test.b
'loop_' "_tag"
'data_more' 'C5''

loop_
_atom_site.group_PDB
_atom_site.label_asym_id
_atom_site.auth_asym_id
_atom_site.auth_seq_id
_atom_site.pdbx_PDB_ins_code
_atom_site.label_seq_id
_atom_site.label_comp_id
_atom_site.label_atom_id
_atom_site.label_alt_id
_atom_site.type_symbol
_atom_site.Cartn_Z
_atom_site.Cartn_Y
_atom_site.Cartn_X
_atom_site.pdbx_PDB_model_num
ATOM AA X12 -2 ? 10 GLY CA B C 3 2 1 5
ATOM AA X12 -2 ? 10 GLY CA A C 3 2 -1.5e1 5 # alternate
ATOM AA X12 -2 A 11 SER
'CA' . C 4.0(2) +1 .6 5
ATOM AA X12 -2 B 12 SER CA ? C 6 6 6 5
HETATM BB X12 42 ? . HEM FE . Fe 0 0 0 5
HETATM CC X12 43 ? . HOH O . O 1 0 0 5
ATOM AA X12 -2 ? 10 GLY CA . C 9 9 9 6
stop_
_struct_conf.conf_type_id HELX_P
_struct_conf.beg_label_asym_id AA
_struct_conf.beg_label_seq_id 10
_struct_conf.end_label_asym_id AA
_struct_conf.end_label_seq_id 10
loop_
_struct_sheet_range.beg_auth_asym_id
_struct_sheet_range.beg_auth_seq_id
_struct_sheet_range.pdbx_beg_PDB_ins_code
_struct_sheet_range.end_auth_asym_id
_struct_sheet_range.end_auth_seq_id
_struct_sheet_range.pdbx_end_PDB_ins_code
X12 -2 A X12 -2 A
data_ignored
_entry.id OTHER
`;
const scene=parseMMCIF('\uFEFF'+sample.replaceAll('\n','\r\n'),'Demo');
assert.equal(scene.entry,'4HHB');
assert.equal(scene.title,'A title with # comments and _atom_site.tags');
assert.equal(scene.modelNumber,'5');
assert.equal(scene.atoms.length,6);
assert.deepEqual(scene.atoms[2],[.6,1,4,'C','X12','-2A','SER','CA','',0,'',null,'AA','S']);
assert.equal(scene.atoms[3][13],'');
assert.equal(scene.atoms[4][3],'FE');
const model=filterAtoms(scene,{hetero:true});
assert.equal(model.atoms.length,4);
assert.deepEqual(model.chains,['X12']);
assert.equal(model.atoms[0].ss,'H');
assert.equal(model.atoms[0].xyz[0]-model.atoms[1].xyz[0],-15.6);
assert.equal(filterAtoms(scene,{hetero:false}).atoms.length,3);
assert.equal(filterAtoms(scene,{water:true,hetero:true}).atoms.length,5);

const scalar=`data_one
_ATOM_SITE.TYPE_SYMBOL O
_atom_site.auth_atom_id "O5'"
_atom_site.auth_comp_id A
_atom_site.label_asym_id LONG
_atom_site.label_seq_id 1
_atom_site.Cartn_x 1
_atom_site.Cartn_y .45
_atom_site.Cartn_z -0.5`;
assert.deepEqual(parseMMCIF(scalar,'one').atoms[0].slice(0,8),[1,.45,-.5,'O','LONG','1','A',"O5'"]);
for(const invalid of ['.', '?','Infinity','NaN','0xf','1e9',"' '"]){
  assert.throws(()=>parseMMCIF(scalar.replace('1\n_atom_site.Cartn_y',invalid+'\n_atom_site.Cartn_y')),/coordinates/);
}
for(const text of ['data_empty\n_entry.id NONE','data_x\n_a.b "not closed',
  'data_x\n_a.b\n;not closed','loop_\n_atom_site.id\n_atom_site.type_symbol\n1',
  sample.replace('4.0(2) +1','4.0(2)'),scalar.replace('_atom_site.auth_atom_id','_atom_site.other')]){
  assert.throws(()=>parseMMCIF(text),/mmCIF/);
}

// Re-encode the bundled PDB as a coordinate loop, including hetero atoms.
const pdb=parsePDB(read('examples/1ema.pdb'),'GFP');
const fields='group_PDB type_symbol label_atom_id auth_comp_id auth_seq_id auth_asym_id Cartn_x Cartn_y Cartn_z';
const encoded=['data_1EMA','loop_',...fields.split(' ').map(f=>'_atom_site.'+f),
  ...pdb.atoms.map(a=>[a[9]?'HETATM':'ATOM',a[3],a[7],a[6],a[5],a[4],...a.slice(0,3)].join(' '))].join('\n');
const gfp=parseMMCIF(encoded,'GFP');
assert.deepEqual(gfp.atoms.map(a=>a.slice(0,10)),pdb.atoms.map(a=>a.slice(0,10)));
assert.equal(filterAtoms(gfp,{hetero:true}).atoms.length,1771);

assert.equal(pdbIdentifier(' 4hHb '),'4HHB');
assert.equal(pdbIdentifier('PDB_00004HHB'),'4HHB');
assert.equal(pdbIdentifier('pdb_10001ABC'),'pdb_10001abc');
assert.throws(()=>api.checkSize(50000001),/50 MB/);
for(const id of ['','0000','abc1','1ABC.cif','4HHB?','../../1ABC','https://example.org','pdb_00001ab!']){
  assert.equal(pdbIdentifier(id),'');
}
async function mock(url,options){
  requests++;
  assert.equal(options.credentials,'omit');
  assert.equal(options.referrerPolicy,'no-referrer');
  assert.equal(options.redirect,'error');
  if(url.endsWith('/1BAD.cif'))return new Response('',{status:404});
  if(url.endsWith('/1BIG.cif'))return new Response('',{headers:{'Content-Length':'50000001'}});
  if(url.endsWith('/1ERR.cif'))return new Response(sample);
  assert.equal(url,'https://files.rcsb.org/download/4HHB.cif');
  return new Response(sample);
}
(async()=>{
  await assert.rejects(loadPDBEntry('bad/id'),/Enter a PDB ID/);
  assert.equal(requests,0);
  assert.equal((await loadPDBEntry('pdb_00004hhb')).pdbID,'4HHB');
  await assert.rejects(loadPDBEntry('1bad'),/not found/);
  await assert.rejects(loadPDBEntry('1err'),/does not match/);
  await assert.rejects(loadPDBEntry('1big'),/50 MB/);
  const chunk=new Uint8Array(50001);
  const large=new ReadableStream({pull(controller){controller.enqueue(chunk);}});
  await assert.rejects(api.structureText(large),/50 MB/);
  console.log('mmCIF and PDB ID checks passed');
})().catch(error=>{console.error(error);process.exitCode=1;});
