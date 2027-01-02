const controls={
  'Rendering':[
    ['radius','Atom radius',.6,1.5,.01,1],
    ['line','Contour',0,2,.05,1],
    ['ghost','Fine lines',0,1.6,.05,1],
    ['relief','Relief',0,1.6,.05,1],
    ['contrast','Contrast',.35,1.6,.05,1],
    ['flow','Colour blending',0,1,.01,.92]
  ],
  'Texture':[
    ['pixel','Cell size',1,16,1,4],
    ['strength','Pixelation',0,1,.01,.88],
    ['squares','Square density',0,2,.05,1],
    ['size','Square size',.45,1.65,.05,1]
  ],
  'Inertia':[
    ['gain','Response',0,2,.05,1],
    ['grid','Grid lag',0,1.6,.05,1],
    ['strain','Compression',0,1.6,.05,1],
    ['dye','Dye lag',0,1.6,.05,1],
    ['fine','Line lag',0,1.6,.05,1],
    ['period','Loop, s',4,18,1,10]
  ]
};
const numeric=Object.values(controls).flat();
const flags=['hetero','water','hydrogen'];
const defaults=()=>({
  ...Object.fromEntries(numeric.map(([k,,,,,v])=>[k,v])),
  graphic:.57,moleculeGraphic:.73,facets:.26,partition:0,ligands:'copper',...finishDefaults(),mode:'segments',palettes:readPalettes({}),
  water:false,hydrogen:false,hetero:true,spaceFill:false,smallHydrogen:'auto',atomColours:'style'
});
let opt=defaults(),scene,model,renderer,pose;
let playing=false,drag=null,panMode=false,rendering=false;
let activeTrack,started=0,basePose,alertTimer,stopTimer,pending=0,previousTime=0;
const clock=()=>performance.now()*.001;
const response=new Inertia();
let lastWarning='';
function warn(error){
  clearTimeout(alertTimer);
  lastWarning=error.message||String(error);
  $('alert').textContent=errorText(lastWarning);
  $('alert').hidden=false;
  alertTimer=setTimeout(()=>$('alert').hidden=true,7500);
}
function download(blob,name){
  const a=document.createElement('a'),url=URL.createObjectURL(blob);
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),40000);
}
function optionList(select,names){
  select.replaceChildren(...names.map(name=>new Option(name,name)));
}
const finishes=['fxOriginal','fxRiso','fxRaster','fxRibbon','fxTempera'];
const finishLimits={pressMix:[0,1],pressInk:[0,1],pressDots:[.45,2],lighting:[0,1]};
function readFinish(s){
  const next=finishDefaults();
  if([0,1,2,3,4].includes(s.press))next.press=s.press;
  if([0,1,2].includes(s.rasterLight))next.rasterLight=s.rasterLight;
  if(typeof s.autoML==='boolean')next.autoML=s.autoML;
  for(const [key,[lo,hi]] of Object.entries(finishLimits)){
    if(Number.isFinite(s[key]))next[key]=Math.max(lo,Math.min(hi,s[key]));
  }
  return next;
}
function syncElementKey(){
  const key=$('elementKey'),mode=model?.elementPalette;
  key.hidden=!mode;
  if(!mode)return;
  const pair=mode==='balance'&&$('layout').value==='duet';
  const visible=new Set(model.atoms.map(a=>a.element));
  const signature=[mode,opt.press,pair,...visible].join('/');
  if(key.dataset.palette===signature)return;
  key.dataset.palette=signature;
  key.replaceChildren();
  for(const el of [...visible].sort((a,b)=>cpkIndex(a)-cpkIndex(b))){
    const chip=document.createElement('span'),slot=cpkIndex(el);
    chip.textContent=el[0]+el.slice(1).toLowerCase();
    const colour=pair?'linear-gradient(90deg,'+balancePalettes[1][slot]+' 50%,'+balancePalettes[2][slot]+' 50%)':
      elementPalette(mode,opt.press)[slot];
    chip.style.setProperty('--atom',colour);
    key.append(chip);
  }
}
function updateFinishLabels(){
  $('ligands').previousElementSibling.textContent=model?.small?tr('Accents','Акценты'):tr('Ligands & ions','Лиганды и ионы');
  if(model?.small){
    $('showH').firstElementChild.textContent=$('showH').disabled?tr('None in file','Нет в файле'):
      showHydrogens(scene,'auto')?tr('Auto · shown','Авто · виден'):tr('Auto · hidden','Авто · скрыт');
  }
  $('params').lastElementChild.querySelector('summary').textContent=opt.press===3?
    tr('Motion','Движение'):tr('Inertia','Инерция');
}
function syncFinish(){
  syncElementKey();
  finishes.forEach((id,i)=>$(id).setAttribute('aria-pressed',String(i===opt.press)));
  const ribbon=opt.press===3;
  document.querySelector('aside').classList.toggle('ribbon',ribbon);
  $('ribbonOptions').hidden=!ribbon;
  const tempera=opt.press===4;
  document.querySelector('aside').classList.toggle('tempera',tempera);
  $('temperaOptions').hidden=!tempera;
  const small=!!model?.small;
  $('temperaNote').hidden=small;
  $('pigmentII').hidden=!small;
  $('partition').parentElement.hidden=small;
  $('facets').parentElement.hidden=!small;
  $('facets').value=Math.round(opt.facets*100);
  $('facetsVal').value=$('facets').value+'%';
  $('graphic').value=Math.round((small?opt.moleculeGraphic:opt.graphic)*100);
  $('graphicVal').value=$('graphic').value+'%';
  $('partition').value=opt.partition;
  $('partitionVal').value=(opt.partition>0?'+':'')+opt.partition;
  $('moleculeOptions').hidden=!small;
  document.querySelector('aside').classList.toggle('byElement',!!model?.elementPalette);
  $('atomColours').value=opt.atomColours;
  $('showH').value=opt.smallHydrogen;
  $('geometry').value=opt.spaceFill?'fill':'sticks';
  $('ligands').lastElementChild.disabled=small;
  $('ligands').value=small?moleculeAccent(opt):opt.ligands;
  if(small){
    $('showH').disabled=!scene.atoms.some(a=>/^[HD]$/.test(a[3]));
    if($('showH').disabled)$('showH').value='auto';
    $('estimate').hidden=!scene.estimated;
  }
  updateFinishLabels();
  $('finishOptions').hidden=!opt.press||ribbon||tempera;
  $('rasterOptions').hidden=opt.press!==2;
  $('rasterLight').value=String(opt.rasterLight);
  $('matchGallery').disabled=!model;
  $('autoML').checked=opt.autoML;
  $('autoPower').disabled=$('lighting').disabled=!opt.autoML;
  for(const key of Object.keys(finishLimits)){
    const value=Math.round(100*(opt[key] ?? lightStrength(model?.atoms.length??0)));
    $(key).value=String(value);
    $(key+'Val').value=value+'%';
  }
  syncStylePreset();
  layoutLabels();
}
function choosePress(i){
  if(!i||i>=3)$('layout').value='single';
  const refilter=(opt.press===3)!==(i===3);
  setFinish(opt,i);
  if(refilter)reload();else refreshModel();
  sync();
}
function mount(){
  finishes.forEach((id,i)=>$(id).onclick=()=>choosePress(i));
  $('atomColours').onchange=()=>{opt.atomColours=$('atomColours').value;reload();};
  $('geometry').onchange=()=>{
    opt.spaceFill=$('geometry').value==='fill';reload();
  };
  $('showH').onchange=()=>{opt.smallHydrogen=$('showH').value;reload();};
  $('ligands').onchange=()=>{
    opt.ligands=$('ligands').value;
    syncColours();wake();
  };
  $('matchGallery').onclick=()=>{
    if(!model)return;
    const {press}=opt;
    Object.assign(opt,finishDefaults(),galleryProfile(model.atoms.length),{press});
    opt.palettes[press]=readPalette();
    applyOptions();
  };
  $('rasterLight').onchange=e=>{opt.rasterLight=+e.target.value;syncFinish();wake();};
  $('autoML').onchange=e=>{opt.autoML=e.target.checked;syncFinish();wake();};
  $('autoPower').onclick=()=>{opt.lighting=null;syncFinish();wake();};
  for(const key of Object.keys(finishLimits))$(key).oninput=e=>{
    opt[key]=+e.target.value/100;syncColours();wake();
  };
  $('graphic').oninput=e=>{opt[model?.small?'moleculeGraphic':'graphic']=+e.target.value/100;syncFinish();wake();};
  $('facets').oninput=e=>{opt.facets=+e.target.value/100;syncFinish();wake();};
  $('partition').oninput=e=>{opt.partition=+e.target.value;syncFinish();wake();};
  mountPalette();
  mountStylePresets();
  for(const [title,entries] of Object.entries(controls)){
    const section=document.createElement('details'),head=document.createElement('summary');
    head.textContent=title;head.dataset.ru=ruControls[title];section.append(head);section.open=title!=='Inertia';
    const body=document.createElement('div');body.className='body';
    for(const [key,name,min,max,step] of entries){
      const row=document.createElement('div');row.className='slider';
      row.innerHTML='<label for="'+key+'">'+name+'<output id="'+key+'Val"></output></label><input id="'+key+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'">';
      row.querySelector('label').dataset.ru=ruControls[key];
      body.append(row);
      row.querySelector('input').oninput=e=>{
        opt[key]=+e.target.value;
        $(key+'Val').value=e.target.value;
        syncStylePreset();
        if(key==='period'&&playing)start();
        wake();
      };
    }
    section.append(body);$('params').append(section);
  }
  for(const key of flags)$(key).onchange=()=>{
    opt[key]=$(key).checked;
    try{reload();}catch(e){opt[key]=!opt[key];sync();warn(e);}
  };
  $('mode').onchange=()=>{opt.mode=$('mode').value;delete opt.preferredMode;reload();};
  $('reset').onclick=()=>{
    opt=defaults();
    if(reference){
      Object.assign(opt,galleryProfile(model.atoms.length),{mode:'reference',press:1,period:8});
    }else{
      $('layout').value='single';
      if(scene?.small)opt.mode='element';
      if(scene){try{filterAtoms(scene,opt);}catch(e){for(const k of flags)opt[k]=true;}}
    }
    applyOptions();
  };
  mountImport();
  mountSelection();
  $('save').onclick=()=>download(new Blob([JSON.stringify(styleData(opt),null,2)],{type:'application/json'}),'glint-style.json');
  $('load').onclick=()=>$('json').click();
  $('json').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';
    if(!f)return;
    const prev=opt;
    try{
      if(f.size>1e6)throw Error('Preset file exceeds 1 MB.');
      const data=JSON.parse(await f.text());
      if(data?.glint!==1||!data.settings)throw Error('Choose a Glint preset in JSON format.');
      opt=readStyle(data.settings,availableModes());
      if(!opt.press||opt.press>=3)$('layout').value='single';
      applyOptions();
    }catch(error){opt=prev;applyOptions();warn(error instanceof SyntaxError?Error('Choose a Glint preset in JSON format.'):error);}
  };
}
function styleData(o){
  // Keep the active palette at the top level for older studio versions.
  const settings=forPress(o);
  if(o.profiles)settings.profiles=o.profiles.map((profile,i)=>i===o.press?printSettings(o):profile);
  return {glint:1,settings};
}
function readStyle(s,modes,includeProfiles=true){
  const next=defaults();
  Object.assign(next,readFinish(s));
  for(const key of ['graphic','moleculeGraphic','facets']){
    if(Number.isFinite(s[key]))next[key]=Math.min(1,Math.max(0,s[key]));
  }
  // Old styles shared one detail slider. Keep explicitly adjusted values.
  if(!('moleculeGraphic' in s)&&next.graphic!==.57)next.moleculeGraphic=next.graphic;
  if(Number.isFinite(s.partition))next.partition=Math.round(Math.min(100,Math.max(-100,s.partition)));
  next.spaceFill=s.spaceFill===true;
  next.atomColours=atomColourMode(s);
  if(['auto','show','hide','polar'].includes(s.smallHydrogen))next.smallHydrogen=s.smallHydrogen;
  if(['copper','jade','hidden'].includes(s.ligands))next.ligands=s.ligands;
  next.palettes=readPalettes(s);
  for(const [key,,min,max,step] of numeric)if(Number.isFinite(s[key]))next[key]=+Math.max(min,Math.min(max,Math.round(s[key]/step)*step)).toFixed(3);
  if(modes.includes(s.mode))next.mode=s.mode;
  else if(modes.includes('reference'))next.mode='reference';
  else if(!modes.includes('segments'))next.mode='element';
  if(!s.palettes&&['element','pymol'].includes(s.mode))next.press=0;
  for(const key of flags)if(typeof s[key]==='boolean')next[key]=s[key];
  if(includeProfiles&&Array.isArray(s.profiles)&&[3,4,5].includes(s.profiles.length)&&
     s.profiles.every(profile=>profile&&typeof profile==='object')){
    next.profiles=s.profiles.map((profile,i)=>{
      const clean=printSettings(readStyle({...profile,press:i,palettes:[]},modes,false));
      resolveMode(clean,profile,modes);
      return clean;
    });
    while(next.profiles.length<5)next.profiles.push(printSettings(next));
    resolveMode(next,s,modes);
  }
  return next;
}
function sync(){
  for(const [key] of numeric){$(key).value=opt[key];$(key+'Val').value=opt[key];}
  for(const k of flags)$(k).checked=opt[k];
  $('mode').value=opt.mode;syncColours();
}
function applyOptions(){if(scene)reload();sync();}
function refreshModel(){
  if(model)renderer.load(model,opt,$('layout').value==='duet');
  syncColours();wake();
}
function updateCaption(){
  syncSelection();
  if(!model){$('name').textContent=tr('Open a structure','Откройте структуру');return;}
  const builtin=scene!==imported&&scene!==initialScene;
  $('name').textContent=reference?reference.id+' · '+galleryName(reference.name):
    builtin&&model.small?moleculeName(scene.name):scene.name;
  if(scene.pdbID){
    const link=document.createElement('a');
    link.href='https://www.rcsb.org/structure/'+scene.pdbID;
    link.target='_blank';link.rel='noopener noreferrer';
    link.textContent=scene.name;
    link.title=scene.title||tr('View entry at RCSB PDB','Открыть запись в RCSB PDB');
    $('name').replaceChildren(link);
  }
  const atoms=quantity(model.atoms.length,'atom','atoms',['атом','атома','атомов']);
  if(model.small){
    const bonds=quantity(model.bonds.length,'bond','bonds',['связь','связи','связей']);
    $('meta').textContent=(scene.formula?formulaText(scene.formula)+' · ':'')+
      tr(atoms+' shown',atoms+' на экране')+' · '+bonds;
  }else{
    const info=reference?tr('Gallery','Галерея'):quantity(model.chains.length,'chain','chains',['цепь','цепи','цепей']);
    $('meta').textContent=atoms+' · '+info+(scene.state?' · '+tr('State ','Состояние ')+scene.state:'');
  }
  if(scene.modelNumber)$('meta').textContent+=' · '+tr('Model ','Модель ')+scene.modelNumber;
  if(scene.selection)$('meta').textContent+=' · '+partsLabel(scene.selection);
}
function reload(){
  if(!scene)return;
  if(!reference)model=filterAtoms(scene,opt.press===3&&!scene.small?{hetero:true}:opt);
  const old=$('chain').value;
  optionList($('chain'),model.chains);if(model.chains.includes(old))$('chain').value=old;
  updateCaption();
  refreshModel();
}
function validateScene(input){
  if(!input.atoms.length||input.atoms.length>LIMIT)throw Error('Invalid atom count.');
  if(!input.atoms.every(a=>a.slice(0,3).every(x=>Number.isFinite(x)&&Math.abs(x)<1e7)))throw Error('Invalid coordinates.');
}
function setScene(input,restoring=false){
  validateScene(input);
  pause();
  if(!restoring)try{filterAtoms(input,opt);}catch(e){for(const k of flags)opt[k]=true;}
  scene=input;
  const colours=new Set();
  for(const row of scene.atoms)if(row[11])colours.add(hex(row[11].map(v=>v/255)));
  optionList($('original'),[...colours]);
  updateGrouping(colours.size>0);
  reload();sync();resetView();
}
function resetView(){
  if(!scene)return;
  pause();response.clear();
  pose={view:scene.view||identity,x:0,y:0,yaw:0,pitch:0,zoom:1,lag:response.sample(0)};
  if(reference){
    renderer.fit=frameModel(renderer.cloud,model.atoms.length,model.extent,scene.view,opt.radius);
    Object.assign(pose,renderer.fit);
  }
  wake();
}
function lag(engine,t){
  const parts=engine.sample(t,opt.gain);
  return parts.map((v,k)=>v.map(x=>x*[opt.grid,opt.dye,opt.fine,1][k]));
}
function frameAt(base,t,kind,engine){
  const a=motion(t,kind,opt.period);
  engine.update(t,a.v);
  const pan=kind==='shift';
  return {...base, yaw:base.yaw+a.yaw,x:base.x+a.x,zoom:base.zoom*(pan?.69:1),lag:lag(engine,t)};
}
function updatePlayLabel(){
  const label=playing?tr('Pause','Пауза'):tr('Play','Пуск');
  $('play').querySelector('span').textContent=label;
  $('play').setAttribute('aria-label',label);
}
function start(){
  if(!pose)return;
  if(!playing)basePose={...pose};
  activeTrack=$('track').value;playing=true;started=clock();previousTime=-1;response.clear();
  updatePlayLabel();
  $('play').querySelector('path').setAttribute('d','M6 4h4v16H6z M14 4h4v16h-4z');
  wake();
}
function pause(){
  if(!playing)return;
  playing=false;
  if(activeTrack==='shift')pose={...basePose};
  response.clear();
  updatePlayLabel();
  $('play').querySelector('path').setAttribute('d','M7 4L20 12 7 20Z');
  wake();
}
function wake(){if(!pending&&!rendering)pending=requestAnimationFrame(tick);}
function tick(){
  pending=0;
  if(!model || rendering)return;
  const t=clock();
  if(playing){
    const time=(t-started)%opt.period;
    if(time<previousTime)response.clear();
    previousTime=time;
    pose=frameAt(basePose,time,$('track').value,response);
  }else pose.lag=lag(response,t);
  $('stage').classList.toggle('closeup',pose.zoom>1.22 || Math.abs(pose.x)>.25 || Math.abs(pose.y)>.25);
  drawStage(playing||drag);
  if(opt.press===3){
    const {body,total}=renderer.ribbon;
    const note=model.small?tr('Voxel model','Воксельная модель')+' · '+
      (model.elementPalette==='cpk'?'CPK':model.elementPalette==='balance'?tr('Balance','Баланс'):tr('element groups','группы элементов')):
      !body?tr('Select residues with Cα atoms to draw the ribbon.','Для построения ленты выберите остатки с атомами Cα.'):
      total===body?tr('No ligands or ions in this selection.','В выделении нет лигандов и ионов.'):
      tr('Ligands are schematic. Some side groups are hidden.','Лиганды показаны схематично. Часть боковых групп скрыта.');
    if($('ribbonNote').textContent!==note)$('ribbonNote').textContent=note;
  }
  $('zoom').textContent=Math.round(100*pose.zoom)+'%';
  if(playing||response.events.length)wake();
}
function zoom(f){
  if(!pose)return;
  pause();pose.zoom=Math.min(18,Math.max(.15,pose.zoom*f));wake();
}
function controlsForCanvas(){
  const c=$('viewport');
  $('fit').onclick=resetView;$('in').onclick=()=>zoom(1.25);$('out').onclick=()=>zoom(.8);
  $('play').onclick=()=>playing?pause():start();
  $('track').onchange=()=>{if(playing)start();};
  $('drag').onclick=()=>{$('drag').setAttribute('aria-pressed',String(panMode=!panMode));};
  c.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0012));};
  c.oncontextmenu=e=>e.preventDefault();
  c.ondblclick=e=>{if(!e.target.closest('button'))resetView();};
  c.onpointerdown=e=>{
    if(!pose||drag||e.target.closest('button'))return;
    pause();c.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:clock(),pan:e.shiftKey||e.button!==0||panMode};
  };
  function stop(){
    clearTimeout(stopTimer);
    response.update(clock(),[0,0,0,0]);wake();
  }
  c.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const s=Math.min(c.clientWidth,c.clientHeight);
    const dx=(e.clientX-drag.x)/s,dy=(drag.y-e.clientY)/s;
    const now=clock(),dt=Math.max(.006,now-drag.t);
    Object.assign(drag,{x:e.clientX,y:e.clientY,t:now});
    if(drag.pan){pose.x+=dx;pose.y+=dy;}
    else{pose.yaw+=4.2*dx;pose.pitch-=4.2*dy;}
    const v=drag.pan?[0,0,dx*2.7/dt,dy*2.7/dt]:[dx*2.4/dt,-dy*2.4/dt,0,0];
    const smooth=1-Math.exp(-dt/.041);
    response.update(now,v.map((x,k)=>response.v[k]+smooth*(Math.max(-3,Math.min(3,x))-response.v[k])));
    clearTimeout(stopTimer);stopTimer=setTimeout(stop,55);wake();
  };
  c.onlostpointercapture=()=>{drag=null;stop();};
  window.addEventListener('keydown',e=>{
    if(e.code==='Space'&&!$('download').open&&!e.target.closest('button,select,input,summary')){
      e.preventDefault();$('play').click();
    }
  });
  new ResizeObserver(wake).observe(c);
  $('canvas').addEventListener('webglcontextlost',()=>warn(Error('Graphics context lost. Reopen this file to restore the studio.')));
}
// Change presentation only. Never reload the model or restart a running track.
function refreshLanguage(){
  sources();
  updateCaption();
  updatePlayLabel();
  updateFinishLabels();
  translateSwatches();
  updateColourLabels(forPress(opt));
  layoutLabels();
  if(lastWarning)$('alert').textContent=errorText(lastWarning);
  document.dispatchEvent(new Event('glint-language'));
  if(model&&opt.press===3)wake();
}
function init(){
  mount();mountLanguage();translateSwatches();updatePlayLabel();sync();
  renderer=new Renderer($('canvas'));controlsForCanvas();
  mountSources();
  mountScenes();
  exportUI();
  mountComparison();
}
try{init();}catch(e){warn(e);console.error(e);}

