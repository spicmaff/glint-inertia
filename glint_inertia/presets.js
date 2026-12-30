// Atlas presets change the print, never the source, atom filters, camera or motion.
const printKeys=['radius','line','ghost','relief','contrast','flow','pixel','strength','squares','size',
                 'pressMix','pressInk','pressDots','rasterLight','lighting','autoML','mode'];
function printSettings(o){
  const profile=Object.fromEntries(printKeys.map(k=>[k,o[k]]));
  if(o.preferredMode)profile.preferredMode=o.preferredMode;
  return profile;
}
function availableModes(){
  return [...$('mode').options].filter(o=>!o.disabled).map(o=>o.value);
}
function resolveMode(target,source,modes){
  const wanted=source.preferredMode||source.mode;
  const valid=['reference','segments','chains','element','pymol','domains','mono'].includes(wanted);
  target.mode=modes.includes(wanted)?wanted:'segments';
  if(valid&&wanted!==target.mode)target.preferredMode=wanted;
  else delete target.preferredMode;
}
function setFinish(o,press){
  if(press===o.press)return;
  // Until the first preset, retain the shared controls of existing styles.
  if(o.profiles){
    o.profiles[o.press]=printSettings(o);
    delete o.preferredMode;
    Object.assign(o,o.profiles[press]);
  }
  o.press=press;
}
function applyPreset(o,entry,modes){
  const s=entry.settings;
  if(!o.profiles)o.profiles=[0,1,2,3].map(()=>printSettings(o));
  setFinish(o,s.press);
  Object.assign(o,printSettings(readStyle(s,modes,false)));
  resolveMode(o,s,modes);
  o.palettes[o.press]=readPalette(s);
}
function splitAtomData(o){
  const a=forPress(o,1),b=forPress(o,2);
  if(a.mode!==b.mode)return true;
  const map=a.mode==='chains'?'overrides':a.mode==='pymol'?'remap':null;
  return !!map&&(Object.keys(a[map]).length>0||Object.keys(b[map]).length>0);
}
// A swatch, dot-size or light edit should make the original preset selectable again.
function styleKey(o){
  return JSON.stringify([o.press,...printKeys.map(k=>o[k]),o.palettes[o.press]]);
}
const presetIds=new Map();
function mountStylePresets(){
  const select=$('stylePreset');
  for(const press of [1,2,0]){
    const group=document.createElement('optgroup');
    group.label=['Glint','Glint + Riso','Glint + Raster'][press];
    for(const entry of atlasStyles.filter(e=>e.settings.press===press)){
      group.append(new Option(entry.id+' · '+entry.title,entry.id));
      for(const modes of [['segments','domains','mono'],['reference','segments','domains','mono']]){
        const sample=defaults();
        applyPreset(sample,entry,modes);
        presetIds.set(styleKey(sample),entry.id);
      }
    }
    select.append(group);
  }
  select.onchange=()=>{
    const entry=atlasStyles.find(e=>e.id===select.value);
    if(!entry)return;
    const wasRibbon=opt.press===3;
    applyPreset(opt,entry,availableModes());
    if(!opt.press)$('layout').value='single';
    if(wasRibbon)reload();else refreshModel();
    sync();
  };
}
function syncStylePreset(){
  $('stylePreset').value=presetIds.get(styleKey(opt))||'';
}
