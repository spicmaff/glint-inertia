// Run from any directory. No browser, npm or network needed.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const core = name => read('downloads/'+name+'.html').split('<script>\n')[1].split('</script>')[0];
const studio = new Function(core('Glint-Inertia').split('try{init();}')[0] +
    ';return {atlasStyles,applyPreset,setFinish,styleKey,splitAtomData,resolveMode,defaults, readFinish, activePress, lightStrength, lightForward, lightNet, readStyle, forPress, styleData, paneOptions, swatch, applyColours, paletteFields, stock, rgb, transitionRGB, okLab}')();
const viewer = new Function(core('Glint-360').split('try{init();}')[0] +
    ';return {readReference, printProfile, atomData, frameModel, lightTexture, orientation, okLab, rgb}')();
const db = JSON.parse(read('examples/orbit/structures.json'));
assert.equal(db.length,28);
const config = studio.defaults();
assert.equal(studio.activePress(config),0);
for (const name of ['gfp','groel','nucleosome','hemoglobin']) {
  const legacy = JSON.parse(read('examples/'+name+'.json')).settings;
  assert.equal(studio.activePress(studio.readFinish(legacy)),0);
}
const style = {...config,press:2,lighting:.65};
assert.deepEqual(studio.readFinish(JSON.parse(JSON.stringify(style))),
                 {press:2,rasterLight:2,autoML:true,lighting:.65,pressMix:.87,pressDots:1,pressInk:1});
assert.equal(studio.activePress(style),2);
assert.equal(studio.activePress({...style,pressMix:0}),0);
assert.equal(studio.activePress({...style,mode:'pymol'}),2);
assert.equal(studio.activePress({...style,mode:'element'}),2);
assert.equal(studio.readFinish({press:9}).press,0);
assert.equal(studio.readFinish({lighting:4}).lighting,1);
assert.equal(studio.readFinish({pressDots:-5}).pressDots,.45);
assert.equal(studio.lightNet.layers.reduce((n,l)=>n+l.w.length+l.b.length,0),2029);
assert.deepEqual([154,1771,32184].map(studio.lightStrength),[.27,.38,.49]);
for (const item of db) {
  const model=viewer.readReference(item),n=model.atoms.length,v=item.view;
  const opts={...viewer.printProfile(n),mode:'reference'};
  const cloud=viewer.atomData(model,opts);
  assert.ok(cloud.every(Number.isFinite));
  const pose=viewer.frameModel(cloud,n,model.extent,v),scale=.417*pose.zoom/model.extent;
  // The maximum horizontal distance over a full revolution follows from XZ.
  for(let i=16;i<=n*16;i+=16){
    const p=k=>cloud[i]*v[k]+cloud[i+1]*v[k+3]+cloud[i+2]*v[k+6];
    assert.ok(scale*(Math.hypot(p(0),p(2))+cloud[i+3])<.45,item.id);
    assert.ok(Math.abs(scale*p(1)+pose.y)+scale*cloud[i+3]<.45,item.id);
  }
  const field=yaw=>viewer.lightTexture(cloud,n,model.extent,viewer.orientation(v,yaw,0),1);
  const a=field(0),b=field(.75),c=field(0);
  assert.equal(a.length,48*48*4);
  assert.ok(a.some((value,j)=>j%4!==3 && value!==b[j]),item.id);
  assert.deepEqual(a,c);
}
// The optional trainer saves the final validation input and NumPy output.
if(process.argv.includes('--trained')){
  const fixture = name => new Float32Array(Uint8Array.from(
    fs.readFileSync(path.join(__dirname,'../dist/training',name+'.bin'))).buffer);
  const actual=studio.lightForward(fixture('valid')),expected=fixture('out');
  assert.equal(expected.length,actual.length);
  const error=actual.reduce((m,x,i)=>Math.max(m,Math.abs(x-expected[i])),0);
  assert.ok(error<.00005,'JS vs NumPy maximum error: '+error);
  console.log('JS vs NumPy maximum error',error);
}
console.log('28 full orbits, view-dependent light, model size and style compatibility passed.');

