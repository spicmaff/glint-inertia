"""Optional WebGL 2 smoke test. Run after build.py with a Chrome/Chromium executable."""
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
STUDIO = """
  if (!$('alert').hidden) throw Error($('alert').textContent);
  const draw=()=>{
    renderer.resize(256,256);
    renderer.draw(pose,opt);
    return renderer.pixels();
  };
  const same=(a,b)=>a.every((v,i)=>v===b[i]);
  const original=draw();
  $('fxRiso').click();
  $('matchGallery').click();
  const riso=draw();
  $('autoML').click();
  if (same(riso,draw())) throw Error('Riso ML toggle');
  $('autoML').click();
  $('fxRaster').click();
  const paper=draw();
  if (same(original,riso)||same(riso,paper)||opt.rasterLight!==2) throw Error('Finish selection');
  $('autoML').click();
  if (same(paper,draw())) throw Error('Raster ML toggle');
  opt.pressMix=0;
  const off=draw();
  opt.press=0;
  if (!same(draw(),off)) throw Error('Mix zero');
"""
VIEWER = """
  if (!$('error').hidden) throw Error($('error').textContent);
  $('riso').click();
  $('angle').value='123';
  $('angle').oninput({target:$('angle')});
  drawPair(0);
  if (!$('error').hidden) throw Error($('error').textContent);
  const read=i=>ctx[i].getImageData(0,0,pads[i].width,pads[i].height).data;
  const equal=()=>{const a=read(0),b=read(1);return a.every((x,k)=>x===b[k]);};
  if (equal()) throw Error('No ML difference');
  $('power').oninput({target:{value:'0'}});
  drawPair(0);
  if (!equal()) throw Error('Zero strength mismatch');
  $('raster').click();
  $('reset').click();
  drawPair(0);
  if (equal() || $('degrees').textContent!=='123°') throw Error('Angle or lighting');
  $('both').click();
  $('next').click();
  drawPair(0);
  if (equal() || slot!==1) throw Error('Comparison');
"""


def check(browser, folder, name, test):
    page = (ROOT / 'dist' / name).read_text('utf-8')
    script = """<script>
    try {
    """ + test + """
      document.body.textContent='GLINT_PASS';
    } catch (e) {
      document.body.textContent='GLINT_FAIL '+e.message;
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
        for name, test in [('Glint-Inertia.html', STUDIO), ('Glint-360.html', VIEWER)]:
            check(sys.argv[1], Path(temp), name, test)
