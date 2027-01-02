// The transition colours for the Reef palette used in the two print finishes.
// Other pigments fade towards a lighter version of the user's chosen colour.
const reef = ['#e0b57c','#d85b35','#24786f'];
const transition = ['#ffdb98','#f78961','#49aca0'];
function transitionColour(key,i){
  return key.toLowerCase()===reef[i]?rgb(transition[i]):rgb(key).map(v=>v+.36*(1-v));
}

const sets={
  'Glint Pixel':['#e0b57c','#d85b35','#24786f','#211c17','#ffbf43','#fbf8ef'],
  'Indigo':['#d0cded','#515eb1','#e68360','#13172c','#efbe4b','#f2f1f8'],
  'Jade':['#dbdbad','#87ba88','#195758','#102929','#ffb673','#f4f4e9'],
  'Oxide':['#d1a493','#ae4240','#444e70','#231f29','#fbc796','#f5ede6'],
  'Night print':['#ebc789','#c47584','#439a9f','#211c33','#ffe798','#142328'],
  'Graphite':['#d8d6cc','#999994','#565e5e','#181a18','#d8cc99','#faf9f4']
};
// Seam, positive pigment, negative pigment, key, accent, paper.
const pigments={
  'Vermilion · Teal':['#f9bd5e','#dd3220','#087571','#10231f','#ffac38','#f8f0dd'],
  'Rose · Indigo':['#ffac80','#eb426a','#3939a0','#231e49','#ffa538','#fff2e4'],
  'Saffron · Cobalt':['#ede8cc','#ee9214','#1547b7','#13244c','#e94a29','#edefee'],
  'Quince · Pine':['#ffd692','#db991d','#28563e','#162f23','#e86127','#f4f0d7'],
  'Jade · Plum':['#ffc372','#46b997','#833b74','#241b37','#ff805d','#eae6ed'],
  'Chalk · Graphite':['#bac0bb','#d8cdbc','#454c55','#181a20','#e44a27','#f2f0eb']
};
const labels={sand:'I',coral:'II',teal:'III',ink:'Outline',gold:'Foil',paper:'Paper'};
const keys=Object.keys(labels);

