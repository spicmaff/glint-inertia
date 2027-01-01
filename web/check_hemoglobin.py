"""Browser checks and print making for the hemoglobin page, run by check_site.py."""
import base64
import json
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

PRINTS = Path(__file__).resolve().parent / 'hemoglobin'


def settle(page):
    page.evaluate('() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))')


def posters(page):
    page.set_viewport_size({'width': 1600, 'height': 1100})
    size = page.add_style_tag(content='#models {width:1443px} #models article{width:481px}')
    for view in ['unit', 'assembly']:
        page.click(f'[data-view={view}]')
        settle(page)
        for plate in page.locator('#models article').all():
            name = plate.locator('img').get_attribute('src')
            data = plate.locator('canvas').evaluate("c => c.toDataURL('image/webp',.94)")
            assert data.startswith('data:image/webp;base64,')
            (PRINTS / name).write_bytes(base64.b64decode(data.split(',')[1]))
    size.evaluate('el => el.remove()')
    page.click('[data-view=unit]')
    page.set_viewport_size({'width': 1200, 'height': 800})
    # Typeset the social card with the page's actual models and labels.
    cover = page.add_style_tag(content="""
        .wrap{width:92%} header.wrap{height:74px} header nav,.lang,.studio,.hero p,
        .options,.caption a,.transport,.reading,#symmetry{display:none!important}
        .hero{height:150px;padding:27px 0 0} h1{margin-top:13px;font-size:66px}
        .lattice{width:16%} article{padding:16px 0 11px} .print{margin-top:0}
        .caption{margin-top:0} .caption strong{font-size:19px}
    """)
    settle(page)
    page.screenshot(path=PRINTS / 'cover.jpg', quality=94,
                    clip={'x': 0, 'y': 0, 'width': 1200, 'height': 630})
    cover.evaluate('el => el.remove()')


def compare(page, root, images):
    page.goto(root + 'hemoglobin/?lang=en')
    page.wait_for_selector('#models.live')
    assert page.get_attribute('#spin', 'title') == 'Rotate models'
    if images:
        posters(page)
    counts = page.locator('.caption b')
    assert counts.all_text_contents() == ['2', '4', '8']
    assert len(page.locator('#trace path').all()) == 2

    def frames():
        settle(page)
        return page.locator('#models canvas').evaluate_all("""canvases => canvases.map(c => {
            const gl = c.getContext('webgl2')
            if(gl.getError()) throw Error('WebGL error')
            const buffer = new Uint8Array(c.width*c.height*4)
            gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
            return buffer.reduce((sum,v)=>sum+v,0)
        })""")

    start = frames()
    assert min(start) > 0
    page.locator('#yaw').fill('90')
    assert all(a != b for a,b in zip(start,frames()))
    page.click('#reset')
    assert page.input_value('#yaw') == '0'
    page.click('#spin')
    page.wait_for_function("() => Number(document.querySelector('#yaw').value) > 0")
    page.click('#spin')
    page.click('[data-view=assembly]')
    page.click('button[lang=ru]')
    assert counts.all_text_contents() == ['4']*3
    assert 'view=assembly' in page.url and 'lang=ru' in page.url
    assert 'тетрамеров' in page.inner_text('#readingText')
    before = frames()
    page.click('[data-chain=beta]')
    assert all(a != b for a,b in zip(before,frames()))
    box = page.locator('canvas').first.bounding_box()
    x,y = box['x'] + box['width']/2, box['y'] + box['height']/2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x+55, y+15)
    page.mouse.up()
    settle(page)
    for link, pdb in zip(page.locator('.caption a').all(), ['1OUT', '2HHB', '1HV4']):
        link.focus()
        url = urlsplit(link.get_attribute('href'))
        query = parse_qs(url.query)
        assert query['pdb'] == [pdb] and query['assembly'] == ['1'] and query['lang'] == ['ru']
        assert url.path.endswith('/studio/') and url.fragment.startswith('v1=')
        state = json.loads(base64.urlsafe_b64decode(url.fragment[3:] + '==='))
        assert state['camera']['pitch'] > 0
        palette = state['style']['palettes'][0]['overrides']
        assert len(palette) == 4 and palette['A'] == '#d2cdbd' and palette['B'] == '#e87549'
    page.click('[data-view=unit]')
    assert counts.all_text_contents() == ['2', '4', '8']
    page.locator('#turn').fill('42')
    assert page.get_attribute('#copy', 'transform') == 'rotate(42)'
    page.click('#repeat')
    page.wait_for_function("() => document.querySelector('#copy').getAttribute('transform') === 'rotate(180)'")
    print('Hemoglobin models, rotation, highlights, Studio links and symmetry passed')


def static_plates(page, root):
    # The caller disables WebGL and access to local storage.
    page.goto(root + '?lang=ru')
    page.click('.atlas')
    page.wait_for_selector('html[lang=ru] .fallback')
    assert page.locator('.transport').is_hidden()
    assert page.locator('[data-chain=alpha]').is_disabled()
    for lang in ['ru','en']:
        page.click(f'button[lang={lang}]')
        for view in ['assembly', 'unit']:
            page.click(f'[data-view={view}]')
            page.wait_for_function("() => [...document.querySelectorAll('.print img')].every(i => i.complete && i.naturalWidth)")
            for width in [320,360,375,390,535,570,571,740,760,761,830,900,901,980,1100,1101,1280,1440,1920]:
                page.set_viewport_size({'width':width, 'height':820})
                issues = page.evaluate("""() => [...document.querySelectorAll(
                    'body,.wrap,h1,.switch,article,.caption,.turnTools,.entries'
                )].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.className || el.tagName)""")
                assert not issues,(lang,width,issues)
    page.goto(root + 'hemoglobin/?lang=ru&view=assembly')
    assert page.locator('.caption b').all_text_contents() == ['4']*3
    print('Hemoglobin fallback, languages, direct links and responsive layouts passed')
