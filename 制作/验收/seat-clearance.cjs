// Runtime inspection of the singer and the actual stage, using a temporary HTML copy.
// node seat-clearance.cjs [html] [tag] [probe-only JSON overrides for rows, e.g. [{"z":1.0}, {}, {}]]
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const root=path.resolve(__dirname,'../..'),tmp=path.join(os.tmpdir(),'beatroom-seat-clearance');
fs.mkdirSync(tmp,{recursive:true});
const tag=process.argv[3]||'actual',probe=path.join(tmp,tag+'.html');
let src=fs.readFileSync(process.argv[2]||path.join(root,'BEATROOM · 热单间.html'),'utf8');
const alter=(a,b)=>{if(!src.includes(a))throw Error('Missing rig anchor '+a);src=src.replace(a,b)};
alter('      renderer.render(world,camera);','      window.showRef={room:portraits[index],world,camera,renderer,pose:poses[0]};');
alter('        a.ensemble(live?playhead:null);','');
alter('        a.actors.forEach((actor,j)=>{','        a.actors.forEach((actor,j)=>{if(j!==0)return;');
alter('        a.actors[2].playDrums(live?playhead:-1,moment,hit[1]);','');
alter('portraits.push({stools,','portraits.push({carpet:map.get(carpet),deck:map.get(deckFloor),riser:props.children[0].children.find(g=>g.position.x===-1.96&&g.position.z===-3.15),stools,');
fs.writeFileSync(probe,src);
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files']});
try{
 const page=await browser.newPage({viewport:{width:1200,height:780}});
 await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
 page.on('pageerror',e=>console.log(e));
 await page.goto(pathToFileURL(probe).href);
 await page.evaluate(()=>{
   window.playPose=(i,t)=>{
     if(index!==i||mode!=='play'){index=scroll=destination=i;watch=true;view=2;mode='play';planShow()}
     const beat=(t-TRACKS[i].phase)*TRACKS[i].bpm/60;
     stage.draw(10+t+TRACKS[i].start,i,i,1,.5+.5*Math.cos(beat*Math.PI*2),[0,0,0,0],true,0,watchCamera(t),t+TRACKS[i].start,true,true);
     return showRef
   }
 });
 const overrides=JSON.parse(process.argv[4]||'[]');
 const result=await page.evaluate(({overrides})=>{
  const V=(...v)=>new THREE.Vector3(...v),M=()=>new THREE.Matrix4(),abs=Math.abs,max=Math.max,min=Math.min;
  const fps=60,tracks=[],seats=[],clouds=new Map(),q=V();
  const clamp=x=>max(0,min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
  // Group transforms are recomputed on each sample. Cache only the rigid local mesh vertices.
  const cloud=(joint,step=.012)=>{
    if(clouds.has(joint))return clouds.get(joint);
    const v=[],seen=new Set();
    joint.updateWorldMatrix(true,true);const parent=M().copy(joint.matrixWorld).invert();
    joint.traverse(o=>{
      if(!o.isMesh||o.material.transparent||!o.visible)return;
      const local=M().multiplyMatrices(parent,o.matrixWorld),a=o.geometry.attributes.position;
      for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
      const mat=M();
      if(o.isInstancedMesh)o.getMatrixAt(i,mat);
      mat.premultiply(local);
      for(let j=0;j<a.count;j++){
        q.fromBufferAttribute(a,j).applyMatrix4(mat);
        const k=[q.x,q.y,q.z].map(a=>Math.round(a/step)).join(',');
        if(seen.has(k))continue;seen.add(k);v.push(q.x,q.y,q.z)
      }}
    });
    clouds.set(joint,v);return v
  };
  const summary=(stats)=>{
    for(const [k,m] of Object.entries(stats)){
      m.values.sort((a,b)=>a-b);
      for(const p of [.05,.50,.95])m['p'+Math.round(p*100)]=m.values[Math.floor(m.values.length*p)];
      delete m.values;
      for(const x of Object.keys(m))if(typeof m[x]==='number')m[x]=+m[x].toFixed(4)
    }
    return stats
  };
  let t=0;
  const add=(stats,k,v)=>{
    if(!Number.isFinite(v))throw Error('Non-finite '+k);
    const a=stats[k]??={samples:0,over5mm:0,max:-1e8,min:1e8,at:0,values:[]};
    a.samples++;if(v>.005)a.over5mm++;
    if(v>a.max){a.max=v;a.at=t}a.min=min(a.min,v);a.values.push(v)
  };
  for(let i=0;i<3;i++){
    const track=TRACKS[i],{room}=playPose(i,0),{legs,a}=room.actors[0],stats={},rows=[];
    a.parent.updateWorldMatrix(true,true);
    const boxInBand=obj=>{
      obj.updateWorldMatrix(true,true);
      const box=new THREE.Box3(),toBand=M().copy(a.parent.matrixWorld).invert();
      obj.traverse(o=>{if(!o.isMesh||!o.visible)return;
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
       box.union(o.geometry.boundingBox.clone().applyMatrix4(M().multiplyMatrices(toBand,o.matrixWorld)))
      });return box
    };
    const carpet=boxInBand(room.carpet),deck=boxInBand(room.deck),riser=boxInBand(room.riser);
    for(const {seat,from,until} of room.stools){
      const o=overrides[seats.length]||{};
      const row={song:i+1,x:o.x??seat.position.x,z:o.z??seat.position.z,yaw:o.yaw??seat.rotation.y,from:o.from??from,until:o.until??until,stats:{},samples:[]};
      rows.push({seat,o,row});seats.push(row)
    }
    const mats=legs.map(()=>({upper:M(),lower:M(),shoe:M()})),pts=legs.map(l=>({upper:cloud(l.upper),lower:cloud(l.lower),shoe:cloud(l.shoe)}));
    const sole=legs.map(l=>cloud(l.shoe));
    for(let j=0;j<(track.end-track.start)*fps;j++){
      t=j/fps;
      const {pose}=playPose(i,t);a.updateMatrix();
      for(let n=0;n<2;n++)for(const k of ['upper','lower','shoe']){
        legs[n][k].updateMatrix();mats[n][k].multiplyMatrices(a.matrix,legs[n][k].matrix)
      }
      let floor=-1e6,deckEdge=-1e6,riserTouch=-1e6;
      for(let n=0;n<2;n++){
        const m=mats[n].shoe.elements;
        const arr=sole[n];
        for(let b=0;b<arr.length;b+=6){
          const x=arr[b],y=arr[b+1],z=arr[b+2],X=m[0]*x+m[4]*y+m[8]*z+m[12],Y=m[1]*x+m[5]*y+m[9]*z+m[13],Z=m[2]*x+m[6]*y+m[10]*z+m[14];
          const onRug=X>=carpet.min.x&&X<=carpet.max.x&&Z>=carpet.min.z&&Z<=carpet.max.z;
          floor=max(floor,(onRug?carpet.max.y:deck.max.y)-Y);
          deckEdge=max(deckEdge,deck.min.x-X,X-deck.max.x,deck.min.z-Z,Z-deck.max.z);
          riserTouch=max(riserTouch,min(X-riser.min.x,riser.max.x-X,Z-riser.min.z,riser.max.z-Z,riser.max.y-Y))
        }
      }
      add(stats,'throughFloor',floor);add(stats,'beyondDeck',deckEdge);add(stats,'drumRiser',riserTouch);
      add(stats,'sitting',pose.sit);
      for(const {seat,o,row} of rows){
        const preview=Object.keys(o).length>0;
        const visible=preview?smooth((t-row.from)/(o.rise??1.05))*smooth((row.until-t)/(o.fall??.77)):Number(seat.visible);
        if(visible<=.002){
          if(pose.sit>.995&&t>row.from&&t<row.until)add(row.stats,'unseated',1);
          continue
        }
        const sy=preview?(o.height??.915)*visible:seat.scale.y,depth=o.depth??.391,w=o.width??.494,base=seat.position.y,top=base+.52145*sy;
        const seatZ=preview?row.z-(o.slide??0)*(1-pose.sit):seat.position.z;
        const c=Math.cos(row.yaw),s=Math.sin(row.yaw),phase=pose.sit>.995?'sit':'move';
        const st=row.stats;
        let shin=-3,shoe=-3,legsHit=-3,thigh=-3,pad=-3,horizontal=-3,stoolLeg=-3;
        for(let n=0;n<2;n++)for(const k of ['upper','lower','shoe']){
          const m=mats[n][k].elements,arr=pts[n][k];
          let nearest=-5;
          for(let b=0;b<arr.length;b+=3){
            const x=arr[b],y=arr[b+1],z=arr[b+2],X=m[0]*x+m[4]*y+m[8]*z+m[12]-row.x,Y=m[1]*x+m[5]*y+m[9]*z+m[13],Z=m[2]*x+m[6]*y+m[10]*z+m[14]-seatZ;
            const u=abs(X*c-Z*s),v=X*s+Z*c;
            const h=Y-base;
            if(k!=='upper'&&h>0&&h<sy*.344){
              const r=clamp(h/(sy*.343)),dx=u-(.373-.061*r),dz=abs(v)-(.294-.026*r);
              stoolLeg=max(stoolLeg,.041-Math.sqrt(dx*dx+dz*dz))
            }
            // Rounded cushion plan, board underside and soft upper lip. Upper leg
            // contact is intended. Shins and shoes must stay outside the front lip.
            const ux=max(0,(u/w-.67)/.33),vz=max(0,(abs(v)/depth-.67)/.33);
            const margin=min(w*1.037-u,depth*1.073-abs(v),(.33*min(w,depth))*(1.10-Math.sqrt(ux*ux+vz*vz)));
            const under=top-Y;
            if(k==='upper'&&margin>.035&&v<depth-.055)nearest=max(nearest,under);
            if(k!=='upper'&&h>=.218*sy&&h<=.502*sy&&u<w*.9)horizontal=max(horizontal,depth*1.073-v);
            const penetration=min(margin,under,h-.217*sy);
            if(k==='lower')shin=max(shin,penetration);
            else if(k==='shoe')shoe=max(shoe,penetration);
            else thigh=max(thigh,penetration)
          }
          if(k==='upper')pad=max(pad,nearest)
        }
        legsHit=max(shoe,shin,stoolLeg);
        for(const [k,v] of Object.entries({shin,shoe,stoolLeg,thigh,legIntrusion:legsHit,topCompression:pad,frontEdge:horizontal,topHeight:top}))add(st,phase+'.'+k,v);
        if(j%6===0&&(phase==='move'||j%120===0))row.samples.push([t,pose.sit,top,shin,shoe,stoolLeg,thigh,pad,horizontal].map(x=>+x.toFixed(3)))
      }
    }
    tracks.push({song:i+1,carpet,deck,riser,stats:summary(stats)});
    for(const {row} of rows)summary(row.stats)
  }
  return {fps,tracks,seats}
 },{overrides});
 result.failures=[];
 for(const row of result.seats){
   if(!row.stats['sit.legIntrusion']||row.stats.unseated||row.stats['sit.legIntrusion'].max>.005||row.stats['move.legIntrusion']?.max>.005)
     result.failures.push('Stool placement or lift timing '+row.song+' / '+row.x)
 }
 for(const {song,stats} of result.tracks){
   if(stats.throughFloor.max>.006||stats.beyondDeck.max>0||stats.drumRiser.max>0)result.failures.push('Floor or riser '+song)
 }
 if(result.failures.length){console.warn(result.failures);process.exitCode=1}
 fs.writeFileSync(path.join(tmp,tag+'.json'),JSON.stringify(result,null,2));
 for(const x of [...result.tracks,...result.seats]){
   console.log(x.song,x.x??'floor',x.z??'',x.from??'',x.until??'');
   for(const [k,m] of Object.entries(x.stats))console.log(k,m.max,m.at,m.over5mm+'/'+m.samples,m.p5,m.p50,m.p95)
 }
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
