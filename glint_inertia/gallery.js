// Each residue lists a colour group followed by element and XYZ in 0.001 Å.
// Build a display model using the same centres and radii as a PDB import.
function readReference(entry){
  const atoms=[];
  entry.rows.forEach((row,res)=>{
    for(let i=1;i<row.length;i+=4){
      const element=row[i],xyz=[row[i+1]*.001,row[i+2]*.001,row[i+3]*.001];
      atoms.push({xyz,element,radius:radii.get(element)||1.7,res,slot:row[0]});
    }
  });
  const model=centreModel(atoms,[],entry.rows.length);
  model.galleryID=entry.id;
  return model;
}

function frameModel(data,n,extent,view,radius=1){
 // A fixed camera for a full turn. The envelope of each atom's horizontal
 // orbit encloses every intermediate angle, even between animation frames.
 let rad=0,bottom=Infinity,top=-Infinity;
 for(let j=1;j<=n;j++){
   const k=j*16,r=data[k+3]*radius,p=c=>data[k]*view[c]+data[k+1]*view[c+3]+data[k+2]*view[c+6];
   rad=Math.max(rad,Math.hypot(p(0),p(2))+r);
   bottom=Math.min(bottom,p(1)-r);top=Math.max(top,p(1)+r);
 }
 const units=.449/Math.max(rad,(top-bottom)*.5);
 return {view,zoom:units*extent/.417,x:0,y:-.5*(top+bottom)*units,pitch:0,yaw:0};
}


