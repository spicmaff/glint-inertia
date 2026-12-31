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
  change('protein','mol2');
  if(!model.small||model.atoms.length!==12||opt.mode!=='element')throw Error('Benzene');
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
    renderer.draw(pose,forPress(opt),true);
    const alpha=renderer.pixels().filter((_,i)=>i%4===3);
    if(alpha[0]||!alpha.includes(255))throw Error('Empty print '+name);
    edit('angle','82');
    if(same(draw(),pixels))throw Error('Static molecule '+name);
    edit('angle','0');
  }
  if(prints.size!==4||!renderer.ribbon.body)throw Error('Four finishes');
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


if __name__ == '__main__':
    with tempfile.TemporaryDirectory(prefix='glint-browser-') as temp:
        for name, test in [('Glint-Inertia.html', STUDIO), ('Glint-360.html', VIEWER),
                           ('Glint-Molecules.html', MOLECULES)]:
            check(sys.argv[1], Path(temp), name, test)
