// Offline regression for the five-string bass, keyboard and both sets of hands.
// node 制作/验收/strings_keys.cjs [--frames] [--out FILE] [--part PATH]
// Uses the shipped Three.js build and actual score. --frames runs the WebGL page in local Chrome.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),cli=process.argv.slice(2);
const read=f=>fs.readFileSync(path.resolve(root,f),'utf8').replace(/^\uFEFF/,'').replaceAll('\r','');
const arg=(key,defaultValue)=>cli.includes(key)?cli[cli.indexOf(key)+1]:defaultValue;
const src=read('制作/stage.js'),part=read(arg('--part','制作/stringsKeys.part')).trimEnd(),score=read('资源/notes-live.js');
const metrics=read('制作/验收/strings_keys_metrics.js');
const trackSrc=read('资源/charts.js'),T=require(path.resolve(root,'资源/three.min.js'));
const TRACKS=new Function(trackSrc+';return TRACKS')(),BAND_SCORE=new Function(score+';return BAND_SCORE')();
const tag='    return playhead=>{\n      const clock=';
if(!part.includes(tag))throw Error('Could not find keyboard pose closure');
const inject=part.replace(tag,'    const testRoom={instrument,piano,cat,panda,keys,keyboardHands,assignments,fretting,plucking,bassEvents,wireMesh,bassPose,fingersOnKeys};\n    testRooms.push(testRoom);\n    return testRoom.play=playhead=>{\n      const clock=');
const start=src.indexOf('    const spacing=2.276/36;'),stop=src.indexOf('    // Controls are on the far side',start);
if(start<0||stop<0)throw Error('Could not locate the instrument key bed.');
const harness=new Function('T','TRACKS','BAND_SCORE','room','testRooms',[
 'const PI=Math.PI,tau=2*PI,stage=new T.Group();',
 src.slice(src.indexOf('  const mats=new Map()'),src.indexOf('  function texture(')),
 'const knit=paint,blue=paint(0x254956),red=paint(0xb62830),ivory=paint(0xffe6c8),inky=paint(0x17151c);',
 'function oval(g,x,y,z,w,h,d,m){const o=add(shape("probe-ball",()=>new T.SphereGeometry(1,12,8)),m,x,y,z,g);o.scale.set(w,h,d);return o}',
 'const actors=[null,{},null,{}];for(const i of [1,3]){const a=actors[i];a.a=group(i===1?-3.45:3.43,.05,i===1?.16:-.32);a.a.scale.setScalar(i===1?1.03:1.02);a.a.rotation.y=i===1?.235:-.32;a.torso=group(0,.82,0,a.a)}',
 'const bass=group(-.022,.045,.434,actors[1].torso);bass.rotation.z=.301;bass.name="cat-five-string";',
 'const piano=group(3.43-.76*Math.sin(.32),.89,-.32+.76*Math.cos(.32));piano.rotation.y=-.32;',
 'const keys=paint(0xf4eee0,.15),movingKeys=[];',
 src.slice(start,stop),inject,
 'setupStringsKeys(actors,piano,movingKeys,room)'
].join('\n'));
const rooms=[];for(let r=0;r<3;r++)harness(T,TRACKS,BAND_SCORE,r,rooms);
const results=JSON.parse(new Function('THREE','testRooms','TRACKS','BAND_SCORE',"return (\n"+metrics.trim()+"\n)")(T,rooms,TRACKS,BAND_SCORE));
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
const report={scoreSHA256:digest(score),rigSHA256:digest(part),results};
const dest=path.resolve(root,arg('--out','制作/验收/strings_keys_report.json'));
function finish(){
 fs.writeFileSync(dest,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(results.map(r=>({song:r.song,bass:[r.playedBass,r.sourceBass],keys:[r.playedKeys,r.sourceKeys],faults:r.wrongContacts.length,
   pianoErr:r.fingerKeyGap.max,fretErr:r.fingerFretGap.max,pickErr:r.fingerPluckGap.max,overlap:r.fingerOverlap.count,overlap60:r.overlap60.count,reach:r.maxPianoReach.max,
   minPalm:r.minimumHandSpacing,step:r.maxMoveIn31ms.max,drift:r.pausedReplayDrift.max})),null,2));
 console.log('Saved',dest);
 if(results.some(r=>r.keyCount!==61||r.blackKeys!==25||r.wrongContacts.length||!r.sourceKeys||!r.sourceBass||r.playedKeys!==r.sourceKeys||r.playedBass!==r.sourceBass||r.fingerOverlap.count||r.overlap60.count||r.pausedReplayDrift.max>1e-6))process.exitCode=1
}
if(!cli.includes('--frames'))finish();
else require(path.resolve(__dirname,'strings_keys_frames.cjs'))({root,read,part,inject,score,metrics,results,report})
 .then(finish).catch(e=>{console.error(e);process.exitCode=1});
