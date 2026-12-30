// Fixed 28-structure gallery. The full PyMOL studio never ships coordinates.
let collection,model,renderer,pose,opt;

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
  return centreModel(atoms,[],entry.rows.length);
}

function frameModel(data,n,extent,view){
 // A fixed camera for a full turn. The envelope of each atom's horizontal
 // orbit encloses every intermediate angle, even between animation frames.
 let rad=0,bottom=Infinity,top=-Infinity;
 for(let j=1;j<=n;j++){
   const k=j*16,r=data[k+3],p=c=>data[k]*view[c]+data[k+1]*view[c+3]+data[k+2]*view[c+6];
   rad=Math.max(rad,Math.hypot(p(0),p(2))+r);
   bottom=Math.min(bottom,p(1)-r);top=Math.max(top,p(1)+r);
 }
 const units=.449/Math.max(rad,(top-bottom)*.5);
 return {view,zoom:units*extent/.417,x:0,y:-.5*(top+bottom)*units,pitch:0,yaw:0};
}

const duration=8, tabs=['both','riso','raster'], pads=[$('left'),$('right')], titles=['','Glint + Riso','Glint + Raster · Paper'];
const ctx=pads.map(c=>c.getContext('2d',{alpha:false}));
let slot=0,mode=0,power=0,elapsed=0,stamp=null,playing=!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let phase=0,startAngle=0,request=0,swipe=null,current=null;
function problem(e){
 playing=false;$('error').hidden=false;
 $('error').textContent='Для просмотра нужен браузер с WebGL 2. '+e.message;
}
function again(){
 if(!request&&!document.hidden)request=requestAnimationFrame(drawPair);
}
function optionsAt(index){
 const press=mode||index+1, strength=mode&&index===0?0:power;
 return {...opt,press,autoML:strength>0,lighting:strength};
}
function syncLabels(){
 tabs.forEach((tab,k)=>$(tab).setAttribute('aria-pressed',String(mode===k)));
 $('power').value=Math.round(power*100);
 $('value').textContent=Math.round(power*100)+'%';
 $('run').textContent=playing?'Пауза':'Вращать';
 for(const i of [0,1]){
  const o=optionsAt(i),el=$('name'+i);
  el.textContent=titles[o.press]+(mode?(o.lighting?' · ML '+Math.round(o.lighting*100)+'%':' · без ML'):'');
  el.className='pane'+(o.press===1?' riso':'');
  pads[i].setAttribute('aria-label',el.textContent);
 }
 $('hint').textContent=mode?'Слева обычное освещение. Справа сеть корректирует свет по форме белка. Палитры зафиксированы.':'Перетащите белок для поворота. Кнопки «Свет ML» сравнивают один стиль без нейросети и с ней.';
}
function resetAngle(){
 phase=elapsed=startAngle=0;stamp=null;current=null;
}
function show(index){
 slot=(index+collection.length)%collection.length;
 const entry=collection[slot];
 model=readReference(entry);opt={...finishDefaults(),...printProfile(model.atoms.length),mode:'reference'};
 renderer.load(model,opt);
 pose=frameModel(renderer.cloud,model.atoms.length,model.extent,entry.view);
 $('protein').value=String(slot);
 $('position').textContent=String(slot+1).padStart(2,'0')+' / '+collection.length;
 $('pdb').textContent='PDB '+entry.id;
 power=opt.lighting;resetAngle();syncLabels();again();
}
function poseAt(t){
 const a=motion(t,'turn',duration),response=new Inertia();
 // The response kernel is zero beyond 320 ms. Sampling the velocity history
 // keeps the result independent of refresh rate and occasional dropped frames.
 for(let k=50;k>=0;k--){
   const s=t-k/150;
   if(s>=0)response.update(s,motion(s,'turn',duration).v);
 }
 const angle=startAngle+a.yaw;
 return {...pose,yaw:angle>TAU?angle-TAU:angle,lag:response.sample(t)};
}
function drawPair(ms){
 request=0;
 if(document.hidden)return;
 try{
  if(playing){
   if(stamp!==null)elapsed=(elapsed+Math.min(.15,(ms-stamp)/1000))%duration;
   stamp=ms;
   current=poseAt(elapsed);phase=current.yaw;
  }
  if(!current)current=poseAt(elapsed);
  const target=Math.round(pads[0].clientWidth*Math.min(2,window.devicePixelRatio||1));
  const size=Math.max(128,Math.min(playing||swipe?732:1350,target));
  renderer.resize(size,size);
  for(const i of [0,1]){
    const can=pads[i];
    if(can.width!==size||can.height!==size){can.width=size;can.height=size}
    renderer.draw(current,optionsAt(i));
    ctx[i].drawImage(renderer.canvas,0,0);
  }
  $('angle').value=phase*360/TAU;
  $('degrees').textContent=Math.round(phase*360/TAU)+'°';
  if(playing)again();
 }catch(e){problem(e)}
}
function seek(angle){
 playing=false;stamp=null;startAngle=phase=angle;elapsed=0;current=null;syncLabels();again();
}
function toggle(){playing=!playing;stamp=null;syncLabels();again()}
function begin(){
 collection=JSON.parse($('data').textContent).collection;
 const scratch=document.createElement('canvas');
 renderer=new Renderer(scratch);
 for(const [i,p]of collection.entries())$('protein').append(new Option(p.name,String(i)));
 $('protein').onchange=e=>show(+e.target.value);
 $('next').onclick=()=>show(slot+1);$('prev').onclick=()=>show(slot-1);
 $('angle').oninput=e=>seek(+e.target.value*TAU/360);
 $('run').onclick=toggle;
 $('reset').onclick=()=>{power=opt.lighting;syncLabels();again()};
 $('home').onclick=()=>seek(0);
 $('power').oninput=e=>{power=Number(e.target.value)/100;syncLabels();again()};
 tabs.forEach((tab,i)=>$(tab).onclick=()=>{mode=i;syncLabels();again()});
 for(const c of pads){
  c.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    swipe={x:e.clientX,a:phase,id:e.pointerId};
    c.setPointerCapture(e.pointerId);seek(phase);
  };
  c.onpointermove=e=>{
   if(swipe&&e.pointerId===swipe.id){
    let a=swipe.a+(e.clientX-swipe.x)*TAU/c.clientWidth;
    seek(((a%TAU)+TAU)%TAU);
   }
  };
  c.onpointerup=c.onpointercancel=c.onlostpointercapture=()=>{swipe=null;again()};
 }
 document.addEventListener('keydown',e=>{
   if(e.target.closest('button,select,input')||e.ctrlKey||e.altKey||e.metaKey)return;
   if(e.key===' '){e.preventDefault();toggle()}
   if(e.key==='ArrowRight')show(slot+1);
   if(e.key==='ArrowLeft')show(slot-1);
 });
 document.addEventListener('visibilitychange',()=>{stamp=null;again()});
 window.addEventListener('resize',again);
 show(0);
}
try{begin()}catch(e){problem(e)}
