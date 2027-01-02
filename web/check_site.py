"""Check a site built by build_site.py, optionally regenerating the gallery and atlas prints."""
import argparse
import base64
import gzip
import json
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread

from playwright.sync_api import sync_playwright
from check_hemoglobin import compare, static_plates

WEB = Path(__file__).resolve().parent
SITE = WEB.parent / 'dist/pages'
EXAMPLES = {
    '1EMA': ('1EMA', 0), '1CLL': ('1CLL', 1), '1IGT': ('1IGT', 2), '1A6M': ('1A6M', 3),
    '1CRN': ('1CRN', 4),
    'caffeine': ('Caffeine', 0), 'dmso': ('DMSO', 1),
    'aspirin': ('Aspirin', 2), 'adamantane': ('Adamantane', 3), 'vanillin': ('Vanillin', 4),
}


def capture(page, name, source):
    data = page.evaluate(source)
    assert data.startswith('data:image/webp;base64,')
    (WEB / 'assets' / (name + '.webp')).write_bytes(base64.b64decode(data.split(',')[1]))


def examples(page, root, images):
    for key, (name, number) in EXAMPLES.items():
        page.goto(root + 'studio/?scene=' + key)
        actual = page.evaluate("""() => [
          reference?.id || scene.name, opt.press, opt.spaceFill, opt.atomColours,
          opt.smallHydrogen, $('ribbonStyle').value, renderer.gl.getError()
        ]""")
        print(key, actual)
        assert actual[:2] == [name, number] and actual[-1] == 0
        if key.islower():
            assert actual[2] == (key == 'dmso')
            expected = ['balance', 'show'] if key in ['caffeine', 'dmso'] else ['style', 'hide']
            if key == 'vanillin':
                expected = ['balance', 'polar']
                assert page.evaluate('''() => [
                    model.atoms.length, model.rods.length, $('facets').value, $('graphic').value,
                    $('partition').offsetWidth, $('pigmentII').textContent
                ]''') == [12, 16, '26', '73', 0, 'Pigment II' if page.locator('html').get_attribute('lang') == 'en' else 'Пигмент II']
            assert actual[3:5] == expected
        if number == 3:
            assert actual[5] == '05'
        if images:
            capture(page, key, """() => {
                const wide = opt.press === 2;
                renderer.resize(740, 590)
                const zoom = scene.small ? 1 : (wide ? 1.15 : 1.045)
                renderer.draw({...pose, zoom: pose.zoom * zoom}, forPress(opt), !wide)
                return renderer.canvas.toDataURL('image/webp', .94)
            }""")
    page.goto(root + 'studio/?gallery=4AKE&render=raster&lang=en')
    assert page.evaluate('() => [reference.id, opt.press, $("keyInk").value, renderer.gl.getError()]') == [
        '4AKE', 2, '#131f2b', 0]
    page.goto(root + 'studio/?gallery=1CRN&render=tempera&lang=ru')
    page.wait_for_function('renderer.tempera?.count > 0')
    assert page.evaluate("() => [reference.id, opt.press, opt.graphic, $('fxTempera').textContent]") == [
        '1CRN', 4, .57, 'Темпера']
    page.goto(root + 'studio/?scene=compare')
    assert page.locator('#compare').is_visible()
    assert page.locator('#compare .tile').count() == 10
    page.click('#editOne')
    assert page.evaluate("() => [scene.name,opt.atomColours,opt.smallHydrogen]") == ['Caffeine','balance','show']


