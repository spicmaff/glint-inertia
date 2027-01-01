# Version: 1.0.0
# Author: Michael Fofonov
# License: MIT
"""Glint Inertia. Send one PyMOL selection to a local interactive print studio."""
import atexit
from html import escape
import json
from pathlib import Path
import sys
import tempfile
import webbrowser

__version__ = '1.0.0'
ROOT = Path(__file__).resolve().parent
LIMIT = 200000
_sessions = []


def gallery_file():
    """The ZIP keeps a copy of the public examples alongside the renderer."""
    bundled = ROOT / 'gallery.json'
    return bundled if bundled.is_file() else ROOT.parent / 'examples' / 'orbit' / 'structures.json'


def studio(scene=None, gallery=True, *, molecules_only=False, pdb_lookup=False):
    """Assemble a portable file. Never interpolate molecular data as executable JS."""
    html = (ROOT / 'studio.html').read_text(encoding='utf-8')
    html = html.replace('<!--version-->', __version__)
    # Keep the software notice with offline exports, including PyMOL snapshots.
    license_path = ROOT / 'LICENSE'
    if not license_path.is_file():
        license_path = ROOT.parent / 'LICENSE'
    # Let the sidebar wrap paragraphs at its own width.
    paragraphs = license_path.read_text('utf-8').strip().split('\n\n')
    notice = '\n\n'.join(' '.join(p.splitlines()) for p in paragraphs)
    html = html.replace('<!--mit-->', escape(notice, quote=False))
    # Only public builds opt into fetching coordinates. A private PyMOL
    # snapshot includes neither the request code nor permission to connect.
    if pdb_lookup:
        html = html.replace("connect-src 'none'", 'connect-src https://files.rcsb.org/download/')
    else:
        html = html.replace('<!--lookup.js-->', '').replace('<!--lookup.html-->', '')
        html = html.replace('<!--links.js-->', '')
    # Keep examples separate from private scene data. The studio expands one display model at a time.
    library = gallery_file().read_text('utf-8') if gallery and not molecules_only else '[]'
    html = assemble(html, scene)
    molecules = (ROOT / 'molecules.json').read_text('utf-8') if gallery else '[]'
    html = html.replace('<!--molecules-->', molecules.replace('<', r'\u003c').replace('>', r'\u003e'))
    return html.replace('<!--gallery-->', library.replace('<', r'\u003c').replace('>', r'\u003e'))


def assemble(html, scene):
    """Share the offline renderer between the plugin, demo and comparison viewer."""
    for resource in ('print.css', 'compare.css', 'compare.html', 'compare.js', 'locale.js', 'structure.js', 'molecules.js', 'inertia.js', 'lighting.js', 'light.json',
                     'mmcif.js', 'import.js', 'lookup.html', 'lookup.js', 'links.js',
                     'assemblies.js', 'selection.js', 'selection.html', 'selection.css',
                     'scenes.js', 'scenes.html', 'scenes.css',
                     'colours.js', 'gallery.js', 'presets.json', 'ribbon-presets.json', 'presets.js',
                     'tempera-mesh.js', 'tempera-renderer.js', 'tempera.vert', 'tempera.frag', 'tempera-post.frag',
                     'ribbon.json', 'ribbon.js', 'ribbon-renderer.js', 'renderer.js', 'sphere.vert', 'sphere.frag', 'print.frag', 'gif.js', 'studio.js'):
        if '<!--' + resource + '-->' not in html:
            continue
        html = html.replace('<!--' + resource + '-->', (ROOT / resource).read_text(encoding='utf-8'))
    data = json.dumps(scene, ensure_ascii=True, separators=(',', ':'), allow_nan=False)
    return html.replace('<!--scene-->', data.replace('<', r'\u003c').replace('>', r'\u003e').replace('&', r'\u0026'))


