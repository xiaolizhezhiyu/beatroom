// Motion probe for the six hands on the three pitched instruments. The event checks
// in guitar.cjs and strings_keys.cjs are complementary; this measures the in-betweens.
const fs=require('fs'),path=require('path'),os=require('os');
const root=path.resolve(__dirname,'../..'),folder=path.join(os.tmpdir(),'br-joints'),original=process.argv.includes('--original');
const read=f=>fs.readFileSync(path.resolve(root,f),'utf8').replace(/^\uFEFF/,'').replaceAll('\r','');
const code=(file,name,last,entry)=>{let s=read('制作/验收/'+file+'.cjs');s=s.slice(0,s.indexOf(last)).replace("'制作/"+name+".part'",JSON.stringify(original?path.join(folder,name+'.part'):'制作/'+name+'.part'));return new Function('require','__dirname',s+'\nreturn '+entry)(require,__dirname)};
const {T,TRACKS,rooms}=code('strings_keys','stringsKeys','const results=','{T,TRACKS,rooms}');
const g=code('guitar','guitarLive','const norm=','TRACKS.map((_,i)=>mount(T,TRACKS,BAND_SCORE,i))');
const fps=60,stats={};let frames=0;fs.mkdirSync(folder,{recursive:true});
function add(name,v,t){let a=stats[name]??={v:[],max:-1000};a.v.push(v);if(v>a.max){a.max=v;a.t=t}}
const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),cur=new T.Vector3(),v=new T.Vector3(),acc=new T.Vector3();
for(const [i,r] of rooms.entries()){
 const info=TRACKS[i],a=g[i],paws=[r.fretting,r.plucking,...r.keyboardHands.map(s=>s.paw),a.fret,a.pluck];
 const sleeves=[r.cat.torso,r.cat.torso,r.panda.torso,r.panda.torso,a.instrument.parent,a.instrument.parent].map((o,k)=>{
   const arm=o.getObjectByName(['bass-fretting','bass-picking','piano-left','piano-right','guitar-neck','guitar-strum'][k]+'-arm');
   return {arm,name:paws[k].root.name,v:arm.children[3].position.clone(),q:arm.children[4].quaternion.clone()}
 });
 const entries=paws.map((h,id)=>({h,mesh:h.root.getObjectByName(h.root.name+'-digits'),n:h.root.name,points:[h.palm,...h.tips].map(m=>({m,last:new T.Vector3(),dv:new T.Vector3()}))}));
 for(let j=0;j<(info.end-info.start)*fps;j++){
  const t=info.start+j/fps;r.play(t);a.play(t);frames++;
  for(const {arm,name,v,q} of sleeves){
   const elbow=arm.children[3],cuff=arm.children[4];
   if(j){
    add(name+' elbow',v.distanceTo(elbow.position),t);
    add(name+' roll',q.angleTo(cuff.quaternion)*180/Math.PI,t)
   }
   v.copy(elbow.position);q.copy(cuff.quaternion)
  }
  for(const {n,h,points,mesh} of entries){
   const p=mesh.geometry.attributes.position;
   for(const [k,{m,last,dv}] of points.entries()){
    const name=k?n+'-tip':n+'-palm';
    if(j){
      v.subVectors(m.position,last);add(name+' Δ',v.length(),t);
      if(j>1)add(name+' Δ²',acc.subVectors(v,dv).length(),t);
      dv.copy(v)
    }
    last.copy(m.position);
    if(k){
     const pace=p.count/5,idx=(k-1)*pace,half=5;
     x.fromBufferAttribute(p,idx).add(y.fromBufferAttribute(p,idx+half)).multiplyScalar(.5);
     let L=0;
     for(let q=1;q<=11;q++){
       const start=idx+10*q;
       y.fromBufferAttribute(p,start).add(z.fromBufferAttribute(p,start+half)).multiplyScalar(.5);L+=x.distanceTo(y);x.copy(y)
     }
     if(k<5)add(n+' length',L,t);
     const threshold=.004;
     for(let f=0;f<k-1;f++){
       const other=h.tips[f],penetration=other.userData.radius+m.userData.radius-m.position.distanceTo(other.position);
       if(penetration>threshold)add(n+(k===5?' digit-5 overlap':' overlap'),penetration,t)
     }
    }
   }
  }
 }
}
const out={frames,fps,fields:['count','p05','median','p95','p99','max','timeOfMax'],samples:{}};
for(const [name,a] of Object.entries(stats)){
 a.v.sort((a,b)=>a-b);
 const q=f=>+a.v[Math.floor(f*(a.v.length-1))].toFixed(5);
 out.samples[name]=[a.v.length,q(.05),q(.5),q(.95),q(.99),q(1),+a.t.toFixed(5)];
 if(!name.includes('length')||process.argv.includes('--all'))console.log(name.padEnd(25),out.samples[name].join(' '));
}
const dest=process.argv.includes('--save')?__dirname:folder;
fs.writeFileSync(path.join(dest,'hand-paths-'+(original?'before':'after')+'.json'),JSON.stringify(out,null,2));

