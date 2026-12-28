// Pure logic checks. No browser, npm packages, or network needed.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const source=file=>fs.readFileSync(path.join(__dirname,'..','glint_inertia',file),'utf8');
const env={};
vm.runInNewContext(['structure.js','inertia.js'].map(source).join('\n')+
  '\nthis.Inertia=Inertia;',env);
const pdb=fs.readFileSync(path.join(__dirname,'../examples/1ema.pdb'),'utf8');
const scene=env.parsePDB(pdb,'test');
const model=env.filterAtoms(scene,{hetero:true});
assert.equal(model.atoms.length,1771);
assert.equal(model.chains.length,1);
assert.throws(()=>env.parsePDB('','empty'));
assert.equal(env.filterAtoms(env.parsePDB('MODEL 1\n'+pdb+'ENDMDL\nMODEL 2\n'+pdb,'ensemble'),{hetero:true}).atoms.length,1771);
for(const mode of ['segments','chains','domains','element','pymol','mono']){
  const t=env.atomData(model,{mode,overrides:{}});
  assert(t.every(Number.isFinite));
}
let inertia=new env.Inertia();
const rest=[0,0,0,0],v=[.5,0,0,0];
inertia.update(0,v);
assert(inertia.sample(.06)[1][0]<0);
inertia.update(.5,v);
assert(inertia.sample(.5).flat().every(x=>x===0));
inertia.update(.6,rest);
assert(inertia.sample(.66)[1][0]>0);
assert(inertia.sample(.83)[1][0]<0);
assert(inertia.sample(1).flat().every(x=>x===0));
for(const track of ['turn','steady','shift']){
  const a=env.motion(0,track,10),b=env.motion(10,track,10);
  assert(Math.abs(Math.cos(a.yaw)-Math.cos(b.yaw))<1e-8);
  assert(Math.abs(a.x-b.x)<1e-8);
}
console.log('Structure, atom texture, motion and inertia checks passed.');
