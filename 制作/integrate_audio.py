"""Wire the part fader into the original Web Audio transport, after integrate_listen."""
from pathlib import Path
src=Path(__file__).resolve().parent
def integrate(snd):
    if 'function startPart(' in snd:return snd
    def change(old,new):
        nonlocal snd
        if snd.count(old)!=1:raise ValueError(('challenge audio',old,snd.count(old)))
        snd=snd.replace(old,new,1)
    hook='  function previewBuffer(index) {'
    change(hook,(src/'challenge-audio.part').read_text('utf-8-sig')+'\n'+hook)
    change('    source.start(when, offset, length);','    source.start(when, offset, length);\n    startPart(index,when,Math.max(0,relativeSeconds),length,fade,outro);')
    change('  function resetDeck() {','  function resetDeck() {\n    closePart(false);')
    change('  function stop() {','  function stop() {\n    closePart();')
    change('    const version=++spotVersion;', '    closePart();\n    const version=++spotVersion;')
    change('  return {solo,seek,spotState,unlock,','  return {preparePart,partHit,partUp,partState,solo,seek,spotState,unlock,')
    return snd

