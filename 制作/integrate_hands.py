from pathlib import Path
src=Path(__file__).resolve().parent
def integrate(s):
    def span(a,b,r):
        nonlocal s
        i=s.index(a);j=s.index(b,i+len(a));s=s[:i]+r+s[j:]
    def sub(a,b):
        nonlocal s
        if s.count(a)!=1:raise RuntimeError(('hands',a,s.count(a)))
        s=s.replace(a,b,1)
    sub('  function animal(kind,x,y,z,size,skin,jacket,rot){',(src/'leadHands.part').read_text(encoding='utf-8-sig')+'\n  function animal(kind,x,y,z,size,skin,jacket,rot){')
    span('          oval(hand,0,.014,0,.116,.129,.076,skin);','          const mic=group(0,0,0,hand);',"""          singerHands(hand,k,skin,brass)
        }else{
          singerHands(hand,k,skin,brass);
""")
    span('          for(let n=0;n<4;n++){\n            const h=.081-.052*n;', '        hands.push(hand);arms.push({upper,lower})',"""        }
""")
    span('  const gestures={','  function performRig(', """  // Low frequency performance envelope, independent of game frame rate.
  const touchEnergy=(()=>{
    const count=PHONES.length/12,curve=new Float32Array(count*3);
    for(let i=0;i<count;i++){
      let sum=0,a=0,b=0,c=0;
      for(let j=-18;j<=18;j+=2){
        const k=Math.min(count-1,Math.max(0,i+j))*12;
        const w=Math.exp(-j*j/132);
        sum+=w;a+=w*PHONES[k+7];b+=w*PHONES[k+6];c+=w*PHONES[k+9]
      }
      curve[i*3]=a/sum/255;curve[i*3+1]=b/sum/255;curve[i*3+2]=c/sum/255
    }
    return (t,k)=>{
      if(t==null||t<0)return 0;
      const x=Math.min(count-1.001,t*100),i=Math.floor(x);
      return lerp(curve[i*3+k],curve[i*3+3+k],x-i)
    }
  })();
""")
    sub('function performRig(actor,j,p,moment,beat,voice,accent,rhythm,phrasing,speech){','function performRig(actor,j,p,moment,beat,voice,accent,rhythm,phrasing,speech,absolute){')
    span('    // Animate the elbows first,','  let width,height,faces=', """    const stress=touchEnergy(absolute,0),soft=touchEnergy(absolute,1),breath=touchEnergy(absolute,2);
    head.rotation.x+=.058*breath-.038*soft+.013*stress;
    head.rotation.z+=.017*breath-.022*soft;
    torso.rotation.x+=.034*soft-.028*breath;
    torso.rotation.z-=.027*soft*phrasing;
    poseLeadHands(actor,p,beat,rhythm,phrasing,stress,soft,breath,speech,accent,moment);
  }

""")
    sub('performRig(actor,j,marks[j],moment,beat,voice,accent,rhythm,phrasing,speech);','performRig(actor,j,marks[j],moment,beat,voice,accent,rhythm,phrasing,speech,live?playhead:-1);')
    sub('    p.sit*=weight;', '    p.sit*=weight;p.handCues=[];')

    sub('  function singerHands(hand,k,skin,brass){',"""  // Bridge short breaths before smoothing. The microphone only returns to
  // the hip during instrumental rests, rather than pecking at every gap.
  const micLift=(()=>{
    const n=PHONES.length/12,hold=new Float32Array(n),y=new Float32Array(n);
    for(let i=0;i<n;i++){
      let v=0;
      for(let j=Math.max(0,i-27);j<=Math.min(n-1,i+10);j++)v=Math.max(v,PHONES[j*12+8]);
      hold[i]=v/255
    }
    const w=Array.from({length:55},(_,k)=>Math.exp(-((k-27)**2)/198));
    const sum=w.reduce((a,b)=>a+b,0);
    for(let i=0;i<n;i++){
      for(let j=0;j<w.length;j++)y[i]+=w[j]*hold[Math.max(0,Math.min(n-1,i+j-27))]/sum
    }
    return t=>{
      if(t==null||t<0)return 0;
      const q=Math.min(n-1.001,t*100),i=Math.floor(q);return Math.min(1,lerp(y[i],y[i+1],q-i))
    }
  })();
  function singerHands(hand,k,skin,brass){""")
    sub('poseLeadHands(actor,p,beat,rhythm,phrasing,stress,soft,breath,speech,accent,moment);','poseLeadHands(actor,p,beat,rhythm,phrasing,stress,soft,breath,{mic:micLift(absolute)},accent,moment);')
    sub('      camera.lookAt(aimX,aimY,pz);',"""      camera.lookAt(aimX,aimY,pz);
      // Reserve a steady portion of the lower frame for the live staff.
      // Offset in projection space so the hands never slide under the chart.
      const oldPanel=camera.userData.staff||0;
      const next=lerp(oldPanel,shot?.score?1:0,1-Math.exp(-elapsed*6.8));
      const panel=next<.0008?0:next>.9992?1:next;
      if(panel||oldPanel){
        const y=(aspect<1?.34:.275)*panel;
        const scale=lerp(1,aspect<1?.79:.756,panel);
        camera.updateProjectionMatrix();
        camera.projectionMatrix.elements[0]*=scale;
        camera.projectionMatrix.elements[5]*=scale;
        camera.projectionMatrix.elements[9]-=y;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        camera.userData.staff=panel
      }""")
    return s
