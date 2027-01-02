"""Optional WebGL 2 smoke test. Run after build.py with a Chrome/Chromium executable."""
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
COMMON = """
  if (!$('alert').hidden) throw Error($('alert').textContent);
  pause();
  const draw=()=>{
    renderer.resize(256,256);
    renderer.draw(pose,forPress(opt));
    return renderer.pixels();
  };
  const same=(a,b)=>a.every((v,i)=>v===b[i]);
  const change=(key,value)=>{
    $(key).value=value;
    $(key).dispatchEvent(new Event('change'));
  };
  const edit=(key,value)=>{
    $(key).value=value;
    $(key).dispatchEvent(new Event('input'));
  };
  if (document.documentElement.scrollWidth>innerWidth) throw Error('Horizontal overflow');
"""
STUDIO = COMMON + """
  const picker=$('stylePreset');
  const ribbon=$('ribbonStyle');
  if(ribbon.offsetWidth)throw Error('Ribbon styles outside Ribbon');
  if (picker.querySelectorAll('optgroup').length!==3||picker.options.length!==37)throw Error('Style list');
  if(opt.press!==0||picker.value!=='')throw Error('Changed startup style');
  const original=draw();
  $('fxRiso').click();
  $('matchGallery').click();
  const riso=draw();
  $('autoML').click();
  if (same(riso,draw())) throw Error('Riso ML toggle');
  $('autoML').click();
  edit('risoA','#0fd312');
  if (same(riso,draw())) throw Error('Riso ink');
  $('fxRaster').click();
  const paper=draw();
  if (same(original,riso)||same(riso,paper)||opt.rasterLight!==2) throw Error('Finish selection');
  $('autoML').click();
  if (same(paper,draw())) throw Error('Raster ML toggle');
  $('autoML').click();
  for (const mode of ['1','0']) {
    change('rasterLight',mode);
    if(same(paper,draw()))throw Error('Raster highlight '+mode);
  }
  change('rasterLight','2');
  edit('pressDots',185);
  if(same(paper,draw()))throw Error('Raster dot size');
  edit('pressDots',100);
  if(!same(paper,draw()))throw Error('Raster settings restore');
  edit('keyInk','#449922');
  if (same(paper,draw())) throw Error('Raster ink');
  for(const name of finishes){
    $(name).click();
    if(opt.press===2){$('showDisc').click();$('showGrain').click();}
    change('backgroundHex','123456');
    if (!same(draw().slice(0,4),[18,52,86,255]))throw Error('Background '+name);
    $('autoPaper').click();
    if (same(draw().slice(0,4),[18,52,86,255]))throw Error('Auto '+name);
  }
  $('fxRiso').click();
  if($('risoA').value!=='#0fd312')throw Error('Lost Riso ink');
  edit('line','1.45');
  change('protein','1');
  edit('line','1.30');
  $('prev').click();
  if(opt.line!==1.30)throw Error('Gallery detail override');
  change('protein','initial');
  if(opt.line!==1.45||$('risoA').value!=='#0fd312'||model.atoms.length!==1771)throw Error('Source change');
  change('mode','element');
  if(activePress(opt)!==1)throw Error('Element finish');
  change('mode','chains');
  edit('chroma','#2288cc');
  change('layout','duet');
  drawStage(false);
  if(renderer.variants.size!==2)throw Error('Per-mode chain colours');
  change('layout','single');
  change('mode','segments');
  opt.pressMix=0;
  const off=draw();
  opt.press=0;
  if (!same(draw(),off)) throw Error('Mix zero');
  edit('angle','82');
  edit('period','12');
  const views=new Set();
  for(const entry of atlasStyles){
    change('stylePreset',entry.id);
    if(picker.value!==entry.id||opt.press!==entry.settings.press)throw Error('Select '+entry.id);
    if(opt.mode==='reference'||opt.period!==12||Math.abs(pose.yaw-82*TAU/360)>.00001)throw Error('State');
    renderer.resize(128,128);
    renderer.draw(pose,forPress(opt));
    const pixels=renderer.pixels();
    views.add(pixels.reduce((h,v)=>Math.imul(h^v,16777619),2166136261));
  }
  if(views.size!==36)throw Error('Duplicate designs');
  change('stylePreset','02');
  edit('risoA','#ff1155');
  if(picker.value!=='')throw Error('Manual edit');
  change('stylePreset','02');
  if($('risoA').value!=='#006456')throw Error('Restore ink');
  change('protein','0');
  if(opt.mode!=='reference'||picker.value!=='02')throw Error('Gallery fallback');
  change('protein','initial');
  if(opt.mode!=='segments'||picker.value!=='02')throw Error('Imported fallback');
  $('reset').click();$('fit').click();
  if(!same(original,draw()))throw Error('Reset to original');
  $('fxRibbon').click();
  const copper=draw();
  if(opt.press!==3||opt.ligands!=='copper'||same(original,copper))throw Error('Ribbon startup');
  if(!renderer.ribbon.body||renderer.ribbon.total===renderer.ribbon.body)throw Error('Missing CRO');
  if(!ribbon.offsetWidth||picker.offsetWidth||ribbon.value!=='default'||ribbon.options.length!==8)
    throw Error('Ribbon style list');
  const paints=new Set(),backbone=renderer.ribbon.model;
  for(const entry of ribbonPresets){
    change('ribbonStyle',entry.id);
    const rgba=draw();
    if(ribbon.value!==entry.id||$('ligands').value!==entry.ligands||
       $('background').value!==entry.paint.background||renderer.ribbon.model!==backbone)
      throw Error('Ribbon style '+entry.title);
    paints.add(rgba.reduce((h,v)=>Math.imul(h^v,16777619),2166136261));
  }
  if(paints.size!==6)throw Error('Duplicate Ribbon styles');
  edit('sand','#123456');
  if(ribbon.value!=='')throw Error('Ribbon custom colour');
  change('ribbonStyle','05');
  const tide=draw();
  $('fxRiso').click();$('fxRibbon').click();
  if(ribbon.value!=='05'||!same(tide,draw()))throw Error('Lost Ribbon style');
  change('ribbonStyle','default');
  if(!same(copper,draw()))throw Error('Original Ribbon colours');
  change('ribbonStyle','02');$('clearPalette').click();
  if(ribbon.value!=='default'||opt.ligands!=='copper'||!same(copper,draw()))
    throw Error('Ribbon reset');
  change('ligands','jade');
  const jade=draw();
  if(same(jade,copper))throw Error('Jade');
  change('ligands','hidden');
  const hidden=draw();
  if(same(hidden,copper)||same(hidden,jade))throw Error('Hidden ligand');
  if(!hidden.some((b,i)=>i%4===0&&b<100))throw Error('Missing backbone');
  change('ligands','copper');
  if(!same(copper,draw()))throw Error('Camera changed on ligand selection');
  renderer.draw(pose,forPress(opt),true);
  const rgba=renderer.pixels();
  if(rgba[3]||!rgba.some((b,i)=>i%4===3&&b===255))throw Error('Ribbon alpha');
  $('fxOriginal').click();
  if(!same(original,draw()))throw Error('Glint after Ribbon');
  $('fxTempera').click();
  const matte=draw();
  if(opt.graphic!==.57||!$('graphic').offsetWidth||$('pressMix').offsetWidth)throw Error('Tempera UI');
  edit('graphic','0');
  const glaze=draw();
  edit('graphic','100');
  if(same(draw(),glaze)||same(matte,glaze))throw Error('Tempera graphic detail');
  edit('graphic','57');
  change('pigments','Rose · Indigo');
  const indigo=draw();
  $('swapPigments').click();
  if(same(matte,indigo)||same(indigo,draw()))throw Error('Tempera inks');
  $('swapPigments').click();
  edit('partition','-60');
  if(same(indigo,draw()))throw Error('Tempera balance');
  edit('partition','0');
  $('clearPalette').click();
  if(!same(matte,draw()))throw Error('Tempera reset');
  $('fxOriginal').click();
  if(!same(original,draw()))throw Error('WebGL state after Tempera');
  change('protein','mol2');
  if(!model.small||model.atoms.length!==12||opt.mode!=='element')throw Error('Benzene');
  $('fxTempera').click();
  edit('facets','0');edit('graphic','82');
  change('protein','initial');
  if($('facets').offsetWidth||!$('partition').offsetWidth||$('graphic').value!=='57')
    throw Error('Protein controls after Pigment II');
  change('protein','mol2');
  if($('facets').value!=='0'||$('graphic').value!=='82')throw Error('Pigment II settings lost');
  $('fxOriginal').click();
  change('showH','hide');
  change('protein','initial');
  if(model.small||opt.hydrogen||opt.mode!=='segments'||!same(original,draw()))throw Error('Return to GFP');
"""
VIEWER = COMMON + """
  if($('layout').value!=='duet'||!reference)throw Error('Gallery startup');
  $('fxRibbon').click();
  if($('layout').value!=='single')throw Error('Ribbon layout');
  change('protein','10');
  const copper=draw();
  edit('angle','90');
  if(same(copper,draw()))throw Error('Ribbon turn');
  edit('angle','0');
  change('ligands','hidden');
  if(same(copper,draw()))throw Error('Heme not hidden');
  change('ribbonStyle','02');
  change('protein','23');
  if(opt.ligands!=='hidden'||$('ribbonStyle').value!=='02')throw Error('Ribbon settings lost');
  draw();
  change('protein','0');
  change('layout','duet');
  const read=id=>{
    const c=$(id);
    return c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  };
  edit('angle','123');
  drawStage(false);
  const a=read('left'),b=read('right');
  if(same(a,b))throw Error('Two styles');
  $('pane1').click();
  edit('disc','#3311bb');edit('background','#123456');
  drawStage(false);
  if(!same(a,read('left'))||same(b,read('right')))throw Error('Editing wrong pane');
  $('next').click();
  if($('disc').value!=='#3311bb'||$('protein').value!=='1')throw Error('Lost palette');
  $('prev').click();edit('angle','123');
  change('layout','light');
  for(const finish of ['fxRaster','fxRiso']){
    $(finish).click();
    $('autoPower').click();drawStage(false);
    if(same(read('left'),read('right')))throw Error('No ML difference');
    edit('lighting','0');drawStage(false);
    if(!same(read('left'),read('right')))throw Error('Zero strength mismatch');
  }
  if($('degrees').value!=='123°')throw Error('Camera changed');
  $('fxOriginal').click();
  if($('layout').value!=='single')throw Error('Glint switch');
  drawStage(false);
  if(renderer.gl.getError())throw Error('GL error');
  change('layout','duet');
  change('stylePreset','08');drawStage(false);
  const iris=read('left');
  change('stylePreset','14');drawStage(false);
  if(!same(iris,read('left'))||renderer.variants.size!==2)throw Error('Independent styles');
  const eclipse=read('right');
  $('pane0').click();drawStage(false);
  if($('stylePreset').value!=='08'||!same(eclipse,read('right')))throw Error('Re-select pane');
  $('next').click();
  if($('stylePreset').value!=='08')throw Error('Style lost on next protein');
  change('stylePreset','28');
  if($('layout').value!=='single'||opt.press!==0)throw Error('Glint preset');
"""


