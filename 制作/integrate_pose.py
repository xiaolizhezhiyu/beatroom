from pathlib import Path
here=Path(__file__).parent
def apply(s):
    def sub(a,b):
        nonlocal s
        assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
    sub('  function performRig(', (here/'动作/transfer.part').read_text('utf-8-sig')+'\n  function performRig(')
    sub('    const guest=actors[4];',"""    if(i===0)actors[0].stand=makeFloorStand(actors[0]);
    const guest=actors[4];""")
    sub('    for(let side=0;side<2;side++){\n      const k=side?1:-1,F=p.feet',"""    if(j===0)trackedSinger(actor,p,p.observed);
    for(let side=0;side<2;side++){
      const k=side?1:-1,F=p.feet""")
    sub('      const tilt=relay?.155:.123','      poses[0].observed=showing?opticalPose(playhead):null;\n      const tilt=relay?.155:.123')
    sub('        a.actors[2].playDrums(live?playhead:-1,moment,hit[1]);',"""        a.actors[2].playDrums(live?playhead:-1,moment,hit[1]);
        if(live)for(let role=1;role<5;role++)mappedBandHead(a.actors[role],role,poses[0].observed);
        a.actors[0].stand?.(live?playhead:-1);""")
    # Original performer holds the microphone in the anatomical right hand.
    sub('        const upper=group(0,0,0,torso),lower=group(0,0,0,torso),hand=group(0,0,0,torso);',"""        const armSpace=group(0,0,0,torso);armSpace.scale.x=-1;armSpace.name=k>0?'Right · live mic':'Left · gesture';
        const upper=group(0,0,0,armSpace),lower=group(0,0,0,armSpace),hand=group(0,0,0,armSpace);""")
    sub('const mouth=actor.mouth.position.clone().multiply(head.scale).applyQuaternion(head.quaternion).add(head.position);',"""const mirroredHead=head.quaternion.clone();mirroredHead.y*=-1;mirroredHead.z*=-1;
    const mouth=actor.mouth.position.clone().multiply(head.scale).applyQuaternion(mirroredHead).add(head.position);""")
    sub('vec(.183+.007*phrase,-.063-.023*phonation,.143+.018*phonation).applyQuaternion(head.quaternion)','vec(.19+.007*phrase,-.063-.023*phonation,.166+.018*phonation).applyQuaternion(mirroredHead)')
    sub('const lower=1-speech.mic;',"""const transfer=mark.observed,atTime=transfer?.sec??-1;
    const early=atTime>=0&&atTime<13?1-smooth((atTime-11.82)/.77):0;
    const lower=1-Math.max(speech.mic,atTime>11.82&&atTime<14?1:0)*(1-early);""")
    sub('    const shoulder=vec(-.392,.383,.028),delta=',"""    const measured=mark.observed;
    if(measured){
      const w=measured.wristOutWeight,front=clamp(measured.depth*1.61)*measured.depthWeight;
      const intent=clamp(point+lift+drive),liftY=.383+.545*measured.wristUp;
      const wx=Math.max(-1.16,Math.min(-.031,-.392-.55*measured.wristOut));
      const wy=Math.max(-.352,Math.min(1.095,liftY));
      const wz=Math.min(.79,.163+.58*front+.115*clamp(.6+measured.wristUp)+.17*clamp(.45-measured.wristOut));
      const apply=w*(.94-.39*intent);
      out[0]=lerp(out[0],wx,apply);
      out[1]=lerp(out[1],wy,apply);
      out[2]=lerp(out[2],wz,apply*.78);
      const chestClear=smooth((out[0]+.52)/.245),faceClear=smooth((out[1]-.38)/.29)*smooth((out[0]+.59)/.252);
      out[2]=lerp(out[2],Math.max(out[2],.434),chestClear);
      out[2]=lerp(out[2],Math.max(out[2],.615),faceClear)
    }
    // The leg targets are in actor space. Bring them into the mirrored shoulder
    // frame after knee IK so that a crouch and a seated pose have the same limits.
    const invBody=actor.torso.quaternion.clone().invert();
    const shoulderPoint=p=>{
      const q=p.clone().sub(actor.torso.position).applyQuaternion(invBody);
      q.x*=-1;return q
    };
    const knees=actor.legs.map(limb=>shoulderPoint(limb.lower.position));
    const softMax=(x,y,s=.025)=>.5*(x+y+Math.hypot(x-y,s));
    const low=smooth((.29-out[1])/.47);
    const high=smooth((out[1]-.29)/.39);
    const knee=knees[1];
    // Preserve the optical up/down accent. Low gestures pass outside a raised
    // knee, high gestures arc around the cheek rather than through the mask.
    const raised=smooth((knee.y+.35)/.29);
    const cross=smooth((out[0]+.63)/.40);
    const clearance=.594+.115*high+.074*raised;
    out[2]=softMax(out[2],.156+(clearance-.156)*smooth((out[0]+.76+.057*raised)/.365));
    const under=smooth((knee.y+.52-out[1])/.54);
    const edge=softMax(.548,-knee.x+.41);
    const lateral=softMax(.271+.416*high,softMax(.47*low+.15,.158+under*(edge-.158)));
    out[0]=-softMax(-out[0],lateral,.059);
    const shoulder=vec(-.392,.383,.028),delta=""")
    sub('const elbow=chain(arms[0],shoulder,left.position,vec(-.79,-.78,-.64),.419);',"""const pole=vec(-.79,-.78,-.64);
    if(measured)pole.lerp(vec(-.39-.75*measured.elbowOut,measured.elbowUp-.32,-.54),.77*measured.elbowOutWeight);
    pole.x-=.37+.28*low;
    pole.z+=.36+.66*cross+.24*raised;
    pole.y+=.41*raised;
    const elbow=chain(arms[0],shoulder,left.position,pole,.419);""")
    sub('chain(arms[1],base,gripRoot,vec(.8,-.88,-.52),.427);',"""const support=vec(.8,-.88,-.52);
    if(transfer)support.lerp(vec(.43+.64*transfer.micSide,transfer.micElbow-.58,-.49),.69*transfer.micSideWeight);
    const kneeRise=smooth((knees[0].y+.256)/.36);
    support.x+=.37+.51*kneeRise;support.z+=.29+.12*kneeRise;
    support.y+=.82*kneeRise+.49*smooth((knees[0].y+.026)/.14);
    chain(arms[1],base,gripRoot,support,.427);""")
    sub('      bias.slerp(Q(...p.slice(3,6)),linkNext?1:wrist);','      for(let ax=3;ax<6;ax++)out[ax]+=(p[ax]-rest[ax])*wrist;')
    sub('for(let n=6;n<12;n++)out[n]+=(p[n]-rest[n])*f;', 'for(let n=6;n<12;n++)out[n]+=(p[n]-rest[n])*f;')
    sub('if(moment<start-.54||moment>stop+.56)continue;', 'if(moment<start-.89||moment>stop+.92)continue;')
    sub('    bias.multiply(Q(.047*phrase','    bias.copy(Q(...out.slice(3,6)));\n    bias.multiply(Q(.047*phrase')
    return s

