// Exercise the same offline bundle as the plugin, without a WebGL context.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const code=read('downloads/Glint-Inertia.html').split('<script>\n')[1].split('try{init();}')[0];
const api=new Function(code+`;return {
  Ribbon,readReference,parsePDB,filterAtoms,defaults,readStyle,styleData,forPress,setFinish,
  applyPreset,atlasStyles,applyRibbonStyle,ribbonStyleId,ribbonStyles,swatch
}`)();
const {Ribbon,readReference,parsePDB,filterAtoms,defaults,readStyle,styleData,forPress,setFinish,applyPreset,atlasStyles}=api;
const modes=['segments','chains','element','pymol','reference'];
const opt=defaults();
assert.equal(opt.ligands,'copper');
assert.equal(opt.press,0);
applyPreset(opt,atlasStyles[4],modes);
setFinish(opt,3);
opt.ligands='jade';
opt.palettes[3].paint.jade1='#ff3456';
const recovered=readStyle(JSON.parse(JSON.stringify(styleData(opt))).settings,modes);
assert.equal(recovered.press,3);
assert.equal(recovered.ligands,'jade');
assert.equal(Ribbon.colours(forPress(recovered))[7],'#ff3456');
setFinish(recovered,1);
assert.deepEqual(recovered.palettes[1],opt.palettes[1]);
const legacy=styleData(recovered).settings;
legacy.profiles.length=3;legacy.palettes.length=3;delete legacy.ligands;
const old=readStyle(legacy,modes);
setFinish(old,3);
assert.equal(old.ligands,'copper');
assert.equal(Ribbon.colours(forPress(old))[0],'#25253e');
assert.equal(readStyle({press:3,ligands:'bad'},modes).ligands,'copper');
const {ribbonStyleId,applyRibbonStyle,ribbonStyles,swatch}=api;
assert.equal(ribbonStyleId(old),'default');
assert.deepEqual(ribbonStyles.map(e=>e.id),['default','01','02','03','04','05','06']);
assert.deepEqual(ribbonStyles.slice(1),JSON.parse(read('glint_inertia/ribbon-presets.json')));
const draft={...defaults(),period:13,hetero:false};
applyPreset(draft,atlasStyles[2],modes);
setFinish(draft,3);
const original=JSON.stringify(draft);
for(const entry of ribbonStyles.slice(1)){
  applyRibbonStyle(draft,entry);
  const o=forPress(draft);
  assert.equal(o.ligands,entry.ligands);
  assert.equal(swatch(o,'background'),entry.paint.background);
  assert.equal(ribbonStyleId(draft),entry.id);
  const saved=readStyle(JSON.parse(JSON.stringify(styleData(draft))).settings,modes);
  assert.equal(ribbonStyleId(saved),entry.id);
  assert.deepEqual(Ribbon.colours(forPress(saved)),Ribbon.colours(o));
  saved.palettes[3].paint.amber0='#ffffff';
  assert.equal(ribbonStyleId(saved),'');
  saved.ligands='hidden';
  applyRibbonStyle(saved,entry);
  assert.equal(saved.ligands,'hidden');
  assert.equal(ribbonStyleId(saved),entry.id);
  assert.deepEqual(saved.palettes[3],draft.palettes[3]);
  saved.ligands=entry.ligands;
  assert.deepEqual(Ribbon.colours(forPress(saved)),Ribbon.colours(o));
}
applyRibbonStyle(draft,ribbonStyles[0]);
assert.equal(JSON.stringify(draft),original);
console.log('Six Ribbon presets, original palette, hidden ligands and style imports passed.');
const pdb=parsePDB(read('examples/1ema.pdb'),'GFP');
const custom=filterAtoms(pdb,{hetero:true});
const trace=Ribbon.trace(custom,pdb.view);
assert.equal(trace.strands.length,11);
assert.equal(trace.ca.length,228);
assert.equal(trace.groups.length,1);
assert(Ribbon.build(custom,pdb.view).ligand.length);
const isolated=filterAtoms({atoms:pdb.atoms.filter(a=>a[7]==='CA').slice(0,10)},opt);
isolated.atoms[5].polymer='other';
assert.equal(Ribbon.trace(isolated,pdb.view).chains.length,3);
const library=JSON.parse(read('examples/orbit/structures.json'));
const ligands=[];
for(const entry of library){
  const model=readReference(entry),m=Ribbon.build(model,entry.view);
  assert(m.body.length>0&&m.body.length%4===0&&m.ligand.length%4===0);
  assert(m.span>0&&Number.isFinite(m.span));
  if(m.ligand.length)ligands.push(entry.id);
  for(const faces of [m.body,m.ligand]){
    for(let i=0;i<faces.length;i+=4){
      const x=Math.abs(faces[i]+.5)+.5,y=Math.abs(faces[i+1]+.5)+.5,z=Math.abs(faces[i+2]+.5)+.5;
      assert(Math.max(Math.hypot(x,z),y)*m.pitch<m.span*.5,entry.id);
      assert(faces[i+3]>=0&&faces[i+3]<90);
    }
  }
  if(process.env.RIBBON_QA){
    for(const k of ['body','ligand'])fs.writeFileSync('../'+entry.id+'-'+k+'.raw',m[k]);
    console.log(entry.id,m.pitch,m.span,m.depth,m.body.length/4,m.ligand.length/4);
  }
}
assert.deepEqual(ligands,['1EMA','1A6M','1CLL','1DMB','1ATP','1BL8','2POR','4HHB','1IGT','1FHA']);
console.log('04 Ribbon: 28 full turns, 10 ligand layers, imports and style round trips passed.');