MOLECULES = COMMON + """
  if(!model.small||opt.press!==0||model.atoms.length!==14||model.bonds.length!==15||
     $('protein').value!=='mol0'||$('moleculeOptions').hidden||!$('structure').hidden)
    throw Error('Caffeine startup');
  const base=draw();
  change('showH','show');
  if(model.atoms.length!==24||model.bonds.length!==25||same(base,draw()))throw Error('Explicit H');
  change('showH','auto');
  if(!same(base,draw()))throw Error('Auto H');
  change('geometry','fill');
  if(model.rods.length||same(base,draw()))throw Error('Space filling');
  change('geometry','sticks');
  const prints=new Set();
  for(const name of finishes){
    $(name).click();
    const pixels=draw();
    prints.add(pixels.reduce((h,v)=>Math.imul(h^v,16777619),2166136261));
    change('atomColours','cpk');
    const cpk=draw();
    if(model.elementPalette!=='cpk'||same(pixels,cpk)||$('elementKey').textContent!=='CNO')throw Error('CPK '+name);
    change('showH','show');
    if($('elementKey').textContent!=='CHNO')throw Error('CPK legend '+name);
    change('showH','auto');
    change('atomColours','balance');
    const balance=draw();
    if(model.elementPalette!=='balance'||same(pixels,balance)||same(cpk,balance))throw Error('Balance '+name);
    const legend=[...$('elementKey').children].map(el=>el.style.getPropertyValue('--atom'));
    if(legend.join()!==[1,3,4].map(i=>balancePalettes[opt.press][i]).join())throw Error('Legend '+name);
    change('atomColours','style');
    if(model.elementPalette||!same(pixels,draw()))throw Error('Palette restore '+name);
    renderer.draw(pose,forPress(opt),true);
    const alpha=renderer.pixels().filter((_,i)=>i%4===3);
    if(alpha[0]||!alpha.includes(255))throw Error('Empty print '+name);
    edit('angle','82');
    if(same(draw(),pixels))throw Error('Static molecule '+name);
    edit('angle','0');
  }
  if(prints.size!==5||!renderer.ribbon.body)throw Error('Five finishes');
  $('fxTempera').click();
  if(!$('facets').offsetWidth||$('partition').offsetWidth||$('graphic').value!=='73'||
     $('facets').value!=='26')throw Error('Pigment II controls');
  const coat=draw();
  edit('facets','95');
  const planes=draw();
  edit('graphic','10');
  if(same(coat,planes)||same(planes,draw())||opt.graphic!==.57)throw Error('Pigment II sliders');
  edit('facets','26');
  edit('graphic','73');
  if(!same(coat,draw()))throw Error('Pigment II restore');
  $('fxRibbon').click();
  change('ribbonStyle','05');
  $('prev').click();
  if($('protein').value!=='mol15'||$('ribbonStyle').value!=='05')throw Error('Small gallery wrap');
  change('protein','mol8');
  if(model.rods.length!==7)throw Error('Acetonitrile');
  change('showH','hide');
  if(model.atoms.length!==3||model.rods.length!==4)throw Error('Filtered triple bond');
  change('layout','duet');
  change('stylePreset','02');
  if(opt.mode!=='element'||$('stylePreset').value!=='02')throw Error('Element preset fallback');
  change('stylePreset','14');
  drawStage(false);
  if($('left').toDataURL()===$('right').toDataURL())throw Error('Same ink on both prints');
  $('reset').click();
  if(!model.small||opt.smallHydrogen!=='auto'||opt.mode!=='element')throw Error('Small reset');
  if(renderer.gl.getError())throw Error('Small molecule GL error');
"""