function exportUI(){
  const dialog=$('download');
  const gif=()=>$('format').value==='GIF';
  let cancel=false;
  function refresh(){
    optionList($('res'),gif()?[320,448,640,800]:[768,1024,1600,2048,3072,4096]);
    $('res').value=gif()?'448':'1600';
    $('movie').hidden=!gif();$('alphaLine').hidden=gif();
    $('render').textContent=tr('Save ','Сохранить ')+$('format').value;
    $('time').textContent=$('track').selectedOptions[0].text+' · '+tr(opt.period+' s loop','цикл '+opt.period+' с');
    $('status').textContent='';
  }
  $('format').onchange=refresh;
  $('export').onclick=()=>{
    if(!pose){warn(Error('Open a structure first.'));return;}
    $('exportTitle').textContent=tr('Export ','Экспорт · ')+['Glint','Riso','Raster','Ribbon',tr('Tempera','Темпера')][opt.press];
    pause();refresh();dialog.showModal();
  };
  dialog.addEventListener('cancel',e=>{if(rendering){e.preventDefault();cancel=true;}});
  $('close').onclick=e=>{if(rendering){e.preventDefault();cancel=true;}};
  $('render').onclick=async()=>{
    if(rendering){cancel=true;return;}
    rendering=true;cancel=false;
    const controls=[...dialog.querySelectorAll('select,input')];
    controls.forEach(n=>n.disabled=true);
    const sel=scene.selection;
    const suffix=sel?(sel.assembly?'-assembly'+sel.assembly:'')+
      (sel.names.length<sel.total?'-chains-'+sel.names.join('-'):''):'';
    const name=(scene.name+suffix).replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,64)+'-glint'+['','-riso','-raster','-04-ribbon','-05-tempera'][activePress(opt)];
    const o=forPress(opt);
    const ratio=$('shape').value==='screen'?($('layout').value==='single'?$('viewport').clientWidth/$('viewport').clientHeight:1):+$('shape').value;
    const L=+$('res').value,w=Math.max(1,Math.round(L*Math.min(ratio,1))),h=Math.max(1,Math.round(L/Math.max(ratio,1)));
    const zero=new Inertia().sample(0);
    $('render').textContent=tr('Cancel','Отмена');
    const step=async text=>{
      $('status').textContent=text;
      await new Promise(resolve=>setTimeout(resolve,0));
      if(cancel)throw Error('Cancelled');
    };
    try{
      await step(tr('Preparing…','Подготовка…'));
      renderer.resize(gif()?w*2:w,gif()?h*2:h);
      if(!gif()){
        renderer.draw({...pose,lag:zero},o,$('alpha').checked);
        const blob=await new Promise(r=>renderer.canvas.toBlob(r,'image/png'));
        if(!blob)throw Error('PNG encoding failed.');
        if(!cancel)download(blob,name+'.png');
      }else{
        const fps=+$('fps').value,n=opt.period*fps,kind=$('track').value;
        const exact=[...keys,...Object.values(paletteFields(o.press)).flat()];
        const movie=new GifLoop(w,h,[...new Set(exact.map(k=>swatch(o,k)))]);
        for(let i=0;i<6;i++){
          await step(tr('Palette ','Палитра ')+(i+1)+' / 6');
          renderer.draw(frameAt(pose,i*opt.period/6,kind,new Inertia()),o);
          movie.observe(halfSize(renderer.pixels(),w,h));
        }
        movie.prepare();
        const engine=new Inertia();
        for(let i=0;i<n;i++){
          await step(tr('Frame ','Кадр ')+(i+1)+' / '+n);
          if(i)for(let j=1;j<5;j++){
            const t=(i-1+j/5)/fps;
            engine.update(t,motion(t,kind,opt.period).v);
          }
          renderer.draw(frameAt(pose,i/fps,kind,engine),o);
          movie.add(halfSize(renderer.pixels(),w,h),Math.round((i+1)*100/fps)-Math.round(i*100/fps));
        }
        download(movie.finish(),name+'.gif');
      }
    }catch(error){if(!cancel)warn(error);}
    finally{
      controls.forEach(n=>n.disabled=false);
      dialog.close();rendering=false;wake();
    }
  };
}
