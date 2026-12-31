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
  target.mode=modes.includes(wanted)?wanted:modes.includes('segments')?'segments':'element';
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
// Ribbon has its own palette bank. Derive the selection from the colours so
// older JSON files and manual edits work without a saved preset identifier.
const defaultRibbon={id:'default',title:'Default',ligands:'copper'};
const ribbonStyles=[defaultRibbon,...ribbonPresets];
function applyRibbonStyle(o,entry){
  o.palettes[3]=readPalette(entry,3);
  if(o.ligands!=='hidden')o.ligands=entry.ligands;
}
function ribbonKey(palette){
  const o={...palette,press:3};
  return [...keys,'background',...Object.keys(Ribbon.fields)].map(k=>swatch(o,k)).join('');
}
const ribbonIds=new Map(ribbonStyles.map(entry=>[ribbonKey(readPalette(entry,3)),entry]));
function ribbonStyleId(o){
  const entry=ribbonIds.get(ribbonKey(o.palettes[3]));
  return entry&&(o.ligands==='hidden'||o.ligands===entry.ligands)?entry.id:'';
}
// Hiding protein ligands must not hide a small molecule or suppress its accents.
function moleculeAccent(o){
  if(o.ligands!=='hidden')return o.ligands;
  const id=ribbonStyleId(o);
  return ribbonStyles.find(style=>style.id===id)?.ligands||'copper';
}
function styleOption(entry){
  const prefix=entry.id+' · ';
  const item=new Option(prefix+galleryName(entry.title),entry.id);
  item.dataset.ru=prefix+entry.title;
  return item;
}
function mountStylePresets(){
  const ribbon=$('ribbonStyle');
  for(const entry of ribbonStyles){
    const item=entry===defaultRibbon?new Option('Default',entry.id):styleOption(entry);
    if(entry===defaultRibbon)item.dataset.ru='Исходный';
    ribbon.append(item);
  }
  ribbon.onchange=()=>{
    const entry=ribbonStyles.find(e=>e.id===ribbon.value);
    if(!entry)return;
    applyRibbonStyle(opt,entry);
    syncColours();wake();
  };
  const select=$('stylePreset');
  for(const press of [1,2,0]){
    const group=document.createElement('optgroup');
    group.label=['Glint','Glint + Riso','Glint + Raster'][press];
    for(const entry of atlasStyles.filter(e=>e.settings.press===press)){
      group.append(styleOption(entry));
      for(const modes of [['element','domains','mono'],['segments','domains','mono'],['reference','segments','domains','mono']]){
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
  if(opt.press===3)$('ribbonStyle').value=ribbonStyleId(opt);
  else $('stylePreset').value=presetIds.get(styleKey(opt))||'';
}