def check(browser, folder, name, test):
    page = (ROOT / 'dist' / name).read_text('utf-8')
    script = """<script>
    try {
    """ + test + """
      document.body.textContent='GLINT_PASS';
    } catch (e) {
      document.body.textContent='GLINT_FAIL '+e.message+' '+e.stack;
    }
    </script>"""
    path = folder / name
    path.write_text(page.replace('</body>', script + '</body>'), encoding='utf-8')
    proc = subprocess.run([browser, '--headless', '--no-first-run', '--no-default-browser-check',
                           '--disable-background-networking', '--window-size=540,680',
                           '--user-data-dir=' + str(folder / 'profile'), '--dump-dom', path.as_uri()],
                          capture_output=True, timeout=40, check=True)
    if proc.stdout.split(b'<body>')[-1].split(b'</body>')[0].strip() != b'GLINT_PASS':
        tail = proc.stdout.split(b'<body>')[-1][:250].decode('utf-8', 'replace')
        raise RuntimeError(name + ' ' + tail)
    print('WebGL 2 passed', name)


PAGES = [('Glint-Inertia.html', STUDIO), ('Glint-360.html', VIEWER),
         ('Glint-Molecules.html', MOLECULES)]


def check_languages(chrome):
    """Translations must not touch the camera, styles, data or running animation."""
    page = chrome.new_page(viewport={'width': 1280, 'height': 800}, locale='de-DE')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto((ROOT / 'dist' / 'Glint-Inertia.html').as_uri())
    page.evaluate(r"""() => {
      const languageButton=code=>document.querySelector('header .language [lang="'+code+'"]');
      function check(code){
        if(document.documentElement.lang!==code||languageButton(code).getAttribute('aria-pressed')!=='true')
          throw Error('Language '+code);
        if(document.querySelectorAll('.language button[aria-pressed=true]').length!==2)
          throw Error('Expected one active language in each picker');
        if(document.documentElement.scrollWidth>innerWidth)throw Error('Overflow '+code);
      }
      check('en');
      if(/[А-Яа-я]/.test($('protein').textContent+$('stylePreset').textContent+$('ribbonStyle').textContent))
        throw Error('Untranslated gallery or presets');
      function label(id){return document.querySelector('label[for="'+id+'"]').textContent.trim();}
      if(label('stylePreset')!=='Preset'||label('ribbonStyle')!=='Preset'||label('preset')!=='Palette'||
         $('save').textContent!=='Save preset'||$('nativeInk').textContent!=='Original')
        throw Error('English preset and palette labels');
      pickSource('11');
      $('fxRaster').click();
      $('stylePreset').value='14';$('stylePreset').onchange();
      $('angle').value='83';$('angle').oninput({target:$('angle')});
      const original=JSON.stringify(styleData(opt)),camera=JSON.stringify(pose),source=model;
      languageButton('ru').click();check('ru');
      if(label('stylePreset')!=='Пресет'||label('ribbonStyle')!=='Пресет'||label('preset')!=='Палитра'||
         $('save').textContent!=='Сохранить пресет'||$('nativeInk').textContent!=='Исходная')
        throw Error('Russian preset and palette labels');
      if(!$('name').textContent.includes('Кальмодулин')||$('stylePreset').selectedOptions[0].text!=='14 · Затмение'||
         $('protein').value!=='11'||$('open').getAttribute('aria-label')!=='Открыть файл'||
         $('keyInk').title!=='Точки'||!$('lineVal')||!$('showDisc'))throw Error('Russian controls');
      if(original!==JSON.stringify(styleData(opt))||camera!==JSON.stringify(pose)||model!==source)
        throw Error('Switch changed scene');
      $('export').click();
      $('format').value='GIF';$('format').onchange();
      if($('render').textContent!=='Сохранить GIF'||!$('time').textContent.includes('цикл'))throw Error('Export');
      $('download').close();
      pickSource('mol0');start();
      const mark=started;
      languageButton('en').click();check('en');
      if(!playing||started!==mark||$('name').textContent!=='Caffeine'||$('play').getAttribute('aria-label')!=='Pause')
        throw Error('Playback changed');
      languageButton('ru').click();pause();
      if($('name').textContent!=='Кофеин'||!$('meta').textContent.includes('15 связей'))throw Error('Molecule caption');
      for(const [n,word] of [[1,'атом'],[2,'атома'],[5,'атомов'],[11,'атомов'],[21,'атом']]){
        if(quantity(n,'atom','atoms',['атом','атома','атомов'])!==n+' '+word)throw Error('Count '+n);
      }
    }""")
    page.set_viewport_size({'width': 768, 'height': 980})
    page.evaluate("""() => {
      const meta=$('meta'), bounds=meta.getBoundingClientRect();
      if(bounds.height>parseFloat(getComputedStyle(meta).lineHeight)+1 ||
         bounds.right>$('stage').getBoundingClientRect().right)
        throw Error('Caffeine formula and counts should fit on one line');
    }""")
    page.set_viewport_size({'width': 667, 'height': 320})
    page.locator('#save').scroll_into_view_if_needed()
    page.evaluate("""() => {
      const rect=$('save').getBoundingClientRect();
      if(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)!==$('save'))
        throw Error('Landscape stage covers style controls');
    }""")
    # Some browsers disable localStorage for file URLs.
    saved = page.evaluate("() => {try{return localStorage.getItem(languageKey)}catch{return null}}")
    if saved:
        page.reload()
        if page.locator('html').get_attribute('lang') != 'ru':
            raise RuntimeError('Language was not restored')
    page.add_init_script("""Object.defineProperty(window,'localStorage',{get(){throw Error('Storage disabled')}})""")
    page.set_viewport_size({'width': 320, 'height': 700})
    page.reload()
    page.locator('header .language [lang=ru]').click()
    page.evaluate("""() => {
      if(document.documentElement.lang!=='ru'||document.documentElement.scrollWidth>innerWidth)
        throw Error('Narrow offline layout');
      warn(Error('Invalid MOL atom 7.'));
      if(!$('alert').textContent.includes('атома 7'))throw Error('Russian warning');
      document.querySelector('header .language [lang=en]').click();
      if($('alert').textContent!=='Invalid MOL atom 7.')throw Error('English warning');
    }""")
    if errors:
        raise RuntimeError(errors)
    page.close()
    print('Studio languages passed (source, camera, styles, playback, export, storage)', flush=True)


