"""Rebuild the performance from the frozen pre-production sources and the rig components."""
from pathlib import Path
import sys, json,subprocess
src=Path(__file__).resolve().parent
base=src/'角色工程'
root=src.parent
def read(p):return p.read_text(encoding='utf-8-sig')
def replace(s,a,b):
    if s.count(a)!=1:raise ValueError((a,s.count(a)))
    return s.replace(a,b,1)
def section(s,a,b,new):
    i=s.index(a);j=s.index(b,i+len(a))
    return s[:i]+new+s[j:]
def acting():
    s=read(base/'acting.base')
    s=replace(s,'camera,song,pitch){','camera,song,pitch,voice,absolute){')
    s=replace(s,'      gx=mix(gx,clamp(fromPerformer',"""      const mark=absolute!=null&&absolute>=0?actor.instrumentLook?.(absolute-delay*60/TRACKS[song].bpm):null;
      if(mark){
        const weight=clamp(mark.weight)*(1-connection);
        gx=mix(gx,mark.x,weight);gy=mix(gy,mark.y,weight)
      }
      gx=mix(gx,clamp(fromPerformer""")
    s=replace(s,'const emphatic=clamp(expression*.64+accent*.71);','const emphatic=clamp(expression*.64+accent*.31+(singer?.22*voice.drive+.17*voice.attack:0));')
    s=replace(s,'const effort=clamp((singer?.18:.23)+.68*drive+.27*emphatic+.25*accent-.21*listen-.32*quiet)*(1-smile);',
       'const effort=clamp((singer?.132:.23)+.53*drive+.29*emphatic+.18*accent-.21*listen-.32*quiet+(singer?.22*voice.drive-.17*voice.breath:0))*(1-smile);')
    s=replace(s,'+.108*asym;', '+.108*asym;')
    s=replace(s,'brow.position.y=browY+', 'brow.position.y=browY+(singer?.014*voice.breath+.018*voice.attack:0)+')
    s=section(s,'    const level=showing?expression:0;', '  };\n}',"""    const open=singer?voice.jaw:clamp(.143*listen+.046*effort+.24*smile+.085*accent+.08*emphaticClose-.082);
    const round=singer?voice.round:clamp(.42*listen+.06*concentration);
    const curve=.039*smile-.012*effort-.011*quiet-.0018-.005*concentration;
    const spread=singer?voice.spread:.08*smile;
    const vocal=singer?voice:null;
    actor.shapeMouth({open,round,curve,asym,effort,smile,listen,spread,vocal})
""")
    s=replace(s,'    [3.15,6.95,10.14,13.83,17.74,21.02,23.66,23.96,26.86,30.95,34.16]', '    [3.15,6.95,10.14,13.83,17.74,21.02,23.66,23.96,26.86,30.95,34.16],\n    [1.23,4.67,7.61,10.92,12.33,12.64,16.94,20.37,24.69,29.12,34.25]')
    s=replace(s,'[15,-.43,-.58]]','[15,-.43,-.58]],\n    [[0,.27,-.64],[2.24,.63,-.41],[3.76,-.48,-.43],[5.32,-.224,.13],[8.07,.52,-.65],[10.24,-.28,-.44],[12.65,-.49,.06],[14.24,.3,-.74]]')
    s=replace(s,'drums?[-1.16,-2.65,.075]:[3.43,-.32,-.32]','drums?[-1.16,-2.65,.075]:keys?[3.43,-.32,-.32]:[actor.a.position.x,actor.a.position.z,-.18]')
    s=replace(s,'  const angle=(x,z,r)=>Math.atan2(Math.sin(Math.atan2(x,z)-r),Math.cos(Math.atan2(x,z)-r));',"""  const angle=(x,z,r)=>{
    const a=Math.atan2(x,z)-r,co=Math.cos(a);
    // A target moving behind the singer drops out of view before crossing the rear meridian.
    return Math.atan2(Math.sin(a),co)*ease((co+1)/.49)
  };""")
    s=replace(s,"const left=Math.max(seesBass,cueing*(lead.x<0?.89:.08));","const left=Math.max(seesBass,cueing*(.08+.81*ease((.41-lead.x)/.82)));")
    s=replace(s,"partnerAngle=left>seesKeys*.84?angle(bass.x-x,bass.z-z,r):angle(3.43-x,-.32-z,r);","partnerAngle=mix(angle(3.43-x,-.32-z,r),angle(bass.x-x,bass.z-z,r),ease(.5+(left-seesKeys*.84)*2.75));")
    return s