// Independently editable print palettes in single, comparison and ML views.
const custom=studio.defaults(),modes=['reference','segments','chains','element','pymol'];
for(const p of [0,1,2]){
  const o=studio.forPress(custom,p);
  for(const [i,k] of ['sand','coral','teal'].entries()){
    if(p)assert.deepEqual([...studio.okLab(studio.transitionRGB(o,i)),.72],[...studio.okLab(studio.rgb(['#ffdb98','#f78961','#49aca0'][i])),.72]);
  }
  custom.palettes[p].sand=['#353055','#aabbcc','#facade'][p];
  for(const k of Object.values(studio.paletteFields(p)).flat()){
    custom.palettes[p].paint[k]=['#112233','#0abbcb','#ff3344'][p];
  }
}
custom.palettes[2].showDisc=false;
custom.palettes[2].showGrain=false;
custom.palettes[2].remap['#000000']='#ffffff';
custom.palettes[1].overrides.A='#654321';
custom.press=2;
// The same Raster palette is portable between models. Only the automatic
// background changes. User-selected stock, background and circle win.
const plate=studio.forPress(config,2);
assert.equal(studio.swatch(plate,'keyInk'),'#131f2b');
assert.equal(studio.swatch(plate,'rasterSheet'),'#f5c152');
assert.equal(studio.swatch(plate,'litPaper'),'#fdf4cc');
const stockOf=(o,small)=>studio.swatch(o,'background',small);
const lightStock=stockOf(plate,false);
assert.notEqual(stockOf(plate,true),lightStock);
for(const atomColours of ['cpk','balance'])assert.equal(stockOf({...plate,atomColours},true),lightStock);
assert.equal(stockOf({...plate,pressMix:0},true),plate.paper);
for(const paint of [{background:'#123abc'},{rasterSheet:'#dec123'}]){
  const edited={...plate,paint};
  assert.equal(stockOf(edited,true),stockOf(edited,false));
}
assert.equal(studio.swatch({...plate,paint:{disc:'#abcdef'}},'disc',true),'#abcdef');
const stored=JSON.parse(JSON.stringify(studio.styleData(custom))).settings;
assert.deepEqual(studio.readStyle(stored,modes),custom);
const [a,b]=studio.paneOptions(custom,'duet');
assert.equal(studio.swatch(a,'background'),'#0abbcb');
assert.equal(studio.swatch(b,'background'),'#ff3344');
const [unlit,lit]=studio.paneOptions(custom,'light');
assert.equal(unlit.autoML,false);
assert.deepEqual({...unlit,autoML:true},lit);
assert.deepEqual(studio.paneOptions(custom,'single'),[lit]);
const legacy=studio.readStyle({sand:'#112233',mode:'element',press:1},modes);
assert.equal(legacy.press,0);
legacy.palettes[0].sand='#000000';
assert.equal(legacy.palettes[1].sand,'#112233');
assert.equal(studio.readStyle({palettes:[{paint:{background:'bad'}}]},modes).palettes[0].paint.background,undefined);
for(const p of [0,1,2]){
  const uniforms={},put=(key,value)=>{uniforms[key]=value;};
  studio.applyColours({uniform1i:put,uniform3fv:put,uniform3iv:put,uniform4fv:put},
      new Proxy({},{get:(_,key)=>key}),studio.forPress(custom,p));
  assert.deepEqual(uniforms.fadeOverride,[1,1,1]);
  assert.deepEqual(uniforms.background,studio.rgb(custom.palettes[p].paint.background));
  for(const key of Object.keys(custom.palettes[p].paint))assert.deepEqual(uniforms[key],uniforms.background);
}
console.log('All palette fields, style round trips, legacy imports and split views passed.');

// Atlas selection must never reset the other print or the molecular selection.
const atlas=studio.atlasStyles;
assert.equal(atlas.length,36);
assert.equal(new Set(atlas.map(x=>x.title)).size,36);
assert.deepEqual(atlas,JSON.parse(read('glint_inertia/presets.json')));
const allModes=[...modes,'domains','mono'],importModes=allModes.filter(m=>m!=='reference');
const draft={...studio.defaults(),period:13,water:true,hetero:false,hydrogen:true,gain:1.55};
const seen=new Set();
for(const [i,entry] of atlas.entries()){
  assert.equal(entry.id,String(i+1).padStart(2,'0'));
  assert.equal(entry.settings.press,[1,2,0][Math.floor(i/12)]);
  studio.applyPreset(draft,entry,allModes);
  const key=studio.styleKey(draft);
  assert.equal(key,studio.styleKey(studio.readStyle(entry.settings,allModes)));
  seen.add(key);
  assert.deepEqual([draft.period,draft.water,draft.hetero,draft.hydrogen,draft.gain],[13,true,false,true,1.55]);
  const restored=studio.readStyle(JSON.parse(JSON.stringify(studio.styleData(draft))).settings,allModes);
  assert.equal(key,studio.styleKey(restored));
  draft.palettes[draft.press].paint.background='#c3fabb';
  assert.notEqual(studio.styleKey(draft),key);
  studio.applyPreset(draft,entry,allModes);
  assert.equal(studio.styleKey(draft),key);
  studio.applyPreset(draft,entry,importModes);
  assert.equal(draft.mode,entry.settings.mode==='reference'?'segments':entry.settings.mode);
  studio.resolveMode(draft,draft,allModes);
  assert.equal(studio.styleKey(draft),key);
}
assert.equal(seen.size,36);
studio.applyPreset(draft,atlas[7],allModes);
const iris=studio.styleKey(draft);
studio.applyPreset(draft,atlas[13],allModes);
const eclipse=studio.styleKey(draft);
assert.ok(studio.splitAtomData(draft));
const restored=studio.readStyle(JSON.parse(JSON.stringify(studio.styleData(draft))).settings,allModes);
assert.deepEqual(studio.paneOptions(restored,'duet').map(studio.styleKey),[iris,eclipse]);
studio.setFinish(restored,1);
assert.equal(studio.styleKey(restored),iris);
studio.setFinish(restored,2);
assert.equal(studio.styleKey(restored),eclipse);
console.log('36 built-in styles, grouping fallback and independent comparison settings passed.');