def landing(page, root):
    page.goto(root)
    page.wait_for_selector('#figure.live')
    assert page.get_attribute('#spin','data-running') == 'false'
    assert page.locator('#film video').evaluate('v => v.networkState !== 2')
    for group in ('proteins', 'molecules'):
        cards = page.locator('#' + group + ' .print')
        keys = [key for key in EXAMPLES if key.islower() == (group == 'molecules')]
        assert cards.count() == len(keys) == 5
        for i, key in enumerate(keys):
            card = cards.nth(i)
            assert card.get_attribute('href').endswith('?scene=' + key)
            version = '?v=raster-c' if key in ('1IGT', 'aspirin') else ''
            assert card.locator('img').get_attribute('src') == 'assets/' + key + '.webp' + version
            assert card.locator('.cap small').text_content() == f'{i+1:02d}'
    page.click('#spin')
    page.wait_for_function("() => Number(document.querySelector('#angle').value) > 1")
    page.click('#spin')
    page.locator('#angle').focus()
    page.keyboard.press('End')
    page.wait_for_function("() => document.querySelector('#degrees').value === '360°'")
    page.keyboard.press('Home')
    page.wait_for_function("() => document.querySelector('#degrees').value === '0°'")
    box = page.locator('#gfp').bounding_box()
    x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x+50, y+5, steps=3)
    page.mouse.up()
    page.wait_for_function("() => Number(document.querySelector('#angle').value) > 5")
    print('GFP motion, keyboard and drag passed')
    video = page.locator('#film video')
    current = 'assets/Glint-Inertia-Web.mp4?v=raster-c'
    cover = 'assets/Five-renderers.jpg?v=raster-c'
    assert page.get_attribute('#watch', 'href') == video.get_attribute('src') == current
    assert page.locator('#watch small').text_content() == '0:20'
    assert not video.get_attribute('poster')
    assert 'caffeine' in video.get_attribute('aria-label')
    page.click('#watch')
    page.wait_for_selector('dialog[open]')
    assert video.get_attribute('poster') == cover
    if video.evaluate("""v => !!v.canPlayType('video/mp4; codecs="avc1.640029"')"""):
        page.wait_for_function("() => document.querySelector('video').currentTime > 0")
        assert video.evaluate('v => [v.duration, v.videoWidth, v.videoHeight]') == [20, 1280, 720]
        print('MP4 playback passed')
    else:
        print('This Chromium build does not support H.264')
    page.keyboard.press('Escape')
    page.wait_for_function("() => document.querySelector('video').paused")
    for demo, lang, src, poster, title in [
        ('1', 'en', current, cover, 'caffeine'),
        ('1', 'ru', current, cover, 'кофеина'),
        ('original', 'ru', 'assets/Glint-Inertia-Original.mp4',
         'assets/Glint-Inertia-Original.jpg', 'гемоглобин'),
    ]:
        page.goto(root + f'?demo={demo}&lang={lang}')
        page.wait_for_selector('#film[open]')
        assert video.evaluate('v => v.paused')
        assert video.get_attribute('src') == src
        assert video.get_attribute('poster') == poster
        assert title in video.get_attribute('aria-label')
        if lang == 'ru':
            assert page.locator('#proteins .tempera .cap span').text_content() == 'Темпера'
        page.click('#close')
        page.wait_for_url(root + '?lang=' + lang)
        assert not video.get_attribute('poster')
        page.click('#watch')
        page.wait_for_selector('#film[open]')
        assert video.evaluate('v => v.src') == root + current
        assert video.get_attribute('poster') == cover
        assert ('кофеина' if lang == 'ru' else 'caffeine') in video.get_attribute('aria-label')
        page.keyboard.press('Escape')
    print('Demo links, languages and return to the 20-second film passed')
    page.goto(root)
    page.click('.launch')
    page.wait_for_url('**/studio/')
    assert page.evaluate("() => [document.documentElement.lang, model.atoms.length, opt.press]") == ['ru',1771,0]
    page.click('header h1 a')
    page.wait_for_url(root)
    assert page.locator('html').get_attribute('lang') == 'ru'
    page.set_viewport_size({'width': 360, 'height': 741})
    page.click('#menu')
    assert page.locator('#nav').is_visible()
    page.click('#nav a[href="#gallery"]')
    page.click('[data-set=molecules]')
    page.click('[href*="scene=caffeine"]')
    page.wait_for_url('**/studio/?scene=caffeine')
    assert page.evaluate("() => [scene.name, model.atoms.length, language]") == ['Caffeine',24,'ru']
    print('Direct links and language persistence passed')
    page.goto(root + '?lang=en')
    page.click('#menu')
    page.click('#nav [href="#downloads"]')
    for item in page.locator('a[download]').all():
        with page.expect_download() as info:
            item.click()
        file = info.value
        assert file.path().read_bytes() == (SITE/'downloads'/file.suggested_filename).read_bytes()
    print('Downloads passed')
    page.evaluate("() => localStorage.clear()")
    page.set_viewport_size({'width': 1060, 'height': 780})


