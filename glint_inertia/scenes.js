// A scene stores the unfiltered source once. Rebuild assembly copies on load
// so the user can still change the selection. Never serialize the GPU model.
const sceneVersion=1;
const invalidScene='Choose a valid Glint scene JSON file (version 1).';
const invalidLink='This scene link is invalid or from a newer version.';
const missingParts='The requested assembly or chains are unavailable.';
const sceneFields=['name','view','atoms','bonds','small','estimated','formula','state',
  'entry','title','modelNumber','assemblyData','remark350'];
const fieldsOf=(obj,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(obj,k)).map(k=>[k,obj[k]]));
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const stringValue=v=>typeof v==='string';
function requireScene(ok,message=invalidScene){
  if(!ok)throw Error(message);
}

function sceneSource(){
  if(reference)return {type:'gallery',id:reference.id};
  if(scene.pdbID)return {type:'pdb',id:scene.pdbID};
  if(scene===initialScene&&$('pdbDialog'))return {type:'demo',id:'1EMA'};
  if(scene!==initialScene&&scene!==imported&&scene.small)return {type:'molecule',id:scene.name};
  return {type:'local'};
}

function captureScene(){
  // Colour banks follow the user between files. Drop keys belonging to a
  // previous model before exporting even a local JSON file.
  const allowed=new Set(model.chainOrder||model.chains);
  const pymol=scene.atoms?.some(a=>a[11]);
  const palettes=opt.palettes.map(p=>({...p,
    overrides:Object.fromEntries(Object.entries(p.overrides).filter(([name])=>allowed.has(name))),
    remap:pymol?p.remap:{}
  }));
  const settings={...opt,palettes};
  if(opt.profiles)settings.profiles=styleData(opt).settings.profiles;
  const sel=scene.selection;
  const camera=fieldsOf(pose,['view','yaw','pitch','x','y','zoom']);
  // Ribbon's gallery projection also depends on the last fit, which may
  // predate edits to the atom radius.
  if(reference)camera.fit=fieldsOf(renderer.fit,['y','zoom']);
  return {glintScene:sceneVersion,source:sceneSource(),settings,
    assembly:sel?.assembly||'',chains:sel&&sel.names.length<sel.total?sel.names:null,
    camera,
    layout:$('layout').value,track:$('track').value};
}

function sceneFile(){
  const doc=captureScene();
  doc.structure=reference||fieldsOf(scene,sceneFields);
  const blob=new Blob([JSON.stringify(doc)],{type:'application/json'});
  checkSize(blob.size);
  return blob;
}

function checkView(view){
  requireScene(Array.isArray(view)&&view.length===9&&view.every(Number.isFinite));
  // Validate as a rotation, including the rounding used in PyMOL snapshots.
  try{readOperator([view[0],view[1],view[2],0,view[3],view[4],view[5],0,view[6],view[7],view[8],0]);}
  catch{throw Error(invalidScene);}
}
function readCamera(camera){
  requireScene(record(camera));
  checkView(camera.view);
  for(const k of ['x','y','yaw','pitch','zoom']){
    requireScene(Number.isFinite(camera[k])&&Math.abs(camera[k])<1e6);
  }
  requireScene(camera.zoom>0&&camera.zoom<=100);
  const view=fieldsOf(camera,['view','yaw','pitch','zoom','x','y']);
  if(camera.fit){
    const {zoom,y}=camera.fit;
    requireScene(Number.isFinite(zoom)&&zoom>0&&zoom<=100&&Number.isFinite(y)&&Math.abs(y)<100);
    view.fit={zoom,y};
  }
  return view;
}

