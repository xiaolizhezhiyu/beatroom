// Injected into a temporary test page. Read posed meshes and key planes at every onset.
(()=>{
  const V=(...x)=>new THREE.Vector3(...x), out=[];
  const measure=(a,p)=>{if(!a.length)return 0;const v=[...a].sort((a,b)=>a-b);return +v[Math.min(v.length-1,Math.floor(v.length*p))].toFixed(6)};
  const summary=a=>({count:a.length,p50:measure(a,.5),p95:measure(a,.95),p99:measure(a,.99),max:measure(a,1)});
  for(const [i,r] of testRooms.entries()){
    const info=TRACKS[i], stats={song:i,keyCount:r.keys.length,blackKeys:r.keys.filter(k=>k.accidental).length};
    const notes=r.assignments.flatMap((a,k)=>a.byFinger.flatMap(notes=>notes.map(n=>({...n,hand:k}))));
    const inRange=e=>e[0]>=info.start&&e[0]<info.end;
    stats.sourceBass=BAND_SCORE.bass.filter(inRange).length;stats.sourceKeys=BAND_SCORE.keys.filter(inRange).length;
    stats.playedBass=r.bassEvents.length;stats.playedKeys=notes.length;stats.tuning=[i===2?22:23,28,33,38,43];
    const faults=[],bad=(type,at,extra)=>{if(faults.length<20)faults.push({type,at,...extra})};
    for(const [part,actual] of [['bass',r.bassEvents],['keys',notes]]){
      const canonical=a=>a.map(([t,n])=>t+'@'+n).sort().join('|');
      if(canonical(BAND_SCORE[part].filter(inRange))!==canonical(actual.map(n=>[n.t,n.n])))bad(part+'-inventory',info.start,{});
    }
    for(const [j,k] of r.keys.entries()){
      if(k.n!==j+36||[1,3,6,8,10].includes(k.n%12)!==k.accidental||j>0&&k.x>=r.keys[j-1].x)bad('key-layout',info.start,{midi:k.n});
    }
    const fret=[],pluck=[],key=[],stops=[],unintended=[],forward=[],handGap=[],fretGap=[],replay=[],arm=[],keyStretch=[],fretStretch=[];
    const closestWire=(s,x)=>{
      const buf=r.wireMesh.mesh.geometry.attributes.position;
      const sides=7,rings=buf.count/(sides*5),p=V(),tmp=V(),ans=V();
      let best=Infinity;
      for(let j=0;j<rings;j++){
        p.set(0,0,0);
        for(let d=0;d<sides;d++)p.add(tmp.fromBufferAttribute(buf,(s*rings+j)*sides+d));
        p.multiplyScalar(1/sides);
        const distance=Math.abs(p.x-x);if(distance<best){ans.copy(p);best=distance}
      }
      return ans
    };
    for(const e of r.bassEvents){
      r.bassPose(e.t);
      const a=r.plucking.tips[e.pluck],p=closestWire(e.s,a.position.x),g=.0047-e.s*.00056;
      let offset=a.position.distanceTo(p)-g-a.userData.radius;
      pluck.push(Math.abs(offset));
      if(Math.abs(offset)>.002||a.userData.string!==e.s||a.userData.contact<.99)bad('pluck',e.t,{offset});
      if([i===2?22:23,28,33,38,43][e.s]+e.fret!==e.n)bad('tuning',e.t,{midi:e.n});
      if(e.fret){
        const b=r.fretting.tips[e.f],q=closestWire(e.s,b.position.x);
        const offset=b.position.distanceTo(q)-g-b.userData.radius;
        fret.push(Math.abs(offset));
        if(Math.abs(offset)>.002||b.userData.midi!==e.n||b.userData.contact<.99)bad('fret',e.t,{offset});
        const crown=closestWire(e.s,e.fretPos);stops.push(Math.abs(crown.z-g-.121))
      }
    }
    for(const e of notes){
      r.fingersOnKeys(e.t);
      const h=r.keyboardHands[e.hand].paw,tip=h.tips[e.f],k=e.key;
      const local=tip.position.clone().sub(k.m.position).applyQuaternion(k.m.quaternion.clone().invert());
      const offset=local.y-k.r-tip.userData.radius;
      key.push(Math.abs(offset));
      if(Math.abs(offset)>.001||tip.userData.key!==e.n||Math.abs(local.x)>.001||Math.abs(k.press-(.77+.23*e.v))>.002)
        bad('key',e.t,{offset,expected:e.n,actual:tip.userData.key,pressure:k.press});
    }
    const snapshot=()=>[...r.keyboardHands.map(h=>h.paw),r.fretting,r.plucking].flatMap(h=>[h.palm,...h.tips].flatMap(m=>m.position.toArray()));
    const last=Math.min(info.end,Math.max(...notes.map(n=>n.t),...r.bassEvents.map(e=>e.t),info.start)+1);
    const count=Math.floor((last-info.start)*32);
    let before=null,worstStep=0,worstTiming=0,worstSeparation=100,worstReach=0,reachTiming=0;
    for(let z=0;z<count;z++){
      const t=info.start+z/32;
      r.play(t);
      const left=r.keyboardHands[0].paw,right=r.keyboardHands[1].paw;
      const gap=left.palm.position.x-right.palm.position.x;
      handGap.push(gap);worstSeparation=Math.min(worstSeparation,gap);
      const current=snapshot();
      if(before)for(let f=0;f<current.length;f+=3){
        const distance=Math.hypot(current[f]-before[f],current[f+1]-before[f+1],current[f+2]-before[f+2]);
        forward.push(distance);
        if(distance>worstStep){worstStep=distance;worstTiming=t}
      }
      before=current;
      const possible=[];
      for(const hand of [left,right]){
        for(const p of hand.tips){
          const dist=p.position.distanceTo(hand.palm.position);
          keyStretch.push(dist);
          if(dist>worstReach){worstReach=dist;reachTiming=t}
          for(const q of possible){
            const overlap=q.userData.radius+p.userData.radius-p.position.distanceTo(q.position);
            if(overlap>.007)unintended.push(overlap)
          }
          possible.push(p)
        }
      }
      for(let d=0;d<4;d++){
        const p=r.fretting.tips[d];
        fretStretch.push(p.position.distanceTo(r.fretting.palm.position));
        if(d)fretGap.push(r.fretting.tips[d-1].position.x-p.position.x)
      }
      if(z%223===9){
        r.play(t+2.283);r.play(t);const repeated=snapshot();
        replay.push(Math.max(...repeated.map((x,k)=>Math.abs(x-current[k]))))
      }
    }
    // An independent 60 Hz sweep includes the part after the last attack.
    const positions=[],offenders=[],deltas=[];
    let fullFrames=0;
    for(let j=0;j<(info.end-info.start)*60;j++){
      const t=info.start+j/60;r.fingersOnKeys(t);fullFrames++;
      const hands=r.keyboardHands.flatMap(h=>h.paw.tips);
      for(const [index,a] of hands.entries()){
        if(!Number.isFinite(a.position.x+a.position.y+a.position.z))bad('invalid-tip',t,{index});
        if(positions[index]){
          deltas.push(a.position.distanceTo(positions[index]));
          positions[index].copy(a.position)
        }else positions.push(a.position.clone());
        for(let k=0;k<index;k++){
          const b=hands[k],depth=a.userData.radius+b.userData.radius-a.position.distanceTo(b.position);
          if(depth>.007)offenders.push(depth)
        }
      }
    }
    r.fingersOnKeys(info.end+.4);
    if(r.keys.some(k=>k.press!==0))bad('held-after-end',info.end,{});
    Object.assign(stats,{fullFrames60:fullFrames,overlap60:summary(offenders),pianoMoveAt60fps:summary(deltas),fingerKeyGap:summary(key),fingerFretGap:summary(fret),fretWireGap:summary(stops),fingerPluckGap:summary(pluck),wrongContacts:faults,
      pausedReplayDrift:summary(replay),frames:count,maxMoveIn31ms:summary(forward),worstTiming,minimumHandSpacing:measure(handGap,0),fingerOverlap:summary(unintended),
      minimumFretSpacing:measure(fretGap,0),maxPianoReach:summary(keyStretch),reachTiming,maxBassReach:summary(fretStretch)});
    out.push(stats)
  }
  return JSON.stringify(out,null,2)
})()