def imports(page, root):
    """Offline browser regression using a tiny synthetic two-model entry."""
    cif = b"""data_4HHB
_entry.id 4HHB
_pdbx_struct_assembly.id 1
_pdbx_struct_assembly.oligomeric_count 2
_pdbx_struct_assembly_gen.assembly_id 1
_pdbx_struct_assembly_gen.oper_expression '(1-2)'
_pdbx_struct_assembly_gen.asym_id_list AA
loop_
_pdbx_struct_oper_list.id
_pdbx_struct_oper_list.matrix[1][1]
_pdbx_struct_oper_list.matrix[1][2]
_pdbx_struct_oper_list.matrix[1][3]
_pdbx_struct_oper_list.vector[1]
_pdbx_struct_oper_list.matrix[2][1]
_pdbx_struct_oper_list.matrix[2][2]
_pdbx_struct_oper_list.matrix[2][3]
_pdbx_struct_oper_list.vector[2]
_pdbx_struct_oper_list.matrix[3][1]
_pdbx_struct_oper_list.matrix[3][2]
_pdbx_struct_oper_list.matrix[3][3]
_pdbx_struct_oper_list.vector[3]
1 1 0 0 0 0 1 0 0 0 0 1 0
2 1 0 0 0 0 1 0 8 0 0 1 0
loop_
_atom_site.group_PDB
_atom_site.type_symbol
_atom_site.label_atom_id
_atom_site.label_comp_id
_atom_site.label_asym_id
_atom_site.auth_seq_id
_atom_site.Cartn_x
_atom_site.Cartn_y
_atom_site.Cartn_z
_atom_site.pdbx_PDB_model_num
ATOM C CA GLY AA 1 0 0 0 1
ATOM C CA GLY AA 2 3.8 0 0 1
ATOM C CA GLY AA 3 7 0 1 1
HETATM O O HOH AA 4 5 1 2 1
ATOM C CA GLY AA 1 9 9 9 2
"""
    # Keep CI deterministic. The request must still pass the real editor CSP.
    endpoint = 'https://files.rcsb.org/download/'
    requests = []
    waiting = []

    def respond(route):
        req = route.request
        requests.append(req.url)
        assert req.method == 'GET' and 'referer' not in req.headers
        if req.url == endpoint + '1UBQ.cif':
            waiting.append(route)
            return
        status = 200 if req.url == endpoint + '4HHB.cif' else 404
        route.fulfill(status=status, headers={'access-control-allow-origin': '*'}, body=cif)

    page.route(endpoint + '**', respond)
    page.goto(root + 'studio/?lang=ru')
    page.set_viewport_size({'width': 320, 'height': 720})
    page.click('#lookup')
    page.click('#pdbExamples button:first-of-type')
    assert page.input_value('#pdbID') == '4HHB'
    assert page.locator('#pdbDialog').evaluate('d => d.scrollWidth === d.clientWidth')
    assert page.evaluate('() => document.documentElement.scrollWidth === innerWidth')
    page.fill('#pdbID', '../4hhb')
    page.keyboard.press('Enter')
    page.wait_for_selector('#pdbMessage.error')
    assert not requests and 'Введите' in page.inner_text('#pdbMessage')
    page.fill('#pdbID', 'pdb_00004hhb')
    page.keyboard.press('Enter')
    page.wait_for_selector('#pdbDialog', state='hidden')
    assert requests == [endpoint + '4HHB.cif']
    assert page.get_attribute('#name a', 'href') == 'https://www.rcsb.org/structure/4HHB'
    assert page.evaluate('() => [scene.atoms.length,model.atoms.length,model.chains]') == [4, 3, ['AA']]
    page.click('#pickParts')
    page.select_option('#assembly', '1')
    assert page.locator('#partsDialog').evaluate('d => d.scrollWidth === d.clientWidth')
    assert 'Сборка 1' in page.inner_text('#assembly')
    page.click('#clearChains')
    assert page.locator('#applyParts').is_disabled()
    page.click('#allChains')
    page.click('#applyParts')
    assert page.evaluate('() => [model.atoms.length,model.chains]') == [6, ['AA','AA-2']]
    page.click('#pickParts')
    page.get_by_role('button', name='Только цепь AA-2', exact=True).click()
    page.click('#applyParts')
    assert page.evaluate('() => [model.atoms.length,model.chains]') == [3, ['AA-2']]
    page.click('header [lang=en]')
    assert 'Model 1' in page.inner_text('#meta')
    assert 'Assembly 1' in page.inner_text('#meta')
    page.click('#pickParts')
    page.select_option('#assembly', '')
    page.keyboard.press('Escape')
    assert page.evaluate("() => scene.selection.names.join() === 'AA-2'")
    page.select_option('#protein','initial')
    page.select_option('#protein','file')
    assert page.evaluate("() => model.chains.join() === 'AA-2'")
    page.click('#pickParts')
    page.select_option('#assembly', '')
    page.click('#applyParts')
    assert page.evaluate("() => !scene.selection && model.chains.join() === 'AA'")
    assert len(requests) == 1
    page.click('#lookup')
    page.fill('#pdbID', '1bad')
    page.click('#pdbLoad')
    page.wait_for_selector('#pdbMessage.error')
    assert 'not found' in page.inner_text('#pdbMessage')
    page.fill('#pdbID', '1ubq')
    with page.expect_request(endpoint + '1UBQ.cif'):
        page.click('#pdbLoad')
    page.keyboard.press('Escape')
    page.wait_for_selector('#pdbDialog', state='hidden')
    assert waiting and page.evaluate("() => scene.pdbID === '4HHB'")
    waiting[0].abort()
    for filename in ['local.cif', 'local.mmcif', 'local.cif.gz', 'local.mmcif.gz']:
        data = gzip.compress(cif) if filename.endswith('.gz') else cif
        page.set_input_files('#file', {'name':filename, 'mimeType':'application/octet-stream','buffer':data})
        page.wait_for_function("() => !$('open').disabled")
        assert page.evaluate("() => scene.name === 'local' && scene.atoms.length === 4 && !scene.pdbID")
        assert not page.locator('#name a').count()
        page.select_option('#protein', 'initial')
    page.set_input_files('#file', {'name':'bad.cif','mimeType':'text/plain','buffer':b'data_empty'})
    page.wait_for_selector('#alert')
    assert 'mmCIF' in page.inner_text('#alert') and page.input_value('#protein') == 'initial'
    assert len(requests) == 3
    page.select_option('#protein', page.evaluate("String(collection.findIndex(p => p.id==='4HHB'))"))
    page.click('#pickParts')
    assert page.input_value('#pdbID') == '4HHB' and len(requests) == 3
    page.click('#pdbLoad')
    page.wait_for_selector('#partsDialog[open]')
    assert len(requests) == 4 and page.locator('#assembly option').count() == 2
    page.click('#closeParts')
    scenes(page, root, requests, cif)
    page.unroute(endpoint + '**', respond)
    page.set_viewport_size({'width': 1060, 'height': 780})
    print('PDB ID, local files, biological assemblies, chain selection and cancellation passed')


