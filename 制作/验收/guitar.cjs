// Offline tests use the same Three.js objects and placement functions as the stage.
// Texture generation is skipped. Use live strings, fingertip meshes and the actual score.
// Run with node 制作/验收/guitar.cjs [--part path] [--out path].
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),cli=process.argv.slice(2);
const read=f=>fs.readFileSync(path.resolve(root,f),'utf8').replace(/^\uFEFF/,'').replaceAll('\r','');
const arg=(name,defaultValue)=>cli.includes(name)?cli[cli.indexOf(name)+1]:defaultValue;
const stage=read('制作/stage.js'),score=read('资源/notes-live.js'),part=read(arg('--part','制作/guitarLive.part')).trimEnd();
const T=require(path.resolve(root,'资源/three.min.js'));
const TRACKS=new Function(read('资源/charts.js')+';return TRACKS')(),BAND_SCORE=new Function(score+';return BAND_SCORE')();
const target='    play(null);return play';
if(!part.includes(target))throw Error('Could not find the live guitar pose function.');
const source=part.replace(target,'    play(null);return {groups,opens,play,fret,pluck,pick,instrument,body,wires,gauge,strY,strZ,fretX}');
const mount=new Function('T','TRACKS','BAND_SCORE','room',[
  'const PI=Math.PI,tau=PI*2,stage=new T.Group();',
  stage.slice(stage.indexOf('  const mats=new Map()'),stage.indexOf('  function texture(')),
  'const texture=()=>null,knit=paint;',
  'function oval(g,x,y,z,w,h,d,m){const o=add(shape("probe-ball",()=>new T.SphereGeometry(1,16,12)),m,x,y,z,g);o.scale.set(w,h,d);return o}',
  source,
  'return setupGuitarLive({hands:[],torso:group(0,.82,0),pawColor:0x42404b},room);'
].join('\n'));
const norm=x=>+x.toFixed(7),digest=s=>crypto.createHash('sha256').update(s).digest('hex');
const stats=a=>{a.sort((a,b)=>a-b);const q=p=>a.length?norm(a[Math.floor(p*(a.length-1))]):0;return {count:a.length,p50:q(.5),p95:q(.95),p99:q(.99),max:q(1)}};
const results=[];
for(const [song,track] of TRACKS.entries()){
  const r=mount(T,TRACKS,BAND_SCORE,song);
  const events=BAND_SCORE.guitar.filter(n=>n[0]>=track.start&&n[0]<track.end);
  const s={song,tuning:r.opens,sourceNotes:events.length,groups:r.groups.length,sounded:0,fretted:0,openStrings:0,frames:0,failureCount:0,issues:[]};
  const bad=(type,at,data={})=>{s.failureCount++;if(s.issues.length<16)s.issues.push({type,at,...data})};
  const fret=[],pick=[],sweep=[],move=[],replay=[];
  const held=new T.Vector3(),p=new T.Vector3(),q=new T.Vector3();
  // String rings at the pick, the crown of the fret, and the fretting fingertip.
  function wire(string,ring){
    const buf=r.wires.mesh.geometry.attributes.position;
    p.set(0,0,0);
    for(let k=0;k<7;k++)p.add(q.fromBufferAttribute(buf,(string*46+ring)*7+k));
    return p.multiplyScalar(1/7)
  }
  r.body.updateWorldMatrix(true,true);
  for(const m of r.body.children){
    m.geometry.computeBoundingBox();
    const b=m.geometry.boundingBox.clone().applyMatrix4(m.matrix);
    if(b.min.x<-.85||b.max.x>1.28||b.min.y<-.4||b.max.y>.4||b.min.z<-.21||b.max.z>.3)bad('body-bounds',track.start,{min:b.min.toArray(),max:b.max.toArray()});
  }
  const pitchesBefore=events.map(e=>e[1]).sort((a,b)=>a-b);
  const pitchesAfter=r.groups.flatMap(g=>g.voicing.map(e=>e.n)).sort((a,b)=>a-b);
  if(JSON.stringify(pitchesBefore)!==JSON.stringify(pitchesAfter))bad('pitch-inventory',track.start);
  for(const g of r.groups){
    if(!g.voicing.length||g.voicing.length!==g.notes.length||new Set(g.voicing.map(n=>n.s)).size!==g.voicing.length)bad('voicing',g.t);
    for(const n of g.voicing){
      r.play(n.t);s.sounded++;sweep.push(n.t-g.t);
      if(!g.notes.some(src=>src.n===n.n)||r.opens[n.s]+n.fret!==n.n||n.fret<0||n.fret>22)bad('tuning',n.t,{midi:n.n});
      if(!n.fret)s.openStrings++;
      else {
        s.fretted++;
        const finger=r.fret.tips.find(f=>f.userData.midi===n.n&&f.userData.string===n.s&&f.userData.fret===n.fret);
        if(!finger)bad('finger-missing',n.t,{midi:n.n});
        else{
          const hit=wire(n.s,38);
          const distance=Math.abs(finger.position.distanceTo(hit)-finger.userData.radius-r.gauge(n.s));
          const x=finger.position.x,crown=held.copy(wire(n.s,35));
          fret.push(distance);
          if(!(distance<.001&&finger.userData.contact>.98&&x>r.fretX(n.fret)&&x<r.fretX(n.fret-1)&&Math.abs(crown.z-.1214-r.gauge(n.s))<.001))bad('fret',n.t,{midi:n.n,distance,pressure:finger.userData.contact});
        }
      }
      const hit=wire(n.s,8),finger=r.pluck.tips[n.digit];
      // The pick is tilted, so the pick reference point is offset in depth from its cutting edge.
      const error=song===2?Math.abs(finger.position.distanceTo(hit)-finger.userData.radius-r.gauge(n.s)):Math.hypot(r.pick.position.x-hit.x,r.pick.position.y-hit.y);
      pick.push(error);
      if(!(error<.001&&(song!==2||finger.userData.string===n.s&&finger.userData.contact>.98)))bad('picking',n.t,{string:n.s,error});
    }
  }
  const objectList=[r.pick,r.fret.palm,r.pluck.palm,...r.pluck.tips,...r.fret.tips];
  const sample=()=>objectList.flatMap(m=>m.position.toArray());
  let prior=null;
  for(let k=0;k<(track.end-track.start)*60;k++){
    const time=track.start+k/60;
    r.play(time);s.frames++;
    const current=sample();
    if(!current.every(Number.isFinite))bad('invalid-position',time);
    if(prior)for(let j=0;j<current.length;j+=3){
      const step=Math.hypot(current[j]-prior[j],current[j+1]-prior[j+1],current[j+2]-prior[j+2]);
      move.push(step);
      if(step>.11)bad('motion',time,{object:objectList[j/3].name,step});
    }
    if(k%239===0){
      if(!r.wires.mesh.geometry.attributes.position.array.every(Number.isFinite))bad('invalid-wire',time);
      r.play(time+1.846);r.play(time);
      const error=Math.max(...sample().map((x,j)=>Math.abs(x-current[j])));
      replay.push(error);if(error>1e-6)bad('seek',time,{error});
    }
    prior=current
  }
  Object.assign(s,{fingerWireGap:stats(fret),pickingError:stats(pick),chordRollSeconds:stats(sweep),stepAt60fps:stats(move),seekDrift:stats(replay)});
  results.push(s)
}
const file=path.resolve(root,arg('--out','制作/验收/guitar_report.json'));
fs.writeFileSync(file,JSON.stringify({scoreSHA256:digest(score),rigSHA256:digest(part),results},null,2)+'\n');
console.log(JSON.stringify(results,null,2));console.log('Saved',file);
if(results.some(s=>s.failureCount||s.sourceNotes!==s.sounded||!s.sounded))process.exitCode=1;
