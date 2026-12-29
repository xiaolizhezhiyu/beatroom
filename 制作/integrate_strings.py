"""Stage patch for the two pitched instruments. No source file is written unless --write is passed."""
from pathlib import Path
import sys, subprocess
src=Path(__file__).resolve().parent

def integrate(s):
    part=(src/'stringsKeys.part').read_text('utf-8-sig').rstrip()+'\n'
    if '// BEGIN STRINGS AND KEYS' in s:
        a=s.index('  // BEGIN STRINGS AND KEYS')
        b=s.index('  // END STRINGS AND KEYS',a)+len('  // END STRINGS AND KEYS')
        return s[:a]+part.rstrip()+s[b:]
    def change(a,b):
        nonlocal s
        if s.count(a)!=1: raise RuntimeError('Expected exactly one match for '+repr(a)+', found '+str(s.count(a)))
        s=s.replace(a,b,1)
    def section(a,b,body):
        nonlocal s
        i=s.index(a);j=s.index(b,i+len(a));s=s[:i]+body+s[j:]
    # Replace only the old string run and upgrade the bass to a five string B/E/A/D/G.
    change('const n=isBass?4:6,bridge=', 'const n=isBass?5:6,bridge=')
    change('const neckStart=-.125,heel=.085,tip=isBass?.053:.059;', 'const neckStart=-.125,heel=isBass?.092:.085,tip=isBass?.061:.059;')
    change('[[ -.414,0,4],[-.257,.034,2],[-.218,-.034,2]]','[[-.414,0,5],[-.257,.031,3],[-.218,-.046,2]]')
    change('const width=count===2?.086:.165;', 'const width=count<=3?(count===2?.072:.102):.165;')
    change('(isBass?.033:.025)', '(isBass?.0306:.025)')
    change('ny=v*(isBass?.081:.092)', 'ny=v*(isBass?.092:.092)')
    change('const gauge=(isBass?.0042:.0034)-j*(isBass?.00058:.00032);','const gauge=(isBass?.0047:.0034)-j*(isBass?.00056:.00032);')
    change('box(.046,isBass?.03:.019,.016,steel,sx,vy,.124,g);','box(.046,isBass?.027:.019,.016,steel,sx,vy,.124,g);')
    change('rod([sx-.023,vy,.14],[nut,ny,.134],gauge,chrome,g);','if(!isBass)rod([sx-.023,vy,.14],[nut,ny,.134],gauge,chrome,g);')
    change('  function animal(kind,',part+'  function animal(kind,')
    change('      const bass=group(-.022,.045,.434,torso);bass.rotation.z=.301;',"""      const bass=group(-.022,.045,.434,torso);bass.rotation.z=.301;
      bass.name='cat-five-string';""")
    section('      // The sleeved forearms stay attached', '    }\n    if(rabbit)for(let j=0;j<2;j++)', """      // The physical arm rigs are attached after all three sets have their own keys and strings.
      for(const hand of hands)hand.clear()
""")
    change('    if(panda)for(const [j,hand] of hands.entries()){\n      hand.position.z=.214;hand.position.y=.426;\n      hand.rotation.x=-.44;hand.rotation.z=j?-.31:.31\n    }','    if(panda)for(const hand of hands)hand.clear();')
    change('      box(.036,.037,.191,black,x-spacing/2+offset,.094,-.078,piano);','      movingKeys.push(box(.036,.037,.191,black,x-spacing/2+offset,.094,-.078,piano));')
    change('    root.traverse(o=>{\n      if(o.isMesh&&o.material.isMeshStandardMaterial){',"""    const ensemble=setupStringsKeys(actors,map.get(piano),movingKeys.map(k=>map.get(k)),i);
    root.traverse(o=>{
      if(o.isMesh&&o.material.isMeshStandardMaterial){""")
    change('    portraits.push({frame,','    portraits.push({ensemble,frame,')
    section('        const handSpread=.34+', '        a.dust.rotation.y=', '')
    section('          if(j===1){\n            actor.hands[0].rotation.x=0;', '          if(j<2)performRig(', """          if(j===3){
            actor.torso.position.y=.82+.012*Math.sin(moment*3);actor.torso.rotation.z=.015*sway
          }
""")
    change('          if(j<2)performRig(actor,j,marks[j],moment,beat,voice,accent,rhythm,phrasing);\n        });', """          if(j<2)performRig(actor,j,marks[j],moment,beat,voice,accent,rhythm,phrasing);
        });
        a.ensemble(live?playhead:null);""")
    return s

if __name__=='__main__':
    path=src/'stage.js'
    code=integrate(path.read_text('utf-8-sig'))
    subprocess.run(['node','--check','-'],input=code.encode('utf8'),check=True)
    if '--write' in sys.argv:
        path.write_text(code,encoding='utf8')
        print('Integrated into',path)
    elif '--out' in sys.argv:
        out=Path(sys.argv[sys.argv.index('--out')+1])
        out.write_text(code,encoding='utf8')
    else:print('Validated in memory; use --write or --out PATH.')