function readStructure(raw){
  requireScene(record(raw)&&stringValue(raw.name)&&Array.isArray(raw.atoms));
  const data=fieldsOf(raw,sceneFields);
  checkView(data.view);
  for(const k of ['formula','entry','title','modelNumber'])if(k in data)requireScene(stringValue(data[k]));
  if('state' in data)requireScene(Number.isSafeInteger(data.state)&&data.state>0);
  for(const k of ['small','estimated'])if(k in data)requireScene(typeof data[k]==='boolean');
  requireScene(data.atoms.length<=LIMIT&&data.atoms.every(a=>Array.isArray(a)&&
    (a.length===13||a.length===14)&&a.slice(3,9).every(stringValue)&&[0,1].includes(a[9])&&
    stringValue(a[10])&&stringValue(a[12])&&(a.length===13||stringValue(a[13]))&&
    (a[11]===null||Array.isArray(a[11])&&a[11].length===3&&
      a[11].every(v=>Number.isInteger(v)&&v>=0&&v<=255))));
  validateScene(data);
  if('bonds' in data)requireScene(Array.isArray(data.bonds)&&data.bonds.length<=LIMIT&&
    data.bonds.every(b=>Array.isArray(b)&&b.length===3&&b[0]!==b[1]&&
      b.slice(0,2).every(i=>Number.isInteger(i)&&i>=0&&i<data.atoms.length)&&[1,2,3,4].includes(b[2])));
  if(data.small)requireScene(data.atoms.length<=999&&Array.isArray(data.bonds));
  if('remark350' in data)requireScene(Array.isArray(data.remark350)&&data.remark350.every(stringValue));
  if('assemblyData' in data)for(const k of ['definitions','generators','operators']){
    const rows=data.assemblyData?.[k];
    requireScene(Array.isArray(rows)&&rows.every(r=>record(r)&&Object.values(r).every(stringValue)));
  }
  return data;
}

// Resolve a bundled source by stable ID, never by its position in a menu.
// A file carries coordinates even for editions with no gallery.
function resolveSource(source,raw){
  const {type,id}=source;
  if(type==='gallery'){
    const n=collection.findIndex(p=>p.id===id);
    if(raw===undefined||n>=0&&JSON.stringify(raw)===JSON.stringify(collection[n])){
      requireScene(n>=0,invalidLink);
      return {value:String(n),print:collection[n]};
    }
    requireScene(raw.id===id&&/^[1-9][A-Z0-9]{3}$/.test(id)&&stringValue(raw.name));
    checkView(raw.view);
    let count=0;
    requireScene(Array.isArray(raw.rows)&&raw.rows.length&&raw.rows.every(r=>{
      if(!Array.isArray(r)||r.length<5||r.length%4!==1||![0,1,2].includes(r[0]))return false;
      for(let i=1;i<r.length;i+=4){
        if(!stringValue(r[i])||!r.slice(i+1,i+4).every(v=>Number.isFinite(v)&&Math.abs(v)<1e10))return false;
        count++;
      }
      return count<=LIMIT;
    }));
    return {value:'file',print:fieldsOf(raw,['name','id','rows','view'])};
  }
  if(type==='molecule'||type==='demo'){
    const demo=type==='demo',n=molecules.findIndex(m=>m.name===id);
    const builtin=demo?(id==='1EMA'&&$('pdbDialog')&&initialScene):n>=0&&moleculeScene(molecules[n]);
    if(builtin&&(raw===undefined||JSON.stringify(raw)===JSON.stringify(fieldsOf(builtin,sceneFields)))){
      return {value:demo?'initial':'mol'+n,data:{...builtin,selection:null}};
    }
  }else requireScene(type==='local'||type==='pdb');
  requireScene(raw!==undefined,invalidLink);
  const data=readStructure(raw);
  if(type==='pdb'){
    requireScene(stringValue(id)&&id&&pdbIdentifier(id)===id&&pdbIdentifier(data.entry||'')===id);
    data.pdbID=id;
    data.name='PDB · '+id;
  }
  return {value:'file',data};
}