def scenes(page, root, requests, cif):
    """Check both entry points with the same intercepted PDB response."""
    base = root + 'studio/'
    count = len(requests)
    page.goto(base + '?pdb=4hhb&assembly=1&chain=AA-2&render=riso&color=chains&lang=ru')
    page.wait_for_function("() => scene.pdbID === '4HHB'")
    assert page.evaluate('() => [model.chains, opt.press, opt.mode]') == [['AA-2'], 1, 'chains']
    page.select_option('#track', 'steady')
    page.evaluate("""() => {
      Object.assign(pose,{yaw:1.04,pitch:-.27,x:.09,y:.08,zoom:1.38});
      $('chroma').value='#026d56';$('chroma').oninput();
      $('period').value='13';$('period').dispatchEvent(new Event('input'));
    }""")
    page.click('#sceneMenu')
    assert page.locator('#sceneDialog').evaluate('d => d.scrollWidth === d.clientWidth')
    url = page.input_value('#sceneURL')
    assert url.startswith(base + '?pdb=4HHB&assembly=1&chain=AA-2&') and '#v1=' in url
    state = '() => [captureScene(),model.chains,model.atoms.map(a=>a.xyz)]'
    expected = page.evaluate(state)
    with page.expect_download() as save:
        page.click('#saveScene')
    file = save.value
    assert file.suggested_filename == 'glint-scene.json'
    doc = json.loads(file.path().read_bytes())
    assert len(doc['structure']['atoms']) == 4 and 'selection' not in doc['structure']

    page.goto(url)
    page.wait_for_function("() => scene.pdbID === '4HHB'")
    assert page.evaluate(state) == expected
    assert len(requests) == count + 2
    page.select_option('#protein', 'mol0')
    page.click('#sceneMenu')
    page.set_input_files('#sceneFile', file.path())
    page.wait_for_selector('#sceneDialog', state='hidden')
    assert page.evaluate(state) == expected
    page.click('#pickParts')
    page.click('#allChains')
    page.click('#applyParts')
    assert page.evaluate('() => model.chains') == ['AA','AA-2']

    # Invalid selections must not silently open the whole structure.
    previous = page.evaluate(state)
    doc['chains'] = ['AA', 'bad']
    page.set_input_files('#file', {'name':'bad.json','mimeType':'application/json',
                                   'buffer':json.dumps(doc).encode()})
    page.wait_for_selector('#alert')
    assert page.evaluate(state) == previous
    page.set_input_files('#file', {'name':'local.cif','mimeType':'text/plain','buffer':cif})
    page.wait_for_function("() => scene.name === 'local'")
    page.click('#sceneMenu')
    assert page.is_hidden('#linkTools') and not page.input_value('#sceneURL')
    page.keyboard.press('Escape')

    page.goto(base + '?scene=caffeine')
    page.select_option('#stylePreset', '14')
    page.select_option('#layout', 'duet')
    page.select_option('#geometry', 'fill')
    page.click('#sceneMenu')
    url = page.input_value('#sceneURL')
    expected = page.evaluate(state)
    page.goto(url)
    assert page.evaluate(state) == expected
    assert len(requests) == count + 2
    print('Scene URLs and JSON restored camera, settings, chains, colours and offline coordinates')


