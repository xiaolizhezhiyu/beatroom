"""Integrate the drummer into a stage source string. Standalone use only checks or exports a copy."""
from pathlib import Path
import argparse
import subprocess

src = Path(__file__).resolve().parent
begin = '  // BEGIN DRUM PERFORMANCE'
end = '  // END DRUM PERFORMANCE'


def integrate(s):
    part = (src / 'drumAct.part').read_text('utf-8-sig').rstrip()
    block = begin + '\n' + part + '\n' + end
    if begin in s:
        i = s.index(begin)
        return s[:i] + block + s[s.index(end, i) + len(end):]

    def change(before, after):
        nonlocal s
        if s.count(before) != 1:
            raise ValueError(f'Expected one match for {before!r}, found {s.count(before)}')
        s = s.replace(before, after, 1)

    def span(start, stop, after=''):
        i = s.index(start)
        j = s.index(stop, i + len(start))
        change(s[i:j], after)

    # Keep the kick's support and axle. The footboards and linkage move independently.
    change('[[0,-.486],[-1.656,-1.36]]', '[[0,-.486]]')
    span('      const board=group(0,.091,-.23,p);', '      for(const s of [-1,1])cyl(.018,.319,')
    change('      rod([0,.326,0],[0,.154,-.041],.019,graphite,p)\n', '')
    span('    rod([0,.384,-.486]', '    const bronzeMap=')
    # Keep the front plates clear of the stick return paths. The small rear splash
    # sits on a separate lateral boom so the ride can be played without striking it.
    change('[-1.424,2.428,-.26,.677,-1.82,-.044],[1.561,2.385,-.365,.737,1.944,-.081]',
           '[-1.532,2.478,.117,.677,-1.957,.397],[1.598,2.384,.083,.737,1.945,.428]')
    change('[1.07,2.642,-1.196,.541,1.421,-1.654]', '[1.426,2.676,-1.73,.453,1.701,-1.888]')
    change('bumpScale:.005,roughness:.33,metalness:.49', 'bumpScale:.0021,roughness:.455,metalness:.54')
    # The lower hat is fixed to the stand. Only the upper hat follows the foot pedal.
    change('      if(hat)add(disc,bronze,0,-.036,0,g).scale.set(r,-r,r);',
           '      if(hat){const bottom=group(x,y-.036,z,drum);bottom.rotation.z=g.rotation.z;\n'
           '        add(disc,bronze,0,0,0,bottom).scale.set(r,-r,r)}')
    change('    }else for(const k of [-1,1]){\n      rod([.18*k,.76,0]',
           '    }else if(!rabbit)for(const k of [-1,1]){\n      rod([.18*k,.76,0]')
    # Preserve the named hand groups and the anchor used by integrate_strings.py.
    span('    if(rabbit)for(let j=0;j<2;j++){', '    figures.push({a,',
         '    if(rabbit)for(let j=0;j<2;j++){hands[j].clear()}\n')
    span('          if(j===2){\n            for(let k=0;k<2;k++){', '\n          if(j===')
    change('  function animal(kind,', block + '\n  function animal(kind,')
    change('    const props=group(0,0,0,root);',
           '    actors[2].playDrums=setupDrumAct(actors[2],map.get(drum),cymbals.map(c=>map.get(c)),map.get(kick),i);\n'
           '    const props=group(0,0,0,root);')
    span('        a.drums.forEach((c,j)', '      }\n      // Cut to the on-stage',
         '        a.actors[2].playDrums(live?playhead:-1,moment,hit[1]);\n')
    return s


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--source', type=Path, default=src / 'stage.js')
    cli.add_argument('--out', type=Path)
    args = cli.parse_args()
    code = integrate(args.source.read_text('utf-8-sig'))
    subprocess.run(['node', '--check', '-'], input=code.encode('utf-8'), check=True)
    if args.out:
        args.out.write_text(code, encoding='utf-8')
    else:
        print('Drum stage verified in memory.')