function restoreScene(doc){
  const {value,data,print}=resolveSource(doc.source,doc.structure);
  const {assembly,chains,layout,track,settings}=doc;
  requireScene(stringValue(assembly)&&(chains===null||Array.isArray(chains)&&chains.length&&chains.every(stringValue)));
  if(data)prepareMolecule(data);
  if(assembly||chains){
    requireScene(data&&!data.small,missingParts);
    const plan=chainPlan(data,assembly);
    requireScene(!chains||chains.every(c=>plan.chains.has(c)),missingParts);
    data.selection=selectChains(plan,new Set(chains||plan.chains.keys()));
  }
  const modes=['element','mono','domains'];
  if(!data?.small)modes.push('segments',print?'reference':'chains');
  if(data?.atoms.some(a=>a[11]))modes.push('pymol');
  requireScene(record(settings)&&modes.includes(settings.mode)&&[0,1,2,3,4].includes(settings.press));
  const options=readStyle(settings,modes);
  // A preset may silently fall back to defaults. A scene must reproduce
  // every explicit control or fail before changing the current view.
  for(const key of Object.keys(defaults())){
    if(key!=='palettes'&&Object.hasOwn(settings,key))requireScene(settings[key]===options[key]);
  }
  requireScene(Array.isArray(settings.palettes)&&settings.palettes.length<=5);
  settings.palettes.forEach((p,i)=>{
    requireScene(record(p));
    const palette=options.palettes[i];
    for(const k of ['showDisc','showGrain'])if(k in p)requireScene(p[k]===palette[k]);
    for(const k of keys)if(k in p)requireScene(isHex(p[k]));
    for(const k of ['paint','overrides','remap']){
      if(k in p)requireScene(record(p[k])&&Object.values(p[k]).every(isHex));
    }
  });
  if('profiles' in settings)requireScene(options.profiles?.length===5&&[4,5].includes(settings.profiles.length));
  requireScene(['turn','steady','shift'].includes(track)&&
    (layout==='single'||['duet','light'].includes(layout)&&[1,2].includes(options.press)));
  const camera=doc.camera===null?null:readCamera(doc.camera);
  // Complete validation, including the filtered atom count, before replacing
  // any menu, scene or renderer state.
  if(data)filterAtoms(data,options.press===3&&!data.small?{hetero:true}:options);
  if(value==='initial')initialScene=data;
  if(value==='file'){
    imported=print?{name:print.id+' · '+print.name,print}:data;
    sources();
  }
  pickSource(value,{options,camera,layout,track});
  $('alert').hidden=true;
}

async function openSceneFile(file){
  checkSize(file.size);
  let doc;
  try{doc=JSON.parse(await file.text());}catch{throw Error(invalidScene);}
  if(doc?.glint===1)throw Error('This is a preset. Use Load preset.');
  requireScene(doc?.glintScene===sceneVersion&&record(doc.source)&&record(doc.structure)&&
    record(doc.camera)&&Array.isArray(doc.settings?.palettes)&&[4,5].includes(doc.settings.palettes.length));
  restoreScene(doc);
}

function mountScenes(){
  const dialog=$('sceneDialog'),file=$('sceneFile'),field=$('sceneURL'),issue=$('sceneError');
  function fail(error){
    issue.textContent=errorText(error.message);
    issue.hidden=false;
  }
  $('sceneMenu').onclick=()=>{
    if(!scene)return warn(Error('Open a structure first.'));
    const current=pose;
    pause();
    pose=current; // Pan normally returns to its starting point on pause.
    issue.hidden=true;
    $('copyStatus').textContent='';
    $('sceneName').textContent=$('name').textContent;
    const doc=captureScene();
    const publicSource=$('pdbDialog')&&doc.source.type!=='local'&&(!reference||collection.includes(reference));
    field.value=publicSource?sceneLink(doc):'';
    $('linkTools').hidden=!field.value;
    $('linkInfo').textContent=!publicSource?
      tr('For a local structure, share the JSON file. Its coordinates stay on this device.',
         'Для локальной структуры передайте файл JSON. Студия никуда не отправляет координаты.'):
      !field.value?tr('This link is too long. Save the scene as JSON.','Ссылка слишком длинная. Сохраните сцену в JSON.'):
      doc.source.type==='pdb'?
      tr('Opening this link downloads the current entry from RCSB PDB.','По ссылке студия загрузит актуальную запись из RCSB PDB.'):
      tr('The link opens this view in the web studio.','Ссылка откроет этот ракурс в онлайн-студии.');
    dialog.showModal();
  };
  $('closeScene').onclick=()=>dialog.close();
  field.onclick=()=>field.select();
  $('copyScene').onclick=async()=>{
    try{
      await navigator.clipboard.writeText(field.value);
      $('copyStatus').textContent=tr('Link copied.','Ссылка скопирована.');
    }catch{
      field.focus();field.select();
      $('copyStatus').textContent=tr('Copy the selected link.','Скопируйте выделенную ссылку.');
    }
  };
  $('saveScene').onclick=()=>{
    try{download(sceneFile(),'glint-scene.json');dialog.close();}
    catch(error){fail(error);}
  };
  $('loadScene').onclick=()=>file.click();
  file.onchange=async()=>{
    const f=file.files[0];file.value='';
    if(!f)return;
    try{await openSceneFile(f);dialog.close();}
    catch(error){fail(error);}
  };
}
