// Compare the actual runtime rig with conservative contact volumes, in character space.
// Usage: node lead-refine.cjs [path-to-html] [label] [screens: comma separated absolute seconds]
const fs=require('fs'),path=require('path'),os=require('os'),{pathToFileURL}=require('url'),{chromium}=require('playwright-core');
const root=path.resolve(__dirname,'../..'),tmp=path.join(os.tmpdir(),'beatroom-leadrefine');
fs.mkdirSync(tmp,{recursive:true});
const file=process.argv[2]||path.join(root,'BEATROOM · 热单间.html'),name=process.argv[3]||'shipped';
const src=fs.readFileSync(file,'utf8')
 .replace('      renderer.render(world,camera);','      window.rigRef=portraits[index].actors[0];window.live={world,camera,renderer};')
 .replace('        a.ensemble(live?playhead:null);','').replace('        a.actors.forEach((actor,j)=>{','        a.actors.forEach((actor,j)=>{if(j!==0)return;')
 .replace('        a.actors[2].playDrums(live?playhead:-1,moment,hit[1]);','');
const probe=path.join(tmp,'fit-'+name+'.html');fs.writeFileSync(probe,src);
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files']});
try{
const page=await browser.newPage({viewport:{width:1056,height:730}});
await page.addInitScript(()=>window.requestAnimationFrame=()=>0);page.on('pageerror',e=>console.log(e));
await page.goto(pathToFileURL(probe).href);
await page.evaluate(()=>{
  window.playPose=(abs)=>{
    const k=TRACKS.findIndex(x=>abs>=x.start&&abs<x.end);
    if(index!==k||mode!=='play'){index=scroll=destination=k;watch=true;view=2;mode='play';planShow()}
    const t=abs-TRACKS[index].start,beat=(t-TRACKS[index].phase)*TRACKS[index].bpm/60;
    stage.draw(10+abs,index,index,1,.5+.5*Math.cos(beat*Math.PI*2),[0,0,0,0],true,0,watchCamera(t),abs,true,true)
  }
});
if(process.argv[4]){
  for(const x of process.argv[4].split(',')){
    const data=await page.evaluate(x=>{
      const [abs,angle=0,height=1.22,dist=4.75]=x.split(':').map(Number);playPose(abs);
      const {camera,world,renderer}=live,a=rigRef.a;world.updateMatrixWorld(true);
      camera.position.copy(a.localToWorld(new THREE.Vector3(Math.sin(angle)*dist,height+.25,Math.cos(angle)*dist)));
      camera.fov=30;camera.up.set(0,1,0);camera.lookAt(a.localToWorld(new THREE.Vector3(0,height,.12)));camera.updateProjectionMatrix();
      renderer.render(world,camera);return renderer.domElement.toDataURL('image/jpeg',.92).split(',')[1]
    },x);
    fs.writeFileSync(path.join(tmp,name+'-'+x.replaceAll(':','_')+'.jpg'),Buffer.from(data,'base64'))
  }
  return
}
const result=await page.evaluate(()=>{
 const V=(...p)=>new THREE.Vector3(...p),stats={};let frame={},time=0;
 const check=(k,n)=>{if(Number.isFinite(n))frame[k]=Math.max(frame[k]??-1e8,n);else throw Error(k+' NaN')};
 const child=(obj,p)=>p.multiply(obj.scale).applyQuaternion(obj.quaternion).add(obj.position);
 const local=(obj,p)=>p.sub(obj.position).applyQuaternion(obj.quaternion.clone().invert()).divide(obj.scale);
 const seg=(p,a,b)=>{let u=b.clone().sub(a);return a.clone().addScaledVector(u,Math.max(0,Math.min(1,p.clone().sub(a).dot(u)/Math.max(.00001,u.lengthSq())))).distanceTo(p)};
 const fit=(p,r,arm,head,parts)=>{
   const {x,y,z}=p; const Y=Math.max(-.211,Math.min(.52,y)),rw=Y>.46?.405:Y>.29?.455:.437;
   const body=Math.pow(Math.pow(Math.abs(x)/rw,2.72)+Math.pow(Math.abs(z)/.326,2.72),1/2.72);
   const db=body>1?Math.hypot(y-Y,(body-1)*.34):y!==Y?Math.abs(y-Y):Math.max((body-1)*.34,y-.52,-.211-y);
   check(arm+'.shirt',r-db);
   const q=local(head,p.clone());
   const m=(a,b,c,X,Y,Z)=>Math.hypot((q.x-a)/X,(q.y-b)/Y,(q.z-c)/Z);
   const dh=Math.min((m(0,.091,-.01,.52,.572,.531)-1)*.427,(m(0,-.231,.47,.406,.185,.297)-1)*.189,(m(0,-.33,.61,.347,.080,.257)-1)*.113);
   if(arm!=='grille')check(arm+'.head',r-dh);
   for(const [hip,knee,ankle] of parts){
      check(arm+'.legs',r+.16-seg(p,hip,knee));
      check(arm+'.legs',r+.144-seg(p,knee,ankle));
   }
 };
 let frames=0;
 for(let i=0;i<3;i++){
  const track=TRACKS[i],prev={},vel={},fps=60;
  for(let j=0;j<(track.end-track.start)*fps;j++){
    const t=j/fps,abs=t+track.start;time=abs;frame={};frames++;playPose(abs);
    const {head,arms,hands,torso,legs,a}=rigRef;
    const points=legs.map(L=>[L.upper.position,L.lower.position,child(L.shoe,V(0,.047,-.02))].map(p=>local(torso,p.clone())));
    const move=(key,pos)=>{if(prev[key]){
      const v=pos.clone().sub(prev[key]);check(key+'.travel',v.length());
      if(vel[key])check(key+'.accel',v.clone().sub(vel[key]).length());vel[key]=v
    }prev[key]=pos.clone()};
    const headScene=p=>child(a,child(torso,child(head,p)));
    const mic=hands[1].getObjectByName('wireless-mic');
    const mirror=p=>{p.x*=-1;return p};
    const grille=mirror(child(hands[1],child(mic,V(0,.264,0))));
    const micRoot=mirror(child(hands[1],child(mic,V(0,-.215,0))));
    const projected=child(a,child(torso,grille.clone()));
    move('grille',projected);
    fit(grille,.103,'grille',head,points);
    // Compare against the exported shell itself. Its hollow, curved bill is
    // particularly ill suited to a convex head approximation around the mic.
    if(j%2===0||abs<13.2){
      const localGrille=local(head,grille.clone());
      const rot=hands[1].quaternion.clone().multiply(mic.quaternion);
      rot.y*=-1;rot.z*=-1;
      const R=new THREE.Matrix4().makeRotationFromQuaternion(rot.invert()).multiply(new THREE.Matrix4().makeRotationFromQuaternion(head.quaternion)).scale(head.scale);
      let best=1e5;
      for(const part of ['Shell','Jaw','Bill']){
        const o=head.getObjectByName('bear.Mask'+part),arr=o.geometry.attributes.position.array;
        const P=local(o,localGrille.clone()),r=R.clone().multiply(new THREE.Matrix4().makeRotationFromQuaternion(o.quaternion)).scale(o.scale).elements;
        for(let h=0;h<arr.length;h+=3){
          const x=arr[h]-P.x,y=arr[h+1]-P.y,z=arr[h+2]-P.z;
          if(x*x+y*y+z*z>.18)continue;
          const X=(r[0]*x+r[4]*y+r[8]*z)/.098,Y=(r[1]*x+r[5]*y+r[9]*z)/.11,Z=(r[2]*x+r[6]*y+r[10]*z)/.098;
          best=Math.min(best,X*X+Y*Y+Z*Z)
        }
      }
      check(abs<13.2?'pickup.mask':'grille.mask',1-Math.sqrt(best))
    }
    if(i===0&&t>12.275)check('gripAlign',mic.position.length());
    const freePoints=[];
    for(let k=0;k<2;k++){
      const hand=hands[k],limb=arms[k],side=k?'grip':'free';
      move(side+'.wrist',hand.position);move(side+'.elbow',limb.lower.position);
      check(side+'.stretch',limb.lower.scale.y);
      if(prev[side])check(side+'.rotate',prev[side].angleTo(hand.quaternion)*180/Math.PI);prev[side]=hand.quaternion.clone();
      const elbow=mirror(limb.lower.position.clone()),wrist=mirror(child(limb.lower,V(0,-.415,0)));
      for(let v=0;v<=4;v++)fit(elbow.clone().lerp(wrist,v/4),.109-.031*v/4,side+'Arm',head,points);
      if(!k){
        const htip=(o,p)=>{for(;o!==torso;o=o.parent)child(o,p);return p};
        const palm=htip(hand,V(0,.09,.01));fit(palm,.094,'palm',head,points);
        for(let n=0;n<5;n++){
          const tip=hand.getObjectByName('bear-tip-'+n);
          const p=htip(tip,V(0,n===4?.054:.037,0));if(n===3)move('tip',p);
          fit(p,.024,'fingers',head,points);
          check('fingers.mic',.125-p.distanceTo(grille));
          check('fingers.handle',.081-seg(p,micRoot,grille));freePoints.push(p)
        }
        check('palm.mic',.195-palm.distanceTo(grille));
        check('palm.handle',.146-seg(palm,micRoot,grille));
      }else{
        fit(mirror(child(hand,V(.07,0,-.006))),.106,'gripPalm',head,points);
        for(const p of freePoints)check('fingers.gripHand',.147-p.distanceTo(mirror(child(hand,V(.05,0,-.008)))));
      }
    }
    const [l,r]=legs;
    for(const [k,L]of legs.entries()){
      move('knee'+k,L.lower.position);move('footWorld'+k,child(a,L.shoe.position.clone()));
      check('legStretch',L.upper.scale.y);
      const ctr=child(L.shoe,V(0,-.057,.066));
      const up=V(0,1,0).applyQuaternion(L.shoe.quaternion.clone().invert());
      check('floor',Math.hypot(.187*up.x,.064*up.y,.307*up.z)-ctr.y)
    }
    check('kneeCross',.33-l.lower.position.distanceTo(r.lower.position));
    const footprints=legs.map(L=>[-.087,.067,.22].map(q=>child(L.shoe,V(0,-.03,q))));
    for(let f=0;f<3;f++)for(let g=0;g<3;g++)check('shoeCross',[.142,.188,.148][f]+[.142,.188,.148][g]-footprints[0][f].distanceTo(footprints[1][g]));
    if(i===0){
      const base=a.parent.getObjectByName('Vocal · weighted microphone stand'),pole=base.getObjectByName('Vocal · boom');
      const p=child(base,child(pole,V(0,2.11,0))),b=child(base,pole.position.clone());
      move('stand',p);
      check('stand.head',.477-seg(headScene(V(0,.073,.09)),b,p));
      check('stand.bill',.28-seg(headScene(V(0,-.23,.58)),b,p));
      for(const pts of footprints)for(const pt of pts)check('shoe.stand',.196-seg(child(a,pt.clone()),b,p));
    }
    for(const [key,val]of Object.entries(frame)){
      const item=stats[key]??={n:0,hits:0,max:-1e9,at:0,record:[]};item.n++;if(val>.001)item.hits++;
      if(val>item.max){item.max=val;item.at=time}
      if(val>.001&&(!item.record.length||item.record.at(-1)[1]+.17<time))item.record.push([time,time,val]);
      else if(val>.001){const rec=item.record.at(-1);rec[1]=time;rec[2]=Math.max(rec[2],val)}
    }
  }
 }
 for(const item of Object.values(stats)){
    item.record=item.record.sort((a,b)=>b[2]-a[2]).slice(0,8).map(row=>row.map(x=>+x.toFixed(4)));
    item.max=+item.max.toFixed(5);item.at=+item.at.toFixed(4)
 }
 return {frames,stats}
});
const limits={gripAlign:.001,'free.stretch':1.04,'grip.stretch':1.08,legStretch:1.065,'footWorld0.travel':.08,'footWorld1.travel':.08,'free.rotate':15,'grip.rotate':6};
const failures=[];
for(const [k,v] of Object.entries(result.stats)){
  const max=limits[k]??(/\.(accel|travel|rotate|stretch)$/.test(k)?Infinity:.001);
  if(v.max>max)failures.push(k);
  console.log(k,v.max,v.at,Number.isFinite(max)?(v.max>max?'FAIL':'ok'):'measured')
}
result.failures=failures;
if(failures.length){console.error('Outside contact or motion limits:',failures.join(', '));process.exitCode=1}
fs.writeFileSync(path.join(tmp,name+'.json'),JSON.stringify(result,null,2))
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})

