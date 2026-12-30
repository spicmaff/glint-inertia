const sets={
  'Glint Pixel':['#e0b57c','#d85b35','#24786f','#211c17','#ffbf43','#fbf8ef'],
  'Indigo':['#d0cded','#515eb1','#e68360','#13172c','#efbe4b','#f2f1f8'],
  'Jade':['#dbdbad','#87ba88','#195758','#102929','#ffb673','#f4f4e9'],
  'Oxide':['#d1a493','#ae4240','#444e70','#231f29','#fbc796','#f5ede6'],
  'Night print':['#ebc789','#c47584','#439a9f','#211c33','#ffe798','#142328'],
  'Graphite':['#d8d6cc','#999994','#565e5e','#181a18','#d8cc99','#faf9f4']
};
const labels={sand:'I',coral:'II',teal:'III',ink:'Ink',gold:'Foil',paper:'Paper'};
const keys=Object.keys(labels);
const controls={
  'Print':[
    ['radius','Atom radius',.6,1.5,.01,1],
    ['line','Contour',0,2,.05,1],
    ['ghost','Fine lines',0,1.6,.05,1],
    ['relief','Relief',0,1.6,.05,1],
    ['contrast','Contrast',.35,1.6,.05,1],
    ['flow','Pigment',0,1,.01,.92]
  ],
  'Pixel & squares':[
    ['pixel','Cell size',1,16,1,4],
    ['strength','Pixelation',0,1,.01,.88],
    ['squares','Density',0,2,.05,1],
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
const defaults=()=>Object.fromEntries([...keys.map((k,i)=>[k,sets['Glint Pixel'][i]]),
   ...numeric.map(([k,,,,,v])=>[k,v]),['mode','segments'],...Object.entries(finishDefaults()),['overrides',Object.create(null)],
   ['water',false],['hydrogen',false],['hetero',true]]);
let opt=defaults(),scene,model,renderer,pose;
let playing=false,drag=null,panMode=false,rendering=false;
let activeTrack,started=0,basePose,alertTimer,stopTimer,pending=0,previousTime=0;
const clock=()=>performance.now()*.001;
const response=new Inertia();
function warn(error){
  clearTimeout(alertTimer);
  $('alert').textContent=error.message||String(error);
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
const finishes=['fxOriginal','fxRiso','fxRaster'];
const finishLimits={pressMix:[0,1],pressInk:[0,1],pressDots:[.45,2],lighting:[0,1]};
function readFinish(s){
  const next=finishDefaults();
  if([0,1,2].includes(s.press))next.press=s.press;
  if([0,1,2].includes(s.rasterLight))next.rasterLight=s.rasterLight;
  if(typeof s.autoML==='boolean')next.autoML=s.autoML;
  for(const [key,[lo,hi]] of Object.entries(finishLimits)){
    if(Number.isFinite(s[key]))next[key]=Math.max(lo,Math.min(hi,s[key]));
  }
  return next;
}
function syncFinish(){
  const fixed=fixedColours(opt);
  finishes.forEach((id,i)=>$(id).setAttribute('aria-pressed',String(i===opt.press)));
  $('fixedNotice').hidden=!fixed||!opt.press;
  $('finishOptions').hidden=fixed||!opt.press;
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
}
function mount(){
  finishes.forEach((id,i)=>$(id).onclick=()=>{opt.press=i;syncColours();wake();});
  $('matchGallery').onclick=()=>{
    if(!model)return;
    const press=opt.press;
    Object.assign(opt,finishDefaults(),printProfile(model.atoms.length),{press,lighting:null});
    sync();wake();
  };
  $('rasterLight').onchange=e=>{opt.rasterLight=+e.target.value;wake();};
  $('autoML').onchange=e=>{opt.autoML=e.target.checked;syncFinish();wake();};
  $('autoPower').onclick=()=>{opt.lighting=null;syncFinish();wake();};
  for(const key of Object.keys(finishLimits))$(key).oninput=e=>{
    opt[key]=+e.target.value/100;syncColours();wake();
  };
  optionList($('preset'),[...Object.keys(sets),'Custom']);
  $('preset').lastElementChild.disabled=true;
  $('preset').onchange=()=>{
    keys.forEach((key,i)=>opt[key]=sets[$('preset').value][i]);
    sync();reload();
  };
  for(const key of keys){
    const l=document.createElement('label'), c=document.createElement('input');
    c.type='color';c.id=key;c.title=labels[key];
    l.append(c,labels[key]);$('palette').append(l);
    c.oninput=()=>{opt[key]=c.value;syncColours();wake();};
  }
  for(const [title,entries] of Object.entries(controls)){
    const section=document.createElement('details'),head=document.createElement('summary');
    head.textContent=title;section.append(head);section.open=title!=='Inertia';
    const body=document.createElement('div');body.className='body';
    for(const [key,name,min,max,step] of entries){
      const row=document.createElement('div');row.className='slider';
      row.innerHTML='<label for="'+key+'">'+name+'<output id="'+key+'Val"></output></label><input id="'+key+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'">';
      body.append(row);
      row.querySelector('input').oninput=e=>{
        opt[key]=+e.target.value;
        $(key+'Val').value=e.target.value;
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
  $('mode').onchange=()=>{opt.mode=$('mode').value;reload();};
  $('chain').onchange=syncColours;
  $('chroma').oninput=()=>{opt.overrides[$('chain').value]=$('chroma').value;renderer.load(model,opt);wake();};
  $('unset').onclick=()=>{delete opt.overrides[$('chain').value];syncColours();renderer.load(model,opt);wake();};
  $('reset').onclick=()=>{
    opt=defaults();
    if(scene){try{filterAtoms(scene,opt);}catch(e){for(const k of flags)opt[k]=true;}}
    applyOptions();
  };
  $('open').onclick=()=>$('file').click();
  $('file').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';
    if(!f)return;
    try{
      if(f.size>50000000)throw Error('Use PyMOL to select part of this file first.');
      setScene(parsePDB(await f.text(),f.name.replace(/\.[^.]*$/,'')));
    }catch(error){warn(error);}
  };
  $('save').onclick=()=>download(new Blob([JSON.stringify({glint:1,settings:opt},null,2)],{type:'application/json'}),'glint-style.json');
  $('load').onclick=()=>$('json').click();
  $('json').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';
    if(!f)return;
    const prev=opt;
    try{
      if(f.size>1e6)throw Error('Style file too big.');
      const data=JSON.parse(await f.text());
      if(data.glint!==1||!data.settings)throw Error('Expected a Glint style.');
      const s=data.settings,next=defaults(),isHex=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v);
      Object.assign(next,readFinish(s));
      for(const key of keys)if(isHex(s[key]))next[key]=s[key];
      for(const [key,,min,max,step] of numeric)if(Number.isFinite(s[key]))next[key]=+Math.max(min,Math.min(max,Math.round(s[key]/step)*step)).toFixed(3);
      if([...$('mode').options].some(o=>o.value===s.mode&&!o.disabled))next.mode=s.mode;
      for(const key of flags)if(typeof s[key]==='boolean')next[key]=s[key];
      for(const [ch,c] of Object.entries(s.overrides||{}))if(isHex(c))next.overrides[ch]=c;
      opt=next;applyOptions();
    }catch(error){opt=prev;applyOptions();warn(error);}
  };
}
function syncColours(){
  syncFinish();
  $('preset').value=Object.keys(sets).find(s=>keys.every((k,i)=>opt[k]===sets[s][i]))||'Custom';
  $('stage').style.setProperty('--paper',opt.paper);
  $('stage').style.setProperty('--caption',(opt.press && !fixedColours(opt) && opt.pressInk*opt.pressMix>.5)||rgb(opt.paper).reduce((a,b)=>a+b)>1.5?'#413a31':'#fff9ec');
  $('chains').hidden=opt.mode!=='chains';
  const ch=$('chain').value;
  $('chroma').value=opt.overrides[ch]||opt[keys[Math.max(0,$('chain').selectedIndex)%3]];
}
function sync(){
  for(const k of keys)$(k).value=opt[k];
  for(const [key] of numeric){$(key).value=opt[key];$(key+'Val').value=opt[key];}
  for(const k of flags)$(k).checked=opt[k];
  $('mode').value=opt.mode;syncColours();
}
function applyOptions(){if(scene)reload();sync();}
function reload(){
  if(!scene)return;
  model=filterAtoms(scene,opt);
  const old=$('chain').value;
  optionList($('chain'),model.chains);if(model.chains.includes(old))$('chain').value=old;
  $('name').textContent=scene.name;
  $('meta').textContent=model.atoms.length.toLocaleString('en-US')+' atoms · '+model.chains.length+' chain'+(model.chains.length===1?'':'s')+(scene.state?' · State '+scene.state:'');
  renderer.load(model,opt);syncColours();wake();
}
function setScene(input){
  if(!input.atoms.length||input.atoms.length>LIMIT)throw Error('Invalid atom count.');
  if(!input.atoms.every(a=>a.slice(0,3).every(x=>Number.isFinite(x)&&Math.abs(x)<1e7)))throw Error('Invalid coordinates.');
  pause();opt.overrides=Object.create(null);
  try{filterAtoms(input,opt);}catch(e){for(const k of flags)opt[k]=true;}
  scene=input;
  const noColour=!scene.atoms.some(a=>a[11]);
  $('mode').querySelector('[value="pymol"]').disabled=noColour;
  if(noColour&&opt.mode==='pymol')opt.mode='segments';
  reload();sync();resetView();
}
function resetView(){
  if(!scene)return;
  pause();response.clear();
  pose={view:scene.view||identity,x:0,y:0,yaw:0,pitch:0,zoom:1,lag:response.sample(0)};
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
function start(){
  if(!pose)return;
  if(!playing)basePose={...pose};
  activeTrack=$('track').value;playing=true;started=clock();previousTime=-1;response.clear();
  $('play').querySelector('span').textContent='Pause';
  $('play').querySelector('path').setAttribute('d','M6 4h4v16H6z M14 4h4v16h-4z');
  wake();
}
function pause(){
  if(!playing)return;
  playing=false;
  if(activeTrack==='shift')pose={...basePose};
  response.clear();
  $('play').querySelector('span').textContent='Play';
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
  const c=$('canvas'),moving=playing||drag;
  const ratio=Math.min(2,Math.max(moving?1:1.55,devicePixelRatio),(moving?1100:1750)/Math.max(c.clientWidth,c.clientHeight));
  renderer.resize(Math.max(1,Math.round(c.clientWidth*ratio)),Math.max(1,Math.round(c.clientHeight*ratio)));
  renderer.draw(pose,opt);$('zoom').textContent=Math.round(100*pose.zoom)+'%';
  if(playing||response.events.length)wake();
}
function zoom(f){
  if(!pose)return;
  pause();pose.zoom=Math.min(18,Math.max(.15,pose.zoom*f));wake();
}
function controlsForCanvas(){
  const c=$('canvas');
  $('fit').onclick=resetView;$('in').onclick=()=>zoom(1.25);$('out').onclick=()=>zoom(.8);
  $('play').onclick=()=>playing?pause():start();
  $('track').onchange=()=>{if(playing)start();};
  $('drag').onclick=()=>{$('drag').setAttribute('aria-pressed',String(panMode=!panMode));};
  c.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0012));};
  c.oncontextmenu=e=>e.preventDefault();
  c.ondblclick=resetView;
  c.onpointerdown=e=>{
    if(!pose||drag)return;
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
  c.addEventListener('webglcontextlost',()=>warn(Error('Graphics context lost. Reopen this file to restore the studio.')));
}
function init(){
  mount();sync();
  renderer=new Renderer($('canvas'));controlsForCanvas();
  const data=JSON.parse($('data').textContent);
  if(data)setScene(data.pdb?{...parsePDB(data.pdb,data.name),view:data.view}:data);
  else $('name').textContent='Open a PDB file';
  exportUI();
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
    $('render').textContent=gif()?'Save GIF':'Save PNG';
    $('time').textContent=$('track').selectedOptions[0].text+' · '+opt.period+' s loop';
    $('status').textContent='';
  }
  $('format').onchange=refresh;
  $('export').onclick=()=>{
    if(!pose){warn(Error('Open a structure first.'));return;}
    pause();refresh();dialog.showModal();
  };
  dialog.addEventListener('cancel',e=>{if(rendering){e.preventDefault();cancel=true;}});
  $('close').onclick=e=>{if(rendering){e.preventDefault();cancel=true;}};
  $('render').onclick=async()=>{
    if(rendering){cancel=true;return;}
    rendering=true;cancel=false;
    const controls=[...dialog.querySelectorAll('select,input')];
    controls.forEach(n=>n.disabled=true);
    const name=scene.name.replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,64)+'-glint'+['','-riso','-raster'][activePress(opt)];
    const ratio=$('shape').value==='screen'?$('canvas').clientWidth/$('canvas').clientHeight:+$('shape').value;
    const L=+$('res').value,w=Math.max(1,Math.round(L*Math.min(ratio,1))),h=Math.max(1,Math.round(L/Math.max(ratio,1)));
    const zero=new Inertia().sample(0);
    $('render').textContent='Cancel';
    const step=async text=>{
      $('status').textContent=text;
      await new Promise(resolve=>setTimeout(resolve,0));
      if(cancel)throw Error('Cancelled');
    };
    try{
      await step('Preparing…');
      renderer.resize(gif()?w*2:w,gif()?h*2:h);
      if(!gif()){
        renderer.draw({...pose,lag:zero},opt,$('alpha').checked);
        const blob=await new Promise(r=>renderer.canvas.toBlob(r,'image/png'));
        if(!blob)throw Error('PNG encoding failed.');
        if(!cancel)download(blob,name+'.png');
      }else{
        const fps=+$('fps').value,n=opt.period*fps,kind=$('track').value;
        const movie=new GifLoop(w,h,keys.map(k=>opt[k]));
        for(let i=0;i<6;i++){
          await step('Palette '+(i+1)+' / 6');
          renderer.draw(frameAt(pose,i*opt.period/6,kind,new Inertia()),opt);
          movie.observe(halfSize(renderer.pixels(),w,h));
        }
        movie.prepare();
        const engine=new Inertia();
        for(let i=0;i<n;i++){
          await step('Frame '+(i+1)+' / '+n);
          if(i)for(let j=1;j<5;j++){
            const t=(i-1+j/5)/fps;
            engine.update(t,motion(t,kind,opt.period).v);
          }
          renderer.draw(frameAt(pose,i/fps,kind,engine),opt);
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
