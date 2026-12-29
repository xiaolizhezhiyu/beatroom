const fs=require('fs'),path=require('path');
const prefix=fs.readFileSync(path.join(__dirname,'drums.cjs'),'utf8').split('function inspect(room){')[0];
const {V,Q,E,T,make,TRACKS,BAND_SCORE,placements,arg}=new Function('require','__dirname','process',prefix+'return {V,Q,E,T,make,TRACKS,BAND_SCORE,placements,arg}')(require,__dirname,process);
const lens=JSON.parse(process.env.LENSES||'[[ -1.92,4.57,-1.25,-1.21,2.06,-2,3.16,0.18,0.25]]');
const cam=new T.PerspectiveCamera(43,16/9,.20,84),g=new T.Vector3(),v=new T.Vector3(),target=new T.Vector3();
const rot=new E(.177,0,0),kitYaw=new E(0,-.09,0),offset=new V(-1.16,0,-1.2);
function proj(s){g.copy(s).applyEuler(kitYaw).add(offset).applyEuler(rot).project(cam);return [Math.abs(g.x),Math.abs(g.y)]}
for(let r=0;r<3;r++){
 const {clock,arms,update,picked}=make(T,TRACKS,BAND_SCORE,r,placements);
 for(const lensArray of lens){
  const [x,y,z,a,b,c,d,p=.4,q=.5]=lensArray;
  const hits={},m={};
  function add(key,u,t){
    const o=hits[key]??={count:0,out:0,worst:0,time:0};
    o.count++;if(u>.985)o.out++;
    if(u>o.worst){o.worst=+u.toFixed(4);o.time=+t.toFixed(3)}
  }
  function pose(t){
   const orbit=.135*Math.sin(t*.55)+.07*Math.sin(t*.29),drift=Math.sin(t*.43)*.09;
   cam.position.set(x+p*orbit,y+q*drift,z).applyEuler(rot);cam.lookAt(target.set(a,b,c).applyEuler(rot));cam.updateMatrixWorld(true);update(clock.start+t,t);
  }
  for(const hit of picked){
   const t=hit.t-clock.start;
   pose(t);
   const u=proj(hit.target);
   add(hit.key,Math.max(...u),t);
  }
  for(let t=0;t<clock.end-clock.start;t+=1/120){
   pose(t);
   for(const arm of arms){
    const u=proj(arm.grip.position);add('hands',Math.max(...u),t);
    const w=proj(v.set(0,0,.803).applyQuaternion(arm.grip.quaternion).add(arm.grip.position));add('tips',Math.max(...w),t)
   }
  }
  console.log(r,lensArray.join(' '),...Object.entries(hits).filter(([k,h])=>h.worst>.80).map(([k,h])=>k+" "+h.worst+" +"+h.out))
 }
}



