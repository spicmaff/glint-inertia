// Run against the complete Studio build. No WebGL, dependencies or network.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const core=read('downloads/Glint-Inertia.html').split('<script>\n')[1].split('try{init();}')[0];
const {TemperaMesh,readReference,defaults,readStyle,applyPreset,setFinish,atlasStyles,forPress,styleData,
  activePress,pigments,readPalette,keys,identity,moleculeScene,filterAtoms}=new Function(core+`
  return {TemperaMesh,readReference,defaults,readStyle,applyPreset,setFinish,atlasStyles,forPress,styleData,
          activePress,pigments,readPalette,keys,identity,moleculeScene,filterAtoms};`)();
const modes=['segments','chains','element','pymol','reference'];
const opt=defaults();
applyPreset(opt,atlasStyles[0],modes);
const legacy=JSON.parse(JSON.stringify(styleData(opt))).settings;
legacy.palettes.pop();
legacy.profiles.pop();
delete legacy.graphic;
delete legacy.moleculeGraphic;
delete legacy.facets;
delete legacy.partition;
const restored=readStyle(legacy,modes);
setFinish(restored,4);
restored.pressMix=0;
assert.equal(activePress(restored),4);
assert.equal(restored.graphic,.57);
assert.equal(restored.moleculeGraphic,.73);
assert.equal(restored.facets,.26);
assert.equal(readStyle({...legacy,graphic:.4},modes).moleculeGraphic,.4);
const limited=readStyle({...legacy,moleculeGraphic:-1,facets:1.9},modes);
assert.deepEqual([limited.moleculeGraphic,limited.facets],[0,1]);
assert.equal(restored.partition,0);
assert.deepEqual(restored.palettes[4],readPalette(null,4));
assert.equal(restored.profiles.length,5);
const sets=Object.values(pigments);
assert.equal(sets.length,6);
assert.equal(new Set(sets.map(row=>row.join(''))).size,sets.length);
for(const row of sets){
  const before=JSON.stringify(restored.palettes.slice(0,4));
  keys.forEach((key,i)=>restored.palettes[4][key]=row[i]);
  restored.graphic=.83;restored.partition=-22;restored.moleculeGraphic=.23;restored.facets=.89;
  setFinish(restored,2);setFinish(restored,4);
  const loaded=readStyle(JSON.parse(JSON.stringify(styleData(restored))).settings,modes);
  assert.deepEqual(forPress(loaded),forPress(restored));
  assert.equal(JSON.stringify(loaded.palettes.slice(0,4)),before);
}
function check(mesh){
  const {data,triangles,map,seeds}=mesh;
  assert(data.length>0&&data.length%13===0&&data.every(Number.isFinite));
  assert(triangles.length>0&&triangles.length%3===0&&triangles.every(i=>i<data.length/13));
  assert.equal(map.length,40**3*12);
  assert(map.some(x=>x>0)&&map.every(i=>i<seeds.length/8));
  assert(seeds.every(Number.isFinite));
}
const compounds=JSON.parse(read('glint_inertia/molecules.json'));
for(const m of compounds){
  if(!process.env.ALL_TEMPERA&&m.name!=='Vanillin')continue;
  const scene=moleculeScene(m);
  for(const spaceFill of [false,true]){
    const model=filterAtoms(scene,{...defaults(),spaceFill,smallHydrogen:'polar'});
    const before=JSON.stringify(model);
    const mesh=TemperaMesh.build(model,identity);
    check(mesh);
    assert.equal(JSON.stringify(model),before);
    const ids=new Set();
    for(let i=11;i<mesh.data.length;i+=13)ids.add(Math.floor(mesh.data[i]));
    assert.equal(ids.size,model.atoms.length+model.rods.length);
    if(m.name==='Vanillin'){
      assert.equal(model.atoms.length,12);
      assert.equal(model.atoms.filter(a=>a.element==='H').length,1);
      assert.equal(model.rods.length,spaceFill?0:16);
      const links=model.bonds.map(([i,j])=>[model.atoms[i].element,model.atoms[j].element].sort().join(''));
      assert.equal(links.filter(pair=>pair==='HO').length,1);
    }
  }
}
const db=JSON.parse(read('examples/orbit/structures.json'));
for(const entry of db){
  if(!process.env.ALL_TEMPERA&&!['1CRN','1CLL','4HHB','1IGT'].includes(entry.id))continue;
  const model=readReference(entry);
  const mesh=TemperaMesh.build(model,entry.view);
  check(mesh);
  if(entry.id==='1CRN')assert.deepEqual(TemperaMesh.build(model,entry.view),mesh);
  if(process.env.ALL_TEMPERA)console.log(entry.id,model.atoms.length,mesh.data.length/13);
}
check(TemperaMesh.build({atoms:[{xyz:[0,0,0],radius:1.55}]},identity));
console.log('Tempera geometry, colours, legacy settings and preset round trips passed');