def perform(s):
    s=replace(s,'  function performRig(actor,j,p,moment,beat,voice,accent,rhythm,phrasing){','  function performRig(actor,j,p,moment,beat,voice,accent,rhythm,phrasing,speech){')
    s=replace(s,'const hip=(j?.892:.951)-.033*beat+.052*bob-.33*sit-.107*fold-.047*pose+.024*accent;',
      'const hip=(j?.892:.951)-.019*beat+.046*bob-.33*sit-.107*fold-.047*pose+.013*accent+(j?0:.017*speech.breath-.011*speech.drive);')
    s=replace(s,'    const left=hands[0],right=hands[1];',"""    const left=hands[0],right=hands[1];
    const stress=speech.attack, breath=speech.breath, phonation=speech.drive;
    head.rotation.x+=.058*breath-.038*phonation+.013*stress;
    head.rotation.z+=.017*breath-.022*phonation;
    torso.rotation.x+=.034*phonation-.028*breath;
    torso.rotation.z-=.027*phonation*phrasing;""")
    s=replace(s,'    left.rotation.set(rx+.159*rhythm,ry,rz+.117*phrasing,\'YXZ\');',"""    const up=emphasis('up')+emphasis('point')+emphasis('reach');
    left.position.y+=.041*stress+.055*phonation*up+.031*breath;
    left.position.z+=.064*stress*up+.022*phonation;
    left.rotation.set(rx+.122*rhythm+.137*stress,ry-.053*phonation,rz+.097*phrasing+.152*breath,'YXZ');""")
    s=section(s,'    const mouth=actor.mouth.position.clone()', '    for(const [k,limb] of arms.entries()){',"""    // The capsule is aimed in head space. Follow turns and bows, keep a gap
    // at the lips, and lower the hand during instrumental phrases.
    const mouth=actor.mouth.position.clone().applyQuaternion(head.quaternion).add(head.position);
    const lower=1-speech.mic;
    const direction=vec(-.62-.034*phrasing,.585+.081*phonation,-.51).normalize()
      .lerp(vec(-.22,.67,.71).normalize(),lower).normalize();
    const offset=vec(.158+.009*rhythm,-.054-.043*speech.jaw,.128+.027*phonation).applyQuaternion(head.quaternion);
    const aim=mouth.add(offset);
    const hold=vec(.547+.032*rhythm,.012+.046*phrasing+.156*sit,.352+.122*sit-.103*step);
    right.position.copy(aim).addScaledVector(direction,-.264).lerp(hold,lower);
    right.quaternion.setFromUnitVectors(upAxis,direction);
""")
    s=replace(s,'const voice=sample(3,.018),low=', 'const singerTrack=readVocal(playhead),voice=singerTrack.drive,low=')
    s=replace(s,'        a.actors.forEach((actor,j)=>{',"""        const speech=live?singerTrack:readVocal(-1);
        a.actors.forEach((actor,j)=>{""")
    s=replace(s,'camera,i,live?pitch:.44);','camera,i,live?pitch:.44,speech,live?playhead:-1);')
    s=replace(s,'performRig(actor,j,marks[j],moment,beat,voice,accent,rhythm,phrasing);','performRig(actor,j,marks[j],moment,beat,voice,accent,rhythm,phrasing,speech);')
    return s
def integrate():
    s=read(base/'stage.base');m=read(base/'main.base')
    from integrate_strings import integrate as strings
    from integrate_drums import integrate as drums
    s=drums(strings(s))
    if (src/'integrate_camera.py').exists():
        from integrate_camera import integrate as cameras
        s,m=cameras(s,m)
    s=perform(s)
    if (src/'integrate_sculpt.py').exists():
        from integrate_sculpt import integrate as sculpt
        s=sculpt(s)
    if (src/'integrate_guest.py').exists():
        from integrate_guest import integrate as guest
        s,m=guest(s,m)
    from integrate_hands import integrate as hands
    s=hands(s)
    from integrate_listen import integrate as listen
    m,snd=listen(m)
    from integrate_solo import integrate as solo
    from integrate_audio import integrate as mix_part
    m=solo(m);snd=mix_part(snd)
    if (src/'integrate_render.py').exists():
        from integrate_render import integrate as render
        s=render(s)
    if (src/'integrate_wardrobe.py').exists():
        from integrate_wardrobe import apply
        s=apply(s)
    from integrate_masks import masks
    s=masks(s)
    from integrate_pose import apply as transfer_pose
    s=transfer_pose(s)
    from integrate_rooms import apply as rooms
    s,performance=rooms(s,acting())
    outputs={'stage.js':s,'main.js':m,'acting.js':performance,'sound.js':snd}
    for name,data in outputs.items():subprocess.run(['node','--check','-'],input=data.encode('utf8'),check=True)
    for name,data in outputs.items():(src/name).write_text(data,encoding='utf8')
    return outputs
if __name__=='__main__':print({k:len(v) for k,v in integrate().items()})
