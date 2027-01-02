(() => {
  const film = document.getElementById('film')
  const video = film.querySelector('video')
  const menu = document.getElementById('menu')
  const nav = document.getElementById('nav')
  const languages = document.querySelectorAll('.language button')
  const storeKey = 'glint-inertia.language'
  const controls = [...document.querySelectorAll('[data-ru]')].map(node => [node,node.textContent])
  const labels = [...document.querySelectorAll('[data-label]')].map(node => [node,node.ariaLabel || node.getAttribute('aria-label')])
  const links = [...document.querySelectorAll('a[href^="studio/"],a[href^="hemoglobin/"]')].map(node => [node, node.href])
  const entry = new URL(location.href)
  const valid = value => value === 'en' || value === 'ru'
  const preferred = () => {
    const requested = entry.searchParams.get('lang')
    if (valid(requested)) return requested
    try {
      const saved = localStorage.getItem(storeKey)
      if (valid(saved)) return saved
    } catch {}
    return /^ru(?:-|$)/i.test(navigator.language) ? 'ru' : 'en'
  }

  function translate(lang) {
    const ru = lang === 'ru'
    document.documentElement.lang = lang
    document.title = 'Glint Inertia · ' + (ru ? 'Студия молекулярной графики' : 'Molecular graphics studio')
    for (const [node,en] of controls) node.textContent = ru ? node.dataset.ru : en
    for (const [node,en] of labels) node.setAttribute('aria-label', ru ? node.dataset.label : en)
    for (const button of languages) button.setAttribute('aria-pressed',String(button.lang === lang))
    for (const a of document.querySelectorAll('.guide'))
      a.href = 'https://github.com/spicmaff/glint-inertia/blob/main/docs/guide' + (ru ? '.ru' : '') + '.md'
    let stored = false
    try {
      localStorage.setItem(storeKey, lang)
      stored = true
    } catch {}
    for (const [node,original] of links) {
      const target = new URL(original)
      if (!stored || valid(entry.searchParams.get('lang'))) target.searchParams.set('lang',lang)
      node.href = target.href
    }
  }
  for (const button of languages) button.onclick = () => {
    if (valid(entry.searchParams.get('lang'))) {
      const current = new URL(location.href)
      current.searchParams.set('lang', button.lang)
      history.replaceState(null, '', current)
    }
    translate(button.lang)
  }
  translate(preferred())
  window.addEventListener('pageshow', event => { if (event.persisted) translate(preferred()) })

  const tabs = document.querySelectorAll('.tabs button')
  for (const tab of tabs) tab.onclick = () => {
    for (const t of tabs) {
      t.setAttribute('aria-pressed',String(t === tab))
      document.getElementById(t.dataset.set).hidden = t !== tab
    }
  }

  const showMenu = flag => {
    menu.setAttribute('aria-expanded',String(flag))
    nav.classList.toggle('open', flag)
  }
  menu.onclick = () => showMenu(!nav.classList.contains('open'))
  document.addEventListener('click', event => { if (!menu.contains(event.target)) showMenu(false) })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      showMenu(false)
      menu.focus()
    }
  })
  document.addEventListener('focusin', e => {
    if (!nav.contains(e.target) && !menu.contains(e.target)) showMenu(false)
  })

  const watch = document.getElementById('watch')
  watch.onclick = event => {
    if (!film.showModal || event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    video.poster = video.dataset.poster
    film.showModal()
    video.play().catch(() => {})
  }
  // Shared links open paused. Load the poster only when the player opens.
  const demo = entry.searchParams.get('demo')
  const linkedFilm = demo === 'original' || demo === '1'
  if (linkedFilm && film.showModal) {
    if (demo === 'original') {
      const label = video.getAttribute('aria-label')
      video.src = 'assets/Glint-Inertia-Original.mp4'
      video.poster = 'assets/Glint-Inertia-Original.jpg'
      video.setAttribute('aria-label', document.documentElement.lang === 'ru'
        ? 'GFP, гемоглобин, нуклеосома и GroEL' : 'GFP, haemoglobin, nucleosome and GroEL')
      film.addEventListener('close', () => {
        video.setAttribute('src', watch.getAttribute('href'))
        video.setAttribute('aria-label', label)
      }, { once: true })
    } else {
      video.poster = video.dataset.poster
    }
    film.showModal()
  }
  document.getElementById('close').onclick = () => film.close()
  film.addEventListener('click', e => { if (e.target === film) film.close() })
  film.addEventListener('close', () => {
    const current = new URL(location.href)
    if (linkedFilm && current.searchParams.get('demo') === demo) {
      current.searchParams.delete('demo')
      history.replaceState(null, '', current)
    }
    video.removeAttribute('poster')
    video.pause()
    video.currentTime = 0
  })
})()
