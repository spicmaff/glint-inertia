# Version: 0.2.0
"""Glint Inertia. Send one PyMOL selection to a local interactive print studio."""
import atexit
import json
from pathlib import Path
import sys
import tempfile
import webbrowser

ROOT = Path(__file__).resolve().parent
LIMIT = 200000
_sessions = []


def studio(scene=None):
    """Assemble a portable file. Never interpolate molecular data as executable JS."""
    html = (ROOT / 'studio.html').read_text(encoding='utf-8')
    return assemble(html, scene)


def assemble(html, scene):
    """Share the offline renderer between the plugin, demo and comparison viewer."""
    for resource in ('print.css', 'structure.js', 'inertia.js', 'lighting.js', 'light.json',
                     'renderer.js', 'sphere.vert', 'sphere.frag', 'print.frag', 'gif.js', 'studio.js'):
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
                     atom.model, get_colour(idx) if idx is not None else None, atom.segi])
    return dict(name=' + '.join(sorted(objects)), view=view, atoms=rows, state=state)


def glint(selection='enabled', state=-1, filename='', launch=1):
    """glint [selection [, state [, filename [, launch]]]]

    Snapshot the selection into a private temporary HTML file or a new explicit
    file. Explicit exports contain coordinates and are kept after PyMOL exits.
    """
    from pymol import cmd
    html = studio(snapshot(cmd, selection, state))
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
    selection, ok = Q.QInputDialog.getItem(None, 'Glint Inertia',
        'PyMOL selection · current state', choices, 0, True)
    if ok and selection.strip():
        try:
            glint(selection.strip())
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
