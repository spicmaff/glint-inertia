// The same Glint pass as Studio. No network request is needed for the models.
(() => {
'use strict'
const shaders={
  vert:{textContent:`<!--sphere.vert-->`},
  frag:{textContent:`<!--sphere.frag-->`},
  print:{textContent:`<!--print.frag-->`}
}
const $=id=>shaders[id]||document.getElementById(id)
<!--structure.js-->
<!--inertia.js-->
const lightNet=<!--light.json-->
<!--lighting.js-->
<!--ribbon.js-->
<!--colours.js-->
<!--renderer.js-->
<!--geometry-->
const entries=<!--scene-->

const one=selector=>document.querySelector(selector)
const all=selector=>[...document.querySelectorAll(selector)]
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const engine=new Inertia()
const storeKey='glint-inertia.language'
const params=new URL(location.href).searchParams
let lang=params.get('lang')
if(!['ru','en'].includes(lang)) {
  try { lang=localStorage.getItem(storeKey) } catch {}
  if(!['ru','en'].includes(lang))lang=/^ru\b/i.test(navigator.language)?'ru':'en'
}
const tr=(en,ru)=>lang==='ru'?ru:en
const translations=all('[data-ru]').map(node=>[node,node.textContent])
const ariaLabels=all('[data-label]').map(node=>[node,node.getAttribute('aria-label')])
const rawTitle=[$('readingTitle').textContent,$('readingTitle').dataset.ru]
const rawText=[$('readingText').textContent,$('readingText').dataset.ru]
let assembled=params.get('view')==='assembly'
let focus='',yaw=0,pitch=0,playing=!reduced.matches,drag=null,visible=false,live=false
let frame=0,last=0
const spin=$('spin'),angle=$('yaw')
const style={hetero:false,flow:.55,ghost:.7,pixel:2,squares:.15,strength:.6,line:1.05}
const plates=entries.map((entry,i)=>{
  const unit=hemoglobinModel(entry,false)
  const whole=entry.id==='2HHB'?unit:hemoglobinModel(entry,true)
  const node=all('#models article')[i]
  const canvas=node.querySelector('canvas')
  return {entry,node,canvas,studio:node.querySelector('.caption a'),
    views:[unit,whole].map(model=>({model,view:plateView(model,whole)}))}
})
function replaceQuery() {
  const url=new URL(location.href)
  url.searchParams.set('lang',lang)
  if(assembled)url.searchParams.set('view','assembly')
  else url.searchParams.delete('view')
  history.replaceState(null,'',url)
}

function palette(model) {
  // A, C, E, G are the alpha chains. Generated symmetry mates keep the
  // parent chain letter, including A-2 and B-2 in 1OUT.
  const overrides={}
  for(const name of model.chains) {
    const alpha='ACEG'.includes(name[0])
    overrides[name]=focus&&focus!==(alpha?'alpha':'beta')?'#d2cdbd':alpha?'#32998b':'#e87549'
  }
  return {overrides}
}
function cameraFor(plate) {
  const wide=plate.model.chains.length===8
  const zoom=wide?1.36-.27*Math.abs(Math.sin(pitch)):plate.model.chains.length===2?1.01:1.10
  return {view:plate.view,x:0,y:0,yaw,pitch,zoom}
}
function studioLink(plate) {
  const url=new URL('../studio/',location.href)
  const q=url.searchParams
  q.set('pdb',plate.entry.id)
  if(assembled)q.set('assembly','1')
  q.set('render','glint')
  q.set('color','chains')
  q.set('lang',lang)
  // Studio v1 encodes only the display settings and camera in the hash.
  const extra={style:{...style,palettes:[palette(plate.model),{},{},{}]},
    camera:cameraFor(plate),layout:'single',track:'steady'}
  const bytes=new TextEncoder().encode(JSON.stringify(extra))
  url.hash='v1='+btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
  plate.studio.href=url.href
}
function describe() {
  for(const button of all('[data-view]'))
    button.setAttribute('aria-pressed',String((button.dataset.view==='assembly')===assembled))
  for(const button of all('[data-chain]'))
    button.setAttribute('aria-pressed',String(button.dataset.chain===focus))
  for(const p of plates) {
    const n=p.model.chains.length
    const unit=tr('chains',n===8?'цепей':'цепи')
    p.node.querySelector('.caption b').textContent=n
    p.node.querySelector('.caption strong span').textContent=unit
    p.node.querySelector('img').alt=p.entry.id+' · '+n+' '+unit
    p.studio.setAttribute('aria-label',tr('Open in Studio','В студию')+' · '+p.entry.id)
    studioLink(p)
  }
  $('readingTitle').textContent=assembled?tr('Four chains per molecule','Четыре цепи в молекуле'):tr(...rawTitle)
  $('readingText').textContent=assembled?
    tr('Two α chains and two β chains form a tetramer. Each carries a heme that can bind one oxygen molecule. To show assembly 1, we add a copy of the trout pair, keep all four human chains and select one of the two goose tetramers.',
       'Две α-цепи и две β-цепи образуют тетрамер. В каждой цепи есть гем, способный связать одну молекулу кислорода. Для первой сборки мы добавили копию пары цепей у форели, оставили все четыре цепи у человека и выбрали один из двух тетрамеров у гуся.'):
    tr(...rawText)
}
function translate() {
  document.documentElement.lang=lang
  document.title=tr('Hemoglobin in three crystals','Гемоглобин в трёх кристаллах')+' · Glint Inertia'
  for(const [el,en] of translations)el.textContent=tr(en,el.dataset.ru)
  for(const [el,en] of ariaLabels)el.setAttribute('aria-label',tr(en,el.dataset.label))
  for(const el of all('.lang button'))el.setAttribute('aria-pressed',String(el.lang===lang))
  for(const el of all('.home'))el.href='../?lang='+lang
  one('.studio').href='../studio/?lang='+lang
  try { localStorage.setItem(storeKey,lang) } catch {}
  describe()
  playLabel()
}
function loadModels() {
  for(const p of plates) {
    Object.assign(p,p.views[+assembled])
    p.node.querySelector('img').src=p.entry.id+(assembled&&p.entry.id!=='2HHB'?'-1':'')+'.webp'
    const options={...finishDefaults(),...printProfile(p.model.atoms.length),...style,
      radius:1,relief:1,mode:'chains',palettes:readPalettes({palettes:[palette(p.model)]})}
    p.options=forPress(options)
    if(live)p.renderer.load(p.model,options)
  }
}
function reload() {
  try { loadModels() } catch { fallback() }
  describe()
  last=0
  wake()
}

function updateRange(input) {
  input.style.setProperty('--progress',100*input.value/input.max+'%')
  input.nextElementSibling.value=input.value+'°'
}
function playLabel() {
  const label=playing?tr('Pause rotation','Остановить вращение'):tr('Rotate models','Вращать модели')
  spin.setAttribute('aria-label',label)
  spin.title=label
  spin.querySelector('use').setAttribute('href',playing?'#pause':'#play')
  $('reset').title=$('reset').getAttribute('aria-label')
}
function play(value) {
  playing=value
  last=0
  engine.clear()
  playLabel()
  wake()
}
function wake() {
  if(live&&visible&&!document.hidden&&!frame)frame=requestAnimationFrame(tick)
}
function tick(t) {
  frame=0
  if(!live||!visible||document.hidden)return
  if(playing&&last&&t-last<31) { wake();return }
  if(playing&&last)yaw=(yaw+Math.min(t-last,94)*TAU/27000)%TAU
  last=t
  const lag=engine.sample(t/1000)
  const density=playing||drag?Math.min(1.45,devicePixelRatio):2
  try {
    for(const p of plates) {
      const w=Math.min(960,Math.max(4,Math.round(p.canvas.clientWidth*density)))
      p.renderer.resize(w,Math.round(.8*w))
      p.renderer.draw({...cameraFor(p),lag},p.options,true)
    }
  } catch { fallback();return }
  $('models').classList.add('live')
  angle.value=yaw===TAU?360:Math.round(((yaw/TAU%1)+1)%1*360)
  updateRange(angle)
  if(playing||engine.events.length)wake()
  else for(const p of plates)studioLink(p)
}
function fallback() {
  live=playing=false
  yaw=pitch=0
  focus=''
  $('models').classList.remove('live')
  one('.transport').hidden=true
  one('.fallback').hidden=false
  for(const b of all('[data-chain]'))b.disabled=true
  one('.hint').hidden=true
  loadModels()
  describe()
}
for(const button of all('.lang button'))button.onclick=()=>{
  lang=button.lang
  replaceQuery()
  translate()
}
for(const button of all('[data-view]'))button.onclick=()=>{
  assembled=button.dataset.view==='assembly'
  replaceQuery()
  reload()
}
for(const button of all('[data-chain]'))button.onclick=()=>{
  focus=focus===button.dataset.chain?'':button.dataset.chain
  reload()
}
spin.onclick=()=>play(!playing)
angle.oninput=()=>{
  play(false)
  yaw=+angle.value*TAU/360
  updateRange(angle)
}
$('reset').onclick=()=>{
  play(false)
  yaw=pitch=0
}
for(const p of plates) {
  for(const event of ['focus','pointerdown','click','contextmenu'])
    p.studio.addEventListener(event,()=>studioLink(p))
  const c=p.canvas
  c.addEventListener('webglcontextlost',fallback)
  c.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||drag)return
    play(false)
    drag={x:e.clientX,y:e.clientY,yaw,pitch}
    c.setPointerCapture(e.pointerId)
  }
  c.onpointermove=e=>{
    if(!drag||!c.hasPointerCapture(e.pointerId))return
    const speed=4.2/c.clientWidth
    const next=drag.yaw+(e.clientX-drag.x)*speed
    const tilt=Math.max(-1.35,Math.min(1.35,drag.pitch+(e.clientY-drag.y)*speed))
    engine.update(performance.now()/1000,[(next-yaw)*18,(tilt-pitch)*18,0,0])
    yaw=next;pitch=tilt
    wake()
  }
  c.onlostpointercapture=()=>{
    drag=null
    engine.update(performance.now()/1000,[0,0,0,0])
    wake()
  }
}
document.addEventListener('visibilitychange',()=>{last=0;wake()})
reduced.addEventListener('change',()=>play(!reduced.matches))