def check_playwright(browser):
    """Also exercise animation frames and modal transitions in the 10-view grid."""
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(executable_path=browser, headless=True,
                                    args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
        check_languages(chrome)
        for name, test in PAGES:
            page = chrome.new_page(viewport={'width': 540, 'height': 680})
            page.goto((ROOT / 'dist' / name).as_uri())
            page.evaluate('() => {' + test + '}')
            print('WebGL 2 passed', name, flush=True)
            page.close()
        page = chrome.new_page(viewport={'width': 390, 'height': 838}, locale='ru-RU')
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto((ROOT / 'dist' / 'Glint-Balance.html').as_uri())
        page.evaluate("""async () => {
          const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
          const grid=$('compare');
          if(!grid.open || grid.scrollWidth>innerWidth || $('substance').options.length!==16)
            throw Error('Comparison startup');
          const tiles=Array.from(grid.querySelectorAll('canvas'));
          if(tiles.length!==10)throw Error('Missing panels');
          function fingerprints(){
            return tiles.map(canvas=>{
              const {width:w,height:h}=canvas;
              const ctx=canvas.getContext('2d');
              const data=ctx.getImageData(0,0,w,h).data;
              if(!data[3]||new Set(data).size<12)throw Error('Empty panel');
              return data.reduce((h,v)=>Math.imul(h^v,16777619),2166136261);
            });
          }
          function rotate(deg){
            $('orbitAngle').value=deg;
            $('orbitAngle').dispatchEvent(new Event('input'));
          }
          const all=new Set();
          for(const hydrogen of [true,false]){
            if($('explicitH').checked!==hydrogen)$('explicitH').click();
            rotate(37);
            for(const button of ['nativeInk','balanceInk','cpkInk']){
              $(button).click();
              await frame();
              if($('orbitDegrees').value!=='37°'||$(button).getAttribute('aria-pressed')!=='true')
                throw Error('Changed angle or wrong mode');
              if(button==='balanceInk'&&Array.from(grid.querySelectorAll('.localKey')).some(
                   key=>key.textContent!==(hydrogen?'CHNO':'CNO')))throw Error('Element labels');
              for(const hash of fingerprints())all.add(hash);
            }
          }
          if(all.size!==60)throw Error('Expected 60 different views, saw '+all.size);
          $('balanceInk').click();
          await frame();
          const before=fingerprints();
          if(document.documentElement.lang!=='ru'||$('substance').selectedOptions[0].text!=='Кофеин')
            throw Error('Russian startup');
          grid.querySelector('.language [lang=en]').click();
          if($('substance').selectedOptions[0].text!=='Caffeine'||$('geometry0').textContent!=='Ball and stick'||
             !$('grid1').querySelector('canvas').getAttribute('aria-label').includes('Space filling')||
             $('explicitH').checked||$('orbitDegrees').value!=='37°'||fingerprints().some((hash,i)=>hash!==before[i]))
            throw Error('Translation changed the comparison');
          grid.querySelector('.language [lang=ru]').click();
          rotate(93);await frame();
          if(fingerprints().some((hash,i)=>hash===before[i]))throw Error('A panel did not turn');
          rotate(37);await frame();
          if(fingerprints().some((hash,i)=>hash!==before[i]))throw Error('Angle is not repeatable');
          $('goOrbit').click();await frame();
          grid.querySelector('.language [lang=en]').click();
          if($('goOrbit').textContent!=='Pause')throw Error('Comparison playback label');
          await frame();await frame();$('goOrbit').click();
          if($('orbitAngle').value==='37')throw Error('Orbit did not advance');
          $('substance').value='mol11';
          $('substance').dispatchEvent(new Event('change'));
          rotate(42);await frame();
          if($('chemFormula').textContent!=='CH₂Cl₂'||grid.querySelector('.localKey').textContent!=='CCl')
            throw Error('Gallery selection');
          const closed=new Promise(resolve=>grid.addEventListener('close',resolve,{once:true}));
          $('editOne').click();await closed;
          if($('name').textContent!=='Dichloromethane'||$('goCompare').textContent!=='Compare 10 views')
            throw Error('Studio language handoff');
          if($('protein').value!=='mol11'||!model.small||opt.atomColours!=='balance'||
             Math.abs(pose.yaw*360/TAU-42)>.01||opt.smallHydrogen!=='hide')throw Error('Studio handoff');
          $('goCompare').click();await frame();
          if(!grid.open||$('substance').value!=='mol11'||$('orbitDegrees').value!=='42°')
            throw Error('Comparison handoff');
        }""")
        if errors:
            raise RuntimeError(errors)
        print('WebGL 2 passed Glint-Balance.html (60 views, motion, gallery, studio)', flush=True)
        chrome.close()


if __name__ == '__main__':
    if sys.argv[1:2] == ['--playwright']:
        check_playwright(sys.argv[2] if len(sys.argv) > 2 else None)
    else:
        with tempfile.TemporaryDirectory(prefix='glint-browser-') as temp:
            for name, test in PAGES:
                check(sys.argv[1], Path(temp), name, test)