// Both the plugin and standalone HTML use a single renderer and one camera.
// Palette banks follow the user between structures. A source change does
// not alter the selection or coordinates in PyMOL.
let collection=[],molecules=[],initialScene,imported,reference=null,grouping='segments',galleryMode='reference';
function galleryProfile(n){
  const values=printProfile(n);
  for(const k of [...keys,'lighting'])delete values[k];
  return values;
}
let sceneDetail=null,previousProfile=null;
function fitGallery(count,first){
  const next=galleryProfile(count);
  if(first){
    sceneDetail=Object.fromEntries([...Object.keys(next),'period'].map(k=>[k,opt[k]]));
    opt.period=8;
  }
  // Update size-dependent defaults without discarding edited sliders.
  for(const [k,v] of Object.entries(next)){
    if(first||opt[k]===previousProfile?.[k])opt[k]=v;
  }
  previousProfile=next;
}
function sources(){
  const select=$('protein'),previous=select.value;
  select.replaceChildren();
  if(initialScene)select.append(new Option(initialScene.name,'initial'));
  if(imported)select.append(new Option(imported.name,'file'));
  const group=document.createElement('optgroup');
  group.label=tr('Proteins','Белки')+' · '+collection.length;
  for(const [i,p] of collection.entries()){
    group.append(new Option(String(i+1).padStart(2,'0')+' · '+p.id+' · '+galleryName(p.name),String(i)));
  }
  if(molecules.length){
    const small=document.createElement('optgroup');
    small.label=tr('Small molecules','Малые молекулы')+' · '+molecules.length;
    molecules.forEach((m,i)=>small.append(new Option(moleculeName(m.name)+' · '+formulaText(m.formula),'mol'+i)));
    select.append(small);
  }
  if(collection.length)select.append(group);
  if(previous)select.value=previous;
  const count=collection.length+molecules.length;
  $('prev').hidden=$('next').hidden=!count;
  $('sourceLabel').textContent=count?tr('Gallery','Галерея')+' · '+count:tr('Source','Источник');
  $('sources').hidden=!count&&!(initialScene&&imported);
}
function formulaText(formula){
  return formula.replace(/\d/g,n=>'₀₁₂₃₄₅₆₇₈₉'[n]);
}
let moleculeMode='element';
function pickSource(value,saved=null){
  const source=value==='file'?imported:value==='initial'?initialScene:
    value.startsWith('mol')?moleculeScene(molecules[+value.slice(3)]):null;
  const data=source?.print?null:source;
  if(data)prepareMolecule(data);
  const wasSmall=!!scene?.small,small=!!data?.small;
  const resume=playing;
  pause();
  if(reference)galleryMode=opt.mode;
  else if(scene&&!wasSmall)grouping=opt.mode;
  if(wasSmall)moleculeMode=opt.mode;
  if(saved){
    opt=saved.options;
    $('layout').value=saved.layout;
    $('track').value=saved.track;
  }
  if(data){
    if(!saved&&!opt.profiles){
      if(reference&&sceneDetail)Object.assign(opt,sceneDetail);
      opt.mode=small?moleculeMode:grouping;
    }
    reference=null;
    setScene(data,!!saved);
  }else{
    const entry=source?.print||collection[Number(value)];
    if(!entry)return;
    const first=!reference;
    reference=entry;
    scene={name:entry.id+' · '+entry.name,view:entry.view};
    model=readReference(entry);
    if(saved){
      sceneDetail=null;
      previousProfile=galleryProfile(model.atoms.length);
    }else if(!opt.profiles){
      opt.mode=galleryMode;
      fitGallery(model.atoms.length,first);
    }
    updateGrouping(false);
    reload();sync();resetView();
  }
  $('protein').value=value;
  if(saved?.camera){
    const {fit,...camera}=saved.camera;
    Object.assign(pose,camera);
    if(reference&&fit)Object.assign(renderer.fit,fit);
  }
  if(resume&&!saved)start();
}
function stepSource(step){
  const value=$('protein').value;
  if(molecules.length&&(value.startsWith('mol')||!collection.length)){
    const index=value.startsWith('mol')?+value.slice(3):step>0?-1:0;
    pickSource('mol'+((index+step+molecules.length)%molecules.length));return;
  }
  if(!collection.length)return;
  const index=reference&&value!=='file'?Number(value):step>0?-1:0;
  pickSource(String((index+step+collection.length)%collection.length));
}
function updateGrouping(hasPyMOL){
  for(const item of $('mode').options){
    item.disabled=item.value==='pymol'?!hasPyMOL:item.value==='reference'?!reference:
      item.value==='chains'?!!(reference||scene.small):item.value==='segments'&&!!scene.small;
  }
  $('structure').hidden=!!reference||!!scene.small;
  if(opt.profiles){
    const modes=availableModes();
    for(const row of [opt,...opt.profiles])resolveMode(row,row,modes);
  }
  if($('mode').querySelector('[value="'+opt.mode+'"]').disabled)opt.mode=reference?'reference':scene.small?'element':'segments';
}
function mountSources(){
  molecules=JSON.parse($('molecules').textContent);
  collection=JSON.parse($('library').textContent);
  const data=JSON.parse($('data').textContent);
  initialScene=data?.pdb?{...parsePDB(data.pdb,data.name),view:data.view}:data;
  sources();
  $('protein').onchange=e=>pickSource(e.target.value);
  $('prev').onclick=()=>stepSource(-1);$('next').onclick=()=>stepSource(1);
  $('layout').onchange=()=>{
    const leavingRibbon=opt.press===3&&$('layout').value!=='single';
    if(leavingRibbon||($('layout').value!=='single'&&!opt.press))setFinish(opt,1);
    if($('layout').value==='light')opt.autoML=true;
    if(leavingRibbon)reload();else refreshModel();
    sync();
  };
  for(const i of [0,1])$('pane'+i).onclick=()=>choosePress(i+1);
  $('angle').oninput=e=>{
    if(!pose)return;
    pause();response.clear();pose.yaw=+e.target.value*TAU/360;wake();
  };
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.target.closest('button,input,select,summary,dialog')||$('download').open)return;
    if(e.key==='ArrowRight')stepSource(1);
    if(e.key==='ArrowLeft')stepSource(-1);
  });
  if(initialScene)pickSource('initial');
  else if(collection.length){
    opt.press=1;$('layout').value='duet';pickSource('0');
    if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)start();
  }else if(molecules.length)pickSource('mol0');
  else updateCaption();
}
function paneOptions(o,layout){
  if(layout==='duet')return [forPress(o,1),forPress(o,2)];
  const current=forPress(o);
  if(layout==='light')return [{...current,autoML:false},current];
  return [current];
}
function layoutLabels(){
  const layout=$('layout').value,dual=layout!=='single';
  $('canvas').hidden=dual;$('pair').hidden=!dual;
  $('stage').classList.toggle('dual',dual);
  if(!dual)return;
  for(const [i,o] of paneOptions(opt,layout).entries()){
    const name=o.press===1?'Riso':'Raster · '+$('rasterLight').options[2-o.rasterLight].text;
    const label=layout!=='light'?name:i===0||!o.autoML?
      tr('No correction','Без коррекции'):tr('Correction','Коррекция')+' '+$('lightingVal').value;
    const button=$('pane'+i);
    button.textContent=label;button.disabled=layout==='light';
    button.setAttribute('aria-pressed',String(layout==='duet'&&o.press===opt.press));
    $(i?'right':'left').setAttribute('aria-label',label);
  }
}
function drawStage(moving){
  const layout=$('layout').value,options=paneOptions(opt,layout);
  const c=$('viewport'),w=c.clientWidth,h=c.clientHeight;
  const angle=pose.yaw===TAU?360:((pose.yaw*360/TAU)%360+360)%360;
  $('angle').value=angle;$('degrees').value=Math.round(angle)+'°';
  if(layout==='single'){
    const ratio=Math.min(2,Math.max(moving?1:1.55,devicePixelRatio),(moving?1100:1750)/Math.max(w,h));
    renderer.resize(Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio)));
    renderer.draw(pose,options[0]);return;
  }
  const pair=$('pair'),style=getComputedStyle(pair);
  const side=Math.max(1,Math.floor(Math.min((pair.clientWidth-2*parseFloat(style.paddingLeft)-parseFloat(style.columnGap))/2,
      pair.clientHeight-parseFloat(style.paddingTop)-44)));
  pair.style.setProperty('--side',side+'px');
  const size=Math.max(128,Math.min(moving?732:1350,Math.round(side*Math.min(2,devicePixelRatio))));
  renderer.resize(size,size);
  for(const [i,o] of options.entries()){
    const pad=$(i?'right':'left');
    if(pad.width!==size||pad.height!==size){pad.width=size;pad.height=size;}
    renderer.draw(pose,o);
    pad.getContext('2d',{alpha:false}).drawImage(renderer.canvas,0,0);
  }
}
