(()=>{
 const profile=[1.45,1.42,1.235,1.184,1.203,1.149,1.11,1.082,1.107,1.023,1.015,1];
 const V=(...v)=>new THREE.Vector3(...v),M=()=>new THREE.Matrix4(),metrics={};
 const record=(name,v,t,hand,index)=>{const x=metrics[name]??={count:0,worst:-Infinity};if(['distalUpperInTorso','unplayedBlackKey','sleeveInKeys','sleeveInTorso','cuffInTorso','fingerOverlap','contactError','headToHands'].includes(name)&&v>.002)x.count++;if(v>x.worst){x.worst=+v.toFixed(6);x.at=+t.toFixed(5);x.hand=hand;x.j=index}};
 let frames=0,contacts=0,headSamples=0;
 const p=V(),q=V(),s=V(),m=M(),inv=M(),toKeys=M(),ring=Array.from({length:10},()=>Array.from({length:15},()=>V()));
 for(const [i,r] of krooms.entries()){
  const {piano,panda,keyboardHands,keys}=r,{start,end}=TRACKS[i];
  // Use the live show poses for mask/hand clearance. For the denser arm
  // sweep below, vary the full chest sway amplitude without rendering frames.
  window.kprobe=true;mode='play';index=scroll=destination=i;watch=true;planShow();view=3;
  for(let t=start+.05;t<end;t+=.387){
    stage.draw(t+10,i,i,1,.5,[0,0,0,0],true,0,watchCamera(t-start),t,true,true);
    piano.updateWorldMatrix(true,false);panda.head.updateWorldMatrix(true,true);
    inv.copy(piano.matrixWorld).invert();
    let bottom=Infinity,high=-Infinity;
    panda.head.traverseVisible(mesh=>{
      const buf=mesh.geometry?.attributes.position;if(!buf||!mesh.isMesh)return;
      m.copy(inv).multiply(mesh.matrixWorld);
      for(let j=0;j<buf.count;j+=4)bottom=Math.min(bottom,p.fromBufferAttribute(buf,j).applyMatrix4(m).y)
    });
    for(const {paw} of keyboardHands){
      high=Math.max(high,paw.palm.position.y+.071);
      const buf=paw.root.getObjectByName(paw.root.name+'-digits').geometry.attributes.position;
      for(let j=0;j<buf.count;j++)high=Math.max(high,buf.getY(j))
    }
    if(!Number.isFinite(bottom))throw Error('Missing visible head geometry');
    record('headToHands',high-bottom,t,i);headSamples++
  }
  const arms=keyboardHands.map(({paw})=>panda.torso.getObjectByName(paw.root.name+'-arm'));
  const last=Array.from({length:10},()=>V());
  const eb=keys.filter(k=>k.accidental);
  const pose=t=>{
    panda.torso.position.y=.82+.012*Math.sin(t*3);panda.torso.rotation.z=.015*Math.sin(t*3.5);
    r.fingersOnKeys(t);panda.torso.updateWorldMatrix(true,false);piano.updateWorldMatrix(true,false);
    toKeys.copy(piano.matrixWorld).invert().multiply(panda.torso.matrixWorld);
  }
  for(const [h,hand] of keyboardHands.entries())for(const n of hand.score.byFinger.flat()){
   pose(n.t);const k=n.key,tip=hand.paw.tips[n.f];
   p.copy(tip.position).sub(k.m.position).applyQuaternion(k.m.quaternion.clone().invert());
   if(tip.userData.key!==n.n||Math.abs(k.press-(.77+.23*n.v))>.002)throw Error('onset mismatch '+n.t);
   record('contactError',Math.abs(p.y-k.r-tip.userData.radius),n.t,h,n.f);contacts++;
  }
  for(let z=0;z<(end-start)*60;z++){
    const t=start+z/60;frames++;pose(t);
    for(const [h,{paw}] of keyboardHands.entries()){
      const arm=arms[h], [upper,lower,shoulder,elbow,cuff]=arm.children;
      const wrist=arm.userData.wrist||cuff.position;
      record('wristPalm',p.copy(wrist).applyMatrix4(toKeys).distanceTo(paw.palm.position),t,h);
      record('forearmLength',lower.scale.y,t,h);
      record('upperLength',upper.scale.y,t,h);
      if(z%3===0){
       // Additional sections catch an otherwise invisible crossing between
       // vertices of the two tapered cylinders. Ignore the sewn shoulder joint.
       for(const mesh of [upper,lower]){
         mesh.updateWorldMatrix(true,false);
         m.copy(panda.torso.matrixWorld).invert().multiply(mesh.matrixWorld);
         for(let u=mesh===upper?.64:.1;u<1;u+=.115)for(let j=0;j<14;j++){
           const angle=j*Math.PI/7,rad=mesh===upper?.142-.021*u:.12-.03*u;
           q.set(rad*Math.cos(angle),.5-u,rad*Math.sin(angle)).applyMatrix4(m);
           const radial=(Math.abs(q.x/.438)**2.42+Math.abs(q.z/.32)**2.42)**(1/2.42);
           record(mesh===upper?'distalUpperInTorso':'sleeveInTorso',(1-radial)*.32,t,h,j)
         }
       }
       for(const mesh of [lower,...cuff.children]){
         mesh.updateWorldMatrix(true,false);
         m.copy(panda.torso.matrixWorld).invert().multiply(mesh.matrixWorld);
         const buf=mesh.geometry.attributes.position;
         for(let k=0;k<Math.min(buf.count,96);k+=2){
          q.fromBufferAttribute(buf,k).applyMatrix4(m);
          const radial=(Math.abs(q.x/.438)**2.42+Math.abs(q.z/.32)**2.42)**(1/2.42);
          record(mesh===lower?'sleeveInTorso':'cuffInTorso',(1-radial)*.32,t,h,k);
          q.applyMatrix4(toKeys);
          record('sleeveInKeys',Math.min(q.z+.323,.08-q.y),t,h,k);
         }
       }
      }
      const buf=paw.root.getObjectByName(paw.root.name+'-digits').geometry.attributes.position;
      for(const [f,tip] of paw.tips.entries()){
        const idx=h*5+f,pts=ring[idx],pos=tip.position;
        if(z)record('step',pos.distanceTo(last[idx]),t,h,f);last[idx].copy(pos);
        record('reach',pos.distanceTo(paw.palm.position),t,h,f);
        for(let j=0;j<=11;j++){
          p.fromBufferAttribute(buf,(f*15+j)*10);q.fromBufferAttribute(buf,(f*15+j)*10+5);
          pts[j].copy(p).lerp(q,.5)
        }
        record('digitChord',pts[1].distanceTo(pos),t,h,f);
        for(let j=5;j<=11;j++){
          const a=pts[j],rad=tip.userData.radius*(j===5?1.15:j<9?1.1:1);
          if(a.z>-.201&&a.y<.15)for(const k of eb)if(Math.abs(a.x-k.x)<.05&&k.n!==tip.userData.key){
            q.copy(a).sub(k.m.position).applyAxisAngle(s.set(1,0,0),-k.omega);
            const d=Math.hypot(Math.max(0,Math.abs(q.x)-k.m.scale.x*.5),Math.max(0,q.y-k.r),Math.max(0,Math.abs(q.z)-k.m.scale.z*.5));
            record('unplayedBlackKey',rad-d,t,h,f);
          }
        }
        for(let u=0;u<idx;u++){
          const r0=keyboardHands[Math.floor(u/5)].paw.tips[u%5].userData.radius;
          const compare=ring[u];
          if(Math.abs(pos.x-compare[11].x)>.16)continue;
          for(let j=4;j<=11;j++)for(let k=Math.max(4,j-3);k<=Math.min(11,j+3);k++)
            record('fingerOverlap',r0*profile[k]+tip.userData.radius*profile[j]-pts[j].distanceTo(compare[k]),t,h,f);
        }
      }
    }
  }
 }
 return {frames,contacts,headSamples,metrics}
})()