def fallback(page,root):
    page.add_init_script("""HTMLCanvasElement.prototype.getContext = () => null;
        Object.defineProperty(window, 'localStorage', {get: () => { throw Error('unavailable') }})""")
    page.goto(root + '?lang=ru')
    page.wait_for_selector('html[lang=ru]')
    assert page.locator('#fallback').evaluate('img => !!img.naturalWidth')
    assert page.locator('#transport').is_hidden()
    assert page.locator('.launch').get_attribute('href').endswith('studio/?lang=ru')
    for lang in ['ru','en']:
        page.click('.language [lang=' + lang + ']')
        for width in [320,360,375,390,396,412,480,481,535,540,640,740,741,768,819,851,980,981,1024,1130,1280,1440,1920]:
            page.set_viewport_size({'width': width, 'height':800})
            issues = page.evaluate("""() => {
              const bad = []
              document.getElementById('molecules').hidden = false
              for (const selector of ['.wrap','.actions','.cap','.foot','h1','figcaption','body']) {
                for (const el of document.querySelectorAll(selector)) {
                  if (el.scrollWidth > el.clientWidth + 2) bad.push(selector)
                }
              }
              return bad
            }""")
            assert not issues,(lang,width,issues)
    page.click('.launch')
    page.wait_for_selector('#compat img')
    assert page.locator('#compat img').evaluate('img => !!img.naturalWidth')
    assert page.locator('main').is_hidden()
    assert page.locator('#compat [lang=en]').first.is_visible()
    page.click('#other-lang')
    page.wait_for_selector('#compat[lang=ru]')
    page.click('#compat .return')
    page.wait_for_url('**/?lang=ru#gallery')
    print('Static fallback, storage disabled and responsive widths passed')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('chrome')
    parser.add_argument('--images', action='store_true')
    args = parser.parse_args()
    handler = partial(SimpleHTTPRequestHandler, directory=SITE.parent)
    server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        root = f'http://127.0.0.1:{server.server_port}/pages/'
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=args.chrome,
                args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
            page = browser.new_page(locale='en-US', reduced_motion='reduce',
                                    viewport={'width': 1060, 'height': 780})
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            landing(page, root)
            examples(page, root, args.images)
            imports(page,root)
            compare(page, root, args.images)
            fallback(page,root)
            static_plates(page, root)
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
