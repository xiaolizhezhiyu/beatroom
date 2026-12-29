// Run with node 制作/验收/drum-refine-kinematics.cjs --live --fps 60
const fs=require('fs'), path=require('path');
const prefix=fs.readFileSync(path.join(__dirname,'drums.cjs'),'utf8').split('function inspect(room){')[0];
const {V,Q,E,T,make,TRACKS,BAND_SCORE,placements,arg}=new Function('require','__dirname','process',prefix+'return {V,Q,E,T,make,TRACKS,BAND_SCORE,placements,arg}')(require,__dirname,process);
const fps=+arg('--fps',30), radius=+arg('--butt',.147);
const barrels=[[[-1.127,1.35,-.801],0,-.058,.1595,.48,'snare'],[[-.469,1.951,-.213],-.235,-.088,.245,.41,'hi'],[[.497,1.908,-.213],-.235,.088,.265,.45,'mid'],[[1.309,1.11,-.718],0,0,.4245,.526,'floor'],[[0,.922,.06],Math.PI/2,0,.515,.834,'bass']].map(([p,x,z,h,r,k])=>({p:new V(...p),inv:new Q().setFromEuler(new E(x,0,z)).invert(),h,r,k}));
const shape=new V(),X=new V(),Y=new V(),Z=new V(),C=new V(),L=new V(),R=new V(),D=new V();
function end(o){return new V(0,o.scale.y,0).applyQuaternion(o.quaternion).add(o.position)}
function dist(p,a,b){D.subVectors(b,a);const u=Math.max(0,Math.min(1,L.subVectors(p,a).dot(D)/D.lengthSq()));return L.addScaledVector(D,-u).length()}
for(let room=0;room<3;room++){
 const {actor,kit,arms,legs,clock,tracks,update,findAfter}=make(T,TRACKS,BAND_SCORE,room,placements);
 let mins={},ticks=0,base=new T.Matrix4(),last=[new V(),new V()];
 for(let t=clock.start;t<=clock.end;t+=1/fps){
  update(t,t-clock.start);ticks++;base.copy(kit.matrix).invert().multiply(actor.a.parent.matrix).multiply(actor.a.matrix).multiply(actor.torso.matrix);
  const inv=base.clone().invert();
  function record(key,val,k){
   if(!mins[key]||val<mins[key].val){
     const i=findAfter(tracks[k],t);mins[key]={val:+val.toFixed(6),t:+(t-clock.start).toFixed(4),k,pose:(tracks[k][i-1]?.key||'rest')+'>'+(tracks[k][i]?.key||'rest')}
   }
  }
  function check(key,p,rad,k){
   for(const b of barrels){
    shape.subVectors(p,b.p).applyQuaternion(b.inv);
    const a=Math.hypot(shape.x,shape.z)-b.r,d=Math.abs(shape.y)-b.h;
    const gap=Math.min(Math.max(a,d),0)+Math.hypot(Math.max(0,a),Math.max(0,d))-rad;
    record(key+' vs '+b.k,gap,k)
   }
  }
  for(let k=0;k<2;k++){
   const a=arms[k],other=arms[1-k],m=a.grip,w=end(a.lower),b=a.lower.position,s=a.upper.position;
   const l=legs[k],ankle=end(l.lower),knee=l.lower.position,hip=l.upper.position;
   const socket=new V(a.k*.403,.391,.02).applyMatrix4(base);
   record('negative shoulder shift',-socket.distanceTo(s),k);
   if(ticks>1)record('negative elbow velocity',-last[k].distanceTo(b)*fps,k);
   last[k].copy(b);
   const u=new V(0,0,1).applyQuaternion(m.quaternion),tail=m.position.clone().addScaledVector(u,-radius),tip=m.position.clone().addScaledVector(u,.803);
   const palm=new V(a.k*.017,.042,0).applyQuaternion(m.quaternion).add(m.position);
   check('hand',palm,.112,k);
   record('other hand',palm.distanceTo(other.grip.position)-.218,k);
   for(let j=0;j<=12;j++){
    const f=j/12;
    X.lerpVectors(hip,knee,f);Y.lerpVectors(knee,ankle,f);Z.lerpVectors(b,w,f);C.lerpVectors(s,b,f);
    check('thigh',X,.15-.015*f,k);check('shin',Y,.14-.032*f,k);
    check('forearm',Z,.117-.028*f,k);check('bicep',C,.127,k);
    record('forearm vs thigh',dist(Z,hip,knee)-.117-.14+.028*f,k);
    record('forearm vs stick',dist(Z,tail,tip)-(f<.845?.117-.025*f:.066)-.022,k);
    record('upper vs stick',dist(C,tail,tip)-.15,k);
    record('stick vs opposite forearm',dist(R.lerpVectors(other.lower.position,end(other.lower),f),tail,tip)-.13,k);
    Z.applyMatrix4(inv);
    record('forearm vs body',((Math.abs(Z.x)/.44)**2.42+(Math.abs(Z.z)/.322)**2.42)**(1/2.42)*.322-.322-(f<.845?.117-.025*f:.066)/.92,k);
   }
  }
 }
 console.log(room,ticks,Object.fromEntries(Object.entries(mins).filter(([k,m])=>m.val<.025)));
}