// Store only explicit overrides. Keep the original shader's precision until
// the user edits a swatch, including the fractional values between 8-bit codes.
const stock={
  cream:[1,.945,.812], shadeTint:[.52,.46,.44], warmth:[.05,.024,0],
  risoA:[.108,.203,.70], risoB:[1,.165,.485], risoSheet:[.978,.947,.877],
  screenA:[.21,.105,.03], screenB:[.01,.21,.115],
  keyInk:rgb('#131f2b'), rasterSheet:rgb('#f5c152'), disc:rgb('#ffe4a0'),
  litPaper:rgb('#fdf4cc'), glossTint:[1,.815,.32], glossCore:[1,.982,.866]
};
const fades=['fade0','fade1','fade2'];
const isHex=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s);
function readMap(input){
  const out=Object.create(null);
  for(const [k,v] of Object.entries(input||{}))if(isHex(v))out[k]=v.toLowerCase();
  return out;
}
function readPalette(s,press=0){
  const o=s&&typeof s==='object'?s:{};
  const colours=Object.fromEntries(keys.map((k,i)=>[k,isHex(o[k])?o[k].toLowerCase():(press===4?pigments['Vermilion · Teal']:press===3?Ribbon.ocean:sets['Glint Pixel'])[i]]));
  const paint={};
  for(const k of [...Object.keys(stock),...Object.keys(Ribbon.fields),...fades,'background']){
    if(isHex(o.paint?.[k]))paint[k]=o.paint[k].toLowerCase();
  }
  return {...colours,paint,showDisc:o.showDisc!==false,showGrain:o.showGrain!==false,
          overrides:readMap(o.overrides),remap:readMap(o.remap)};
}
function readPalettes(s){
  // Legacy styles use one flat palette. Each finish gets an independent copy.
  return [0,1,2,3,4].map(i=>readPalette(s.palettes?.[i]??(i>=3?null:s),i));
}
function forPress(o,press=o.press){
  const saved=press===o.press?null:o.profiles?.[press];
  return {...o,...saved,...o.palettes[press],press};
}
function transitionRGB(o,i){
  const key=o[keys[i]];
  if(!o.press)return rgb(o[keys[(i+1)%3]]);
  return transitionColour(key,i);
}
// The molecule sits on the dark half of the Raster print. The ink swatch
// remains gold. A saved stock or background takes precedence on either side.
function darkStock(o,small){
  return small&&o.press===2&&o.atomColours==='style'&&!o.paint.rasterSheet&&!o.paint.background;
}
function paperRGB(o,small=false){
  if(o.paint.background)return rgb(o.paint.background);
  if(o.press===3)return rgb('#f8f7f3');
  const p=rgb(o.paper);
  if(!o.press||o.press===4)return p;
  const sheet=o.press===1?'risoSheet':'rasterSheet';
  const base=darkStock(o,small)?rgb('#152635'):o.paint[sheet]?rgb(o.paint[sheet]):stock[sheet];
  const amount=o.pressInk*o.pressMix;
  const coverage=o.press===2?amount*(2-amount):amount;
  return p.map((v,i)=>v+(base[i]-v)*coverage);
}
function swatch(o,k,small=false){
  if(k==='background')return hex(paperRGB(o,small));
  if(keys.includes(k))return o[k];
  if(o.paint[k])return o.paint[k];
  if(k==='disc'&&darkStock(o,small))return '#203a4b';
  if(Ribbon.fields[k])return Ribbon.fields[k];
  if(fades.includes(k))return hex(transitionRGB(o,fades.indexOf(k)));
  return hex(stock[k]);
}
function applyColours(gl,u,o,small=false){
  const paint=o.paint;
  for(const k of keys)gl.uniform3fv(u[k],rgb(o[k]));
  for(const k of Object.keys(stock))gl.uniform3fv(u[k],paint[k]?rgb(paint[k]):stock[k]);
  if(darkStock(o,small)&&!paint.disc)gl.uniform3fv(u.disc,rgb(swatch(o,'disc',small)));
  gl.uniform1i(u.customRaster,['keyInk','rasterSheet','litPaper'].some(k=>paint[k]&&paint[k]!==hex(stock[k])));
  gl.uniform3fv(u.background,paperRGB(o,small));
  gl.uniform1i(u.customBackground,!!paint.background);
  gl.uniform1i(u.customDisc,!!paint.disc);
  gl.uniform1i(u.showDisc,o.showDisc);
  gl.uniform1i(u.showGrain,o.showGrain);
  gl.uniform3iv(u.fadeOverride,fades.map(k=>+!!paint[k]));
  for(const [i,k] of fades.entries()){
    const fade=paint[k]?rgb(paint[k]):transitionRGB(o,i);
    gl.uniform3fv(u[k],fade);
    if(o.press){
      gl.uniform3fv(u['lab'+i],okLab(rgb(o[keys[i]])));
      gl.uniform4fv(u['pearl'+i],[...okLab(fade),.72]);
    }
  }
}

