// Assembled at build time from the same renderer, shaders and 1EMA coordinates
// as the studio. The landing page needs only one structure and the Glint pass.
(() => {
'use strict'
const shaders = {
  vert: {textContent: `<!--sphere.vert-->`},
  frag: {textContent: `<!--sphere.frag-->`},
  print: {textContent: `<!--print.frag-->`}
}
const $ = id => shaders[id] || document.getElementById(id)
<!--structure.js-->
<!--inertia.js-->
const lightNet = <!--light.json-->
<!--lighting.js-->
<!--ribbon.js-->
<!--colours.js-->
<!--gallery.js-->
<!--renderer.js-->

const entry = <!--scene-->
const canvas = $('gfp')
const region = $('figure')
const button = $('spin')
const dial = $('angle')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const engine = new Inertia()
let renderer, options, camera
let frame = 0, last = 0, elapsed = 0, base = 0, yaw = 0, pitch = 0
let visible = false, failed = false, playing = !reduced.matches, drag = null

function fallback() {
  failed = true
  region.classList.remove('live')
  $('transport').hidden = true
  cancelAnimationFrame(frame)
}

function start() {
  const model = readReference(entry)
  const config = {...finishDefaults(), ...galleryProfile(model.atoms.length),
    mode:'reference', palettes:readPalettes({}), line:1, ghost:.75, pixel:4,
    squares:.9, strength:.77}
  renderer = new Renderer(canvas)
  renderer.load(model,config)
  options = forPress(config)
  camera = frameModel(renderer.cloud,model.atoms.length,model.extent,entry.view)
  camera.zoom *= 1.064
  canvas.addEventListener('webglcontextlost', fallback)
  $('transport').hidden = false
  button.dataset.running = String(playing)
  paint(0)
  region.classList.add('live')
}

function paint(time) {
  const size = Math.min(1080, Math.round(canvas.clientWidth *
    Math.max(1.35,Math.min(devicePixelRatio,2))))
  if (size < 2) return
  renderer.resize(size,size)
  renderer.draw({...camera,yaw,pitch,lag:engine.sample(time,1.15)}, options, true)
  dial.value = Math.round(((yaw / TAU % 1) + 1) % 1 * 360)
  dial.style.setProperty('--pos', dial.value / 3.6 + '%')
  $('degrees').value = dial.value + '°'
}

function wake() {
  if (!frame && !failed && visible && !document.hidden && !$('film').open)
    frame = requestAnimationFrame(tick)
}

function tick(timestamp) {
  frame = 0
  if (!visible || document.hidden || $('film').open) { last = 0; return }
  // Limit work on high-refresh displays, and avoid jumps after scrolling away.
  if (last && playing && timestamp - last < 24) { wake(); return }
  const time = timestamp / 1000
  try {
    if (playing) {
      if (last) elapsed += Math.min(.09,(timestamp-last)/1000)
      const moving = motion(elapsed % 16,'turn',16)
      yaw = base + moving.yaw
      engine.update(time,moving.v)
    }
    last = timestamp
    paint(time)
  } catch { fallback(); return }
  if (playing || engine.events.length) wake()
}

function setPlaying(value) {
  playing = value
  button.dataset.running = String(value)
  last = elapsed = 0
  base = yaw
  engine.clear()
  wake()
}

button.addEventListener('click', () => setPlaying(!playing))
dial.addEventListener('input', () => {
  setPlaying(false)
  yaw = +dial.value * TAU / 360
  if (+dial.value === 360) yaw = TAU - .00001
})
canvas.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0) return
  setPlaying(false)
  canvas.setPointerCapture(e.pointerId)
  drag = {x:e.clientX, y:e.clientY, yaw, pitch}
})
canvas.addEventListener('pointermove', e => {
  if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
  const factor = 4.7 / canvas.clientWidth
  const next = drag.yaw + (e.clientX - drag.x) * factor
  const tilt = Math.max(-1.35,Math.min(1.35,drag.pitch + (e.clientY - drag.y) * factor))
  engine.update(performance.now()/1000, [(next-yaw)*18,(tilt-pitch)*18,0,0])
  yaw = next
  pitch = tilt
  wake()
})
canvas.addEventListener('lostpointercapture', () => {
  drag = null
  engine.update(performance.now()/1000, [0,0,0,0])
  wake()
})
reduced.addEventListener('change', () => setPlaying(!reduced.matches))
document.addEventListener('visibilitychange', () => { last = 0; wake() })
$('film').addEventListener('close', () => { last = 0; wake() })
new ResizeObserver(wake).observe(canvas)
new IntersectionObserver(([event]) => {
  visible = event.isIntersecting
  last = 0
  if (visible && !renderer && !failed) {
    try { start() } catch { fallback() }
  }
  wake()
}).observe(region)
})()
