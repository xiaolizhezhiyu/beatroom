// Offline drum kinematics regression. Run from the project directory with Node.
const fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'../..');
const read=(p)=>fs.readFileSync(path.resolve(root,p),'utf8').replace(/^\uFEFF/,'');
const T=require(path.resolve(root,'资源/three.min.js'));
const cli=process.argv.slice(2),flag=k=>cli.includes(k),arg=(k,fallback)=>flag(k)?cli[cli.indexOf(k)+1]:fallback;
const source=read(arg('--source','制作/stage.js'));
const base=read('制作/角色工程/stage.base');
const part=read(arg('--part','制作/drumAct.part'));
const TRACKS=new Function(read('资源/charts.js')+';return TRACKS')();
function score(){
 const live=()=>new Function(read('资源/notes-live.js')+';return BAND_SCORE')().drums;
 let test=[[.5,'kick',.8],[.5,'hat',.7],[.75,'hat',.55],[1,'snare',.98],[1,'hat',.75],[1.25,'hat',.55],[1.5,'kick',.82],[1.5,'hat',.78],[1.75,'hat',.56],[2,'snare',.88],[2,'hat',.76],[2.25,'tom',.8],[2.39,'tom',.69],[2.53,'tom',.82],[2.67,'tom',.89],[2.81,'tom',.88],[3,'crash',1],[3,'kick',.9],[3.25,'ride',.55],[3.5,'ride',.66],[3.5,'snare',.9],[3.75,'ride',.78],[4,'snare',.82],[4.25,'snare',.8],[4.38,'snare',.67],[4.51,'snare',.63],[4.64,'snare',.72],[4.77,'snare',.75],[5,'crash',1],[5,'kick',1],[5.5,'crash',.98],[5.5,'snare',.87],[6,'crash',.98],[6,'hat',.89],[6.5,'ride',.76],[6.72,'ride',.73],[6.94,'ride',.64],[7.16,'ride',.74],[7.4,'hat',.79],[7.67,'hat',.62],[8,'snare',.86],[8,'hat',.84]];
 if(flag('--live'))return live();
 if(flag('--fuzz')){
   test=[];let t=.9,seed=813;
   const random=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
   const combo=['snare','hat','tom','ride','crash'];
   for(const a of combo)for(const b of combo)for(const delay of [.182,.28,.443,.523]){
     test.push([t,a,.91],[t+.21,a,.65],[t+.21+delay,b,.95]);t+=1.49
   }
   t=157;
   for(const a of combo)for(const b of combo){
     if(a===b)continue;
     for(let i=0;i<8;i++){test.push([t,a,.82],[t+(i===3?.019:0),b,.67]);t+=.221}t+=.492
   }
   t=290;
   for(let j=0;j<840;++j){
     t+=.112+.073*random();test.push([t,combo[Math.floor(random()*5)],.35+.65*random()]);
     if(j%4===0)test.push([t,'kick',.84])
   }
 }
 return test;
}
const BAND_SCORE={drums:score()};
const placements=JSON.parse(source.match(/for\(const \[x,y,z,r,bx,bz\] of (\[\[.*?\]\])\)\{/)[1].replace(/(^|[\[,])(-?)\./g,'$1$20.'));
const make=Function('T','TRACKS','BAND_SCORE','room','placements',`
 const PI=Math.PI,tau=2*PI, stage=new T.Group(),ivory=new T.MeshBasicMaterial();
 ${base.slice(base.indexOf('  const mats=new Map()'),base.indexOf('  function texture('))}
 const knit=paint, sphere=new T.SphereGeometry(1,8,6);
 function oval(g,x,y,z,w,h,d,m){const o=add(sphere,m,x,y,z,g);o.scale.set(w,h,d);return o}
 const kit=group(-1.97,.29,-2.46);kit.rotation.y=-.09;
 const band=group(0,0,0),a=group(-1.97,1.265,-3.91,band);a.scale.setScalar(.92);a.rotation.y=.075;
 const torso=group(0,.82,0,a),head=group(0,1.02,.012,torso), actor={a,torso,head};
 const discs=placements.map(([x,y,z,r],j)=>{const d=group(x,y,z,kit);d.rotation.z=j===2?-.01:x*.102;return d});
 const bassDrum=group(0,.922,.06,kit);
 ${part.replace('    return update','    return {actor,kit,rig,tracks,picked,streams,arms,basis,legs,kickPivot,update,strokes,events,clock,discHeight,kickTrack,findAfter}')}
 return setupDrumAct(actor,kit,discs,bassDrum,room)
`);
const V=T.Vector3,Q=T.Quaternion,E=T.Euler, X=new V(),Y=new V(),Z=new V(),p=new V(),q=new Q(),mtx=new T.Matrix4();
function inspect(room){
 const {actor,kit,arms,picked,tracks,strokes,basis,clock,events,legs,kickPivot,update,kickTrack,discHeight,findAfter}=make(T,TRACKS,BAND_SCORE,room,placements);
 if(!events.length)return null;
 const D={room,hits:{},picked:{},missed:{},wristStretch:[0,0],error:0,footError:0,seeking:0,snap:0,speed:0,crossings:0,headClear:99,collisions:{},samples:0};
 const count=(obj,key)=>obj[key]=(obj[key]||0)+1;
 const pose=t=>{update(t,t-clock.start,0);kit.updateWorldMatrix(true,true);mtx.copy(kit.matrixWorld).invert()};
 const tip=n=>arms[n].tip.getWorldPosition(new V()).applyMatrix4(mtx);
 const solid=[[[-1.127,1.35,-.801],0,-.058,.1595,.48,'snare'],[[-.469,1.951,-.213],-.235,-.088,.245,.41,'tomHi'],[[.497,1.908,-.213],-.235,.088,.265,.45,'tomMid'],[[1.309,1.11,-.718],0,0,.4245,.526,'tomFloor']].map(([p,x,z,h,r,k])=>({p:new V(...p),inv:new Q().setFromEuler(new E(x,0,z)).invert(),h,r,k}));
 for(const hit of picked){
   pose(hit.t);const m=tip(hit.hand);
   const {d,origin,height,rotX,rotZ}=hit.surface;
   let err;
   if(d){m.sub(d.g.position).applyQuaternion(q.copy(d.g.quaternion).invert());err=m.y-discHeight(d.r,Math.hypot(m.x,m.z)/d.r)-.0275}
   else{m.sub(origin).applyQuaternion(q.setFromEuler(new E(rotX,0,rotZ)).invert());err=m.y-height-.0275}
   D.error=Math.max(D.error,Math.abs(err));count(D.picked,hit.key);
   const state=()=>[...tip(0).toArray(),...tip(1).toArray(),...legs.map(l=>l.heel.rotation.x),...basis.map(d=>d.g.position.y),...basis.map(d=>d.g.rotation.x),kickPivot.rotation.x,actor.torso.position.y];
   const before=state();pose(hit.t+.346);pose(hit.t);const after=state();D.seeking=Math.max(D.seeking,...after.map((x,i)=>Math.abs(before[i]-x)))
 }
 const chosen=new Set(picked.map(h=>h.t+'|'+h.kind));
 for(const h of strokes){count(D.hits,h.kind);if(!chosen.has(h.t+'|'+h.kind))count(D.missed,h.kind)}
 for(const h of kickTrack){pose(h.t);const a=kickPivot.rotation.x;D.footError=Math.max(D.footError,Math.abs(-.486+.453*Math.sin(a)+.0395*Math.cos(a)+.4555))}
 const trackAt=(k,t)=>{const seq=tracks[k],j=findAfter(seq,t);return (seq[j-1]?.key||'rest')+'>'+(seq[j]?.key||'rest')};
 const fmt=o=>o.toArray().map(x=>+x.toFixed(3)),errors={};
 const minClip=(key,amt,k,t,n,p,m)=>{if(!(key in errors)||amt<errors[key][0])errors[key]=[+amt.toFixed(4),k,+t.toFixed(4),n,trackAt(k,t),fmt(p),fmt(m)]};
 const poses=arms.map(()=>new V()), clumps={},lastTorso=new V(),cam=new V(),A=new V(),B=new V(),u=new V(),v=new V(),w=new V();
 const fps=+arg('--fps',110),npts=+arg('--points',23),filters=arg('--only','').split(',');
 const collided=(k,d,t,n,depth)=>{
   const id=k+'-'+d, arr=tracks[k], j=findAfter(arr,t), a=arr[j-1], b=arr[j];
   const tag=id+' '+(a?.key||'rest')+'>'+(b?.key||'rest');
   const log=clumps[tag]??={frames:0,t:-100,max:0,n:0,when:0,range:[]};
   if(t-log.t>.6/fps){log.frames++;count(D.collisions,id)}
   if(t-log.t>1.1/fps)log.range.push([+t.toFixed(4),null]);
   log.range.at(-1)[1]=+t.toFixed(4);log.t=t;
   if(depth>log.max){log.max=depth;log.n=n;log.when=t}
 };
 const inv=basis.map(()=>new Q());
 for(let t=Math.max(clock.start,events[0][0]-.65);t<Math.min(clock.end,events.at(-1)[0]+.46);t+=1/fps){
   update(t,t-clock.start,0);
   if(D.samples)D.snap=Math.max(D.snap,Math.abs(actor.torso.position.y-lastTorso.y));
   D.samples++;lastTorso.copy(actor.torso.position);
   actor.torso.updateMatrix();cam.copy(actor.head.position).applyMatrix4(actor.torso.matrix).applyMatrix4(actor.a.matrix).applyMatrix4(actor.a.parent.matrix).applyMatrix4(mtx);
   // mtx above was sampled in the unrotated room. All frames use the same kit transform.
   for(const d of basis)inv[d.index].copy(d.g.quaternion).invert();
   for(let k=0;k<2;k++){
     const a=arms[k],m=a.grip;
     D.wristStretch[k]=Math.max(D.wristStretch[k],a.upper.scale.y);
     if(D.samples>1)D.speed=Math.max(D.speed,poses[k].distanceTo(m.position)*fps);poses[k].copy(m.position);
     const f=k?v:u;f.set(0,0,1).applyQuaternion(m.quaternion);
     for(let n=-Math.ceil(npts*.233/.803);n<=npts;n++){
       const along=Math.max(-.233,n/npts*.803),rad=n===npts?.0275:(along<.477?.023:along<.625?.021:along>.764?.019:.016);
       p.copy(m.position).addScaledVector(f,along);
       // The farthest neutral face vertex is .704 local units from the pivot.
       // Include the .715 nose, closed lips and the .92 actor scale at every yaw.
       const gap=p.distanceTo(cam)-.668-rad;
       D.headClear=Math.min(D.headClear,gap);
       if(gap<.093)minClip('head'+k,gap,k,t,n,p,cam);
       if(n===0)minClip('wrist'+k,gap-.098,k,t,n,p,cam);
       for(const d of solid){
         X.copy(p).sub(d.p).applyQuaternion(d.inv);
         const dist=Math.sqrt(X.x**2+X.z**2);
         if(dist>d.r+rad+.023||X.y< -d.h-rad-.018)continue;
         const rim=Math.abs(dist-d.r)<.024+rad*.6;
         const depth=Math.min(d.h+rad+(rim?.025:0)-X.y,d.r+rad+(rim?.022:0)-dist);
         if(depth>.003)collided(k,d.k,t,n,depth)
       }
       for(const d of basis){
         X.copy(p).sub(d.g.position).applyQuaternion(inv[d.index]);
         const r2=X.x**2+X.z**2;if(r2>(d.r+rad)**2)continue;
         const dist=Math.sqrt(r2),h=discHeight(d.r,dist/d.r);
         const depth=Math.min(rad+d.r-dist,rad+.004-Math.abs(X.y-h+.004));
         if(depth>.003)collided(k,'cy'+d.index,t,n,depth)
       }
     }
   }
   // Test the closest point on each 3-D stick segment to the other shaft.
   A.copy(arms[0].grip.position).addScaledVector(u,-.233);B.copy(arms[1].grip.position).addScaledVector(v,-.233);
   w.subVectors(A,B);const s=u.dot(v),a=u.dot(w),b=v.dot(w),clamp=x=>Math.max(0,Math.min(1.036,x));
   let h=clamp((s*b-a)/Math.max(1e-10,1-s*s)),j=clamp(s*h+b);h=clamp(s*j-a);
   const shaft=w.addScaledVector(u,h).addScaledVector(v,-j).length();
   const radius=s=>s>1.015?.0275:s<.706?.023:s<.866?.021:.016;
   if(shaft<Math.max(.035,radius(h)+radius(j)))D.crossings++;
   if(shaft<.09)minClip('sticks',shaft,1,t,trackAt(0,t),A,B);
   minClip('bothHands',poses[0].distanceTo(poses[1]),1,t,trackAt(0,t),A,B);
   for(let k=0;k<2;k++){const f=k?v:u;const o=arms[k].grip.position;const m=arms[1-k].grip.position;
    X.copy(o).sub(m);X.addScaledVector(f,Math.max(-.233,Math.min(.803,-X.dot(f))));minClip('oppositeGrip'+k,X.length(),k,t,trackAt(1-k,t),o,m)
   }
 }
 D.wristStretch=D.wristStretch.map(x=>+x.toFixed(4));
 for(const k of ['speed','headClear','snap'])D[k]=+D[k].toFixed(5);
 D.kicks=kickTrack.length;D.played=picked.length;D.hands=strokes.length;
 if(flag('--errors'))D.errors=errors;
 if(flag('--paths'))D.paths=Object.entries(clumps).filter(([key,o])=>filters.some(k=>key.startsWith(k))).sort((a,b)=>b[1].frames-a[1].frames).map(([id,h])=>[id,h.frames,+h.max.toFixed(4),h.n,+h.when.toFixed(4),h.range[0]]);
 if(flag('--sequence'))D.seq=picked.slice(0,50).map(h=>[h.t,h.hand,h.key,...h.wrist.toArray().map(x=>+x.toFixed(3)),+h.az.toFixed(2),+h.el.toFixed(2)]);
 return D;
}
const report=TRACKS.map((s,i)=>inspect(i)).filter(Boolean);
if(flag('--out'))fs.writeFileSync(arg('--out'),JSON.stringify(report,null,2));
for(const row of report)console.log(JSON.stringify(row));