def snapshot(api, selection, state):
    """Capture coordinates with the visible rotation, but fit the selected atoms anew."""
    state = int(state)
    if state < 0:
        state = api.get_state()
    if state < 1:
        raise ValueError('Specify a single state (1 or higher) or -1 for current.')
    model = api.get_model(selection, state)
    if not model.atom:
        raise ValueError('No atoms in this selection and state.')
    if len(model.atom) > LIMIT:
        raise ValueError('Select fewer than 200,001 atoms, e.g. a single chain.')
    # Orthogonal camera rotation only. PyMOL stores the matrix in column-major order.
    view = list(api.get_view()[:9])
    colours = {}
    def get_colour(index):
        if index not in colours:
            rgb = api.get_color_tuple(index)
            colours[index] = [max(0, min(255, round(v * 255))) for v in rgb] if rgb else None
        return colours[index]
    # get_model has no reliable per-atom colour field. Match by object and index.
    mapping = {}
    api.iterate(selection, 'out[model, index] = color', space={'out': mapping})
    rows = []
    objects = set()
    for atom in model.atom:
        objects.add(atom.model)
        idx = mapping.get((atom.model, atom.index))
        rows.append([*(round(x, 4) for x in atom.coord), atom.symbol.upper(), atom.chain,
                     atom.resi, atom.resn, atom.name, atom.alt, int(atom.hetatm),
                     atom.model, get_colour(idx) if idx is not None else None, atom.segi,
                     getattr(atom, 'ss', '')])
    scene = dict(name=' + '.join(sorted(objects)), view=view, atoms=rows, state=state)
    if len(rows) <= 256 and getattr(model, 'bond', None):
        scene['bonds'] = [[*bond.index, bond.order] for bond in model.bond
                          if bond.order in (1, 2, 3, 4)]
    return scene


def glint(selection='enabled', state=-1, filename='', launch=1, gallery=1):
    """glint [selection [, state [, filename [, launch [, gallery]]]]]

    Snapshot the selection into a private temporary HTML file or a new explicit
    file. Explicit exports contain coordinates and are kept after PyMOL exits.
    """
    from pymol import cmd
    # An empty selection string opens the example collection without reading PyMOL.
    if not selection.strip() and not int(gallery):
        raise ValueError('Select atoms or enable the gallery.')
    scene = snapshot(cmd, selection, state) if selection.strip() else None
    html = studio(scene, bool(int(gallery)))
    if filename:
        path = Path(filename).expanduser().resolve()
        if path.suffix.lower() not in ('.html', '.htm'):
            raise ValueError('Use an .html filename.')
    else:
        folder = tempfile.TemporaryDirectory(prefix='glint-')
        _sessions.append(folder)
        path = Path(folder.name).resolve() / 'glint.html'
    with path.open('x', encoding='utf-8') as out:
        out.write(html)
    if int(launch):
        webbrowser.open_new_tab(path.as_uri())
    print('Glint Inertia — ' + str(path))
    return str(path)


def _launch():
    from pymol import cmd
    from pymol.Qt import QtWidgets as Q
    choices = list(dict.fromkeys(cmd.get_names('selections', enabled_only=1) +
                                ['enabled'] + cmd.get_names('objects') + ['all']))
    choices.append('Gallery · proteins and small molecules')
    selection, ok = Q.QInputDialog.getItem(None, 'Glint Inertia',
        'PyMOL selection · current state', choices, 0, True)
    if ok and selection.strip():
        try:
            glint('' if selection == choices[-1] else selection.strip())
        except Exception as exc:
            Q.QMessageBox.warning(None, 'Glint Inertia', str(exc))


def __init_plugin__(app=None):
    from pymol import plugins
    if getattr(plugins, 'HAVE_QT', True):
        plugins.addmenuitemqt('Glint Inertia', _launch)


def _cleanup():
    for session in _sessions:
        session.cleanup()


atexit.register(_cleanup)
if 'pymol' in sys.modules:
    from pymol import cmd
    cmd.extend('glint', glint)