const paintLabels={
  background:'Background',disc:'Circle',cream:'Highlights',shadeTint:'Shadows',warmth:'Warmth',
  fade0:'I',fade1:'II',fade2:'III',glossTint:'Glint',glossCore:'Glint core',
  risoA:'Ink A',risoB:'Ink B',risoSheet:'Stock',screenA:'Screen A',screenB:'Screen B',
  keyInk:'Dot ink',rasterSheet:'Stock',litPaper:'Light paper'
};
for(const style of ['copper','jade'])Ribbon.metalFields(style).forEach((k,i)=>paintLabels[k]='Rim '+(i+1));
Ribbon.amberFields.forEach((k,i)=>paintLabels[k]='Metal '+(i+1));
function paletteFields(press){
  if(press===4)return {backdrop:['background']};
  if(press===3)return {backdrop:['background'],metalRamp:Object.keys(Ribbon.fields)};
  return {
    printInks:[[],['risoA','risoB','risoSheet'],['keyInk','rasterSheet','litPaper']][press],
    backdrop:press===2?['background','disc']:['background'],
    transitions:fades,
    details:['cream','shadeTint','warmth',...(press?['glossTint','glossCore']:[]),
             ...(press===1?['screenA','screenB']:[])]
  };
}
function mountSwatch(group,k,title){
  const base=keys.includes(k);
  const label=document.createElement(base?'label':'div'),c=document.createElement('input');
  label.className='swatch';
  c.type='color';c.id=k;c.title=title;c.setAttribute('aria-label',title);
  label.append(c,title);$(group).append(label);
  function edit(value){
    const row=opt.palettes[opt.press];
    if(base)row[k]=value;
    else row.paint[k]=value;
    syncColours();wake();
  }
  c.oninput=()=>edit(c.value);
  if(!base){
    const input=document.createElement('input');
    input.type='text';input.id=k+'Hex';input.maxLength=7;
    input.pattern='#?[a-fA-F0-9]{6}';input.spellcheck=false;
    input.setAttribute('aria-label',title+' hex');
    input.onfocus=()=>input.select();
    input.onchange=()=>{
      const v='#'+input.value.trim().replace(/^#/,'').toLowerCase();
      if(isHex(v))edit(v);
      input.value=c.value;
    };
    input.onkeydown=e=>{
      if(e.key==='Escape')input.value=c.value;
      if(e.key==='Escape'||e.key==='Enter'){e.preventDefault();input.blur();}
    };
    label.append(input);
  }
}
function mountPalette(){
  optionList($('pigments'),[...Object.keys(pigments),'Custom']);
  for(const item of $('pigments').options)item.dataset.ru=ruColours[item.value];
  $('pigments').lastElementChild.disabled=true;
  $('pigments').onchange=()=>{
    keys.forEach((key,i)=>opt.palettes[4][key]=pigments[$('pigments').value][i]);
    syncColours();wake();
  };
  $('swapPigments').onclick=()=>{
    const row=opt.palettes[4];
    [row.coral,row.teal]=[row.teal,row.coral];
    syncColours();wake();
  };
  optionList($('preset'),[...Object.keys(sets),'Custom']);
  for(const item of $('preset').options)if(ruColours[item.value])item.dataset.ru=ruColours[item.value];
  $('preset').lastElementChild.disabled=true;
  $('preset').onchange=()=>{
    keys.forEach((key,i)=>opt.palettes[opt.press][key]=sets[$('preset').value][i]);
    syncColours();wake();
  };
  for(const key of keys)mountSwatch('palette',key,labels[key]);
  for(const p of [0,1,2,3]){
    for(const [group,list] of Object.entries(paletteFields(p))){
      for(const k of list)if(!$(k))mountSwatch(group,k,paintLabels[k]);
    }
  }
  $('autoFade').onclick=()=>{
    for(const k of fades)delete opt.palettes[opt.press].paint[k];
    syncColours();wake();
  };
  $('autoPaper').onclick=()=>{
    const row=opt.palettes[opt.press];
    delete row.paint.background;delete row.paint.disc;row.showDisc=row.showGrain=true;
    syncColours();wake();
  };
  $('clearPalette').onclick=()=>{
    if(opt.press===3){
      applyRibbonStyle(opt,defaultRibbon);
      syncColours();wake();return;
    }
    opt.palettes[opt.press]=readPalette(null,opt.press);applyOptions();
  };
  for(const k of ['showDisc','showGrain'])$(k).onchange=()=>{
    opt.palettes[opt.press][k]=$(k).checked;syncColours();wake();
  };
  for(const [id,picker,remove,map] of [['chain','chroma','unset','overrides'],['original','replace','undo','remap']]){
    $(id).onchange=syncColours;
    $(picker).oninput=()=>{
      opt.palettes[opt.press][map][$(id).value]=$(picker).value;
      refreshModel();
    };
    $(remove).onclick=()=>{delete opt.palettes[opt.press][map][$(id).value];refreshModel();};
  }
}
function labelSwatch(k,name){
  const input=$(k),label=colourName(name);
  input.nextSibling.data=label;
  input.title=label;
  input.setAttribute('aria-label',label);
  const field=$(k+'Hex');
  if(field)field.setAttribute('aria-label',label+' HEX');
}
function translateSwatches(){
  for(const [k,name] of Object.entries(paintLabels))labelSwatch(k,name);
}
function updateColourLabels(o){
  $('metalOptions').querySelector('summary').textContent=model?.small?
    tr('Accent colours','Акцентные цвета'):tr('Ligand colours','Цвета лигандов');
  keys.forEach((k,i)=>{
    const name=o.press===4?['Seam','A','B','Ink','Accent','Paper'][i]:
      o.press===3?['Deep','Ink','Teal','Leaf','Light','Cream'][i]:
      model?.small&&o.mode==='element'&&i<3?['Other','O','C'][i]:labels[k];
    labelSwatch(k,name);
  });
  $('autoFade').textContent=fades.some(k=>o.paint[k])?tr('Recalculate','Пересчитать'):tr('Auto','Авто');
}
function syncColours(){
  syncFinish();
  const o=forPress(opt);
  for(const k of keys)$(k).value=o[k];
  $('preset').value=Object.keys(sets).find(s=>keys.every((k,i)=>o[k]===sets[s][i]))||'Custom';
  const fields=paletteFields(o.press),visible=Object.values(fields).flat();
  const ribbon=o.press===3;
  if(o.press===4){
    $('pigments').value=Object.keys(pigments).find(s=>keys.every((k,i)=>o[k]===pigments[s][i]))||'Custom';
    for(const node of [$('fxTempera'),$('partition')]){
      node.style.setProperty('--chip1',o.teal);
      node.style.setProperty('--chip2',o.coral);
    }
  }
  $('printInks').hidden=!o.press||ribbon||o.press===4;
  $('metalOptions').hidden=!ribbon||(!model?.small&&o.ligands==='hidden');
  updateColourLabels(o);
  const material=model?.small?moleculeAccent(o):o.ligands;
  if(ribbon)for(const k of Ribbon.metalFields(material==='jade'?'copper':'jade')){
    visible.splice(visible.indexOf(k),1);
  }
  for(const k of Object.keys(paintLabels)){
    $(k).parentNode.hidden=!visible.includes(k);
    if(!visible.includes(k))continue;
    const value=swatch(o,k,model?.small);
    $(k).value=value;
    if(document.activeElement!==$(k+'Hex'))$(k+'Hex').value=value;
  }
  $('paperOptions').hidden=o.press!==2;
  for(const k of ['showDisc','showGrain'])$(k).checked=o[k];
  for(const k of ['disc','discHex'])$(k).disabled=!o.showDisc;
  const page=paperRGB(o,model?.small);
  $('stage').style.setProperty('--paper',hex(page));
  $('stage').style.setProperty('--caption',page[0]*.299+page[1]*.587+page[2]*.114>.54?'#302a25':'#fff9ec');
  $('chains').hidden=ribbon||o.press===4||model?.elementPalette||o.mode!=='chains';
  $('imports').hidden=ribbon||o.press===4||model?.elementPalette||o.mode!=='pymol';
  const slot=model?.chainOrder?.indexOf($('chain').value)??$('chain').selectedIndex;
  $('chroma').value=o.overrides[$('chain').value]||o[keys[Math.max(0,slot)%3]];
  const orig=$('original').value;
  $('replace').value=o.remap[orig]||orig||'#000000';
}
