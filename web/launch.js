// The studio is fully initialised before a link can select a gallery entry.
(() => {
  const title = document.querySelector('header h1')
  const home = document.createElement('a')
  home.href = '../'
  home.style.cssText = 'color:inherit;text-decoration:none'
  home.append(...title.childNodes)
  title.append(home)

  const params = new URLSearchParams(location.search)
  const lang = params.get('lang')
  if (!renderer) {
    // Keep an explanation visible if context creation failed. The editor's
    // own alert disappears after a few seconds. No network access is needed.
    const language = lang === 'ru' || lang === 'en' ? lang : preferredLanguage()
    document.body.append($('no-webgl').content.cloneNode(true))
    $('compat').lang = document.documentElement.lang = language
    const alternate = new URL(location.href)
    alternate.searchParams.set('lang', language === 'ru' ? 'en' : 'ru')
    $('other-lang').href = alternate.href
    document.querySelector('#compat .return').href = '../?lang=' + language + '#gallery'
    return
  }
  if (lang === 'ru' || lang === 'en') {
    document.querySelector('header .language [lang=' + lang + ']').click()
  }

  // A second link to the same entry may differ only by its camera fragment.
  window.addEventListener('hashchange', () => openSceneLink(new URL(location.href)))
  if (openSceneLink(new URL(location.href))) return
  const key = params.get('scene')
  if (!key) return
  const examples = {
    '1EMA': { render: 0 },
    '1CLL': { render: 1 },
    '1IGT': { render: 2 },
    '1A6M': { render: 3 },
    '1CRN': { render: 4 },
    caffeine: { render: 0, name: 'Caffeine', balance: true },
    dmso: { render: 1, name: 'DMSO', balance: true, fill: true },
    aspirin: { render: 2, name: 'Aspirin' },
    adamantane: { render: 3, name: 'Adamantane' },
    vanillin: { render: 4, name: 'Vanillin', balance: true, hydrogen: 'polar' },
    compare: { render: 0, name: 'Caffeine', balance: true }
  }
  if (!Object.hasOwn(examples, key)) return
  const example = examples[key]
  const index = example.name
    ? molecules.findIndex(m => m.name === example.name)
    : collection.findIndex(p => p.id === key)
  if (index < 0) return
  if (example.name) {
    opt.atomColours = example.balance ? 'balance' : 'style'
    opt.smallHydrogen = example.hydrogen || (example.balance ? 'show' : 'hide')
    opt.spaceFill = !!example.fill
  }
  pickSource((example.name ? 'mol' : '') + index)
  choosePress(example.render)
  if (example.render === 3) {
    $('ribbonStyle').value = '05'
    $('ribbonStyle').onchange()
  }
  $('track').value = 'steady'
  opt.period = 8
  sync()
  resetView()
  if (key === 'compare') $('goCompare').click()
})()