// Project the real Cα traces along the twofold axis. In this specific
// projection a rigid turn about that axis is a rotation in the image plane.
const turn=$('turn')
let replay=0
function showRotation(degrees) {
  turn.value=Math.round(degrees)
  updateRange(turn)
  $('copy').setAttribute('transform','rotate('+degrees+')')
  $('copy').setAttribute('opacity',Math.min(1,degrees/40))
  const a=degrees*TAU/360
  $('arc').setAttribute('d','M0 -157 A157 157 0 0 1 '+157*Math.sin(a)+' '+(-157*Math.cos(a)))
}
function buildDiagram() {
  for(const [i,points] of symmetryDiagram(entries[0]).entries()) {
    const path=document.createElementNS('http://www.w3.org/2000/svg','path')
    path.setAttribute('d','M'+points.map(p=>p.map(x=>x.toFixed(2)).join(' ')).join('L'))
    path.setAttribute('stroke',i?'#fb9972':'#70d6ba')
    path.setAttribute('stroke-width','2.3')
    $('trace').append(path)
    $('copy').append(path.cloneNode())
  }
  showRotation(180)
  one('.turnTools').hidden=false
  turn.oninput=()=>{cancelAnimationFrame(replay);showRotation(+turn.value)}
  $('repeat').onclick=()=>{
    cancelAnimationFrame(replay)
    const start=performance.now()
    const step=t=>{
      const progress=Math.min(1,Math.max(0,(t-start)/2100))
      showRotation(90*(1-Math.cos(Math.PI*progress)))
      if(progress<1)replay=requestAnimationFrame(step)
    }
    replay=requestAnimationFrame(step)
  }
}
loadModels()
translate()
buildDiagram()
try {
  for(const p of plates)p.renderer=new Renderer(p.canvas)
  live=true
  loadModels()
  one('.transport').hidden=false
  new ResizeObserver(wake).observe($('models'))
  new IntersectionObserver(([event])=>{
    visible=event.isIntersecting;last=0;wake()
  }).observe($('models'))
} catch { fallback() }
})()
