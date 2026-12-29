// Third-song auto camera. All generated pages, stills, and frame records live under TEMP.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const root=path.resolve(__dirname,'../..'),tmp=path.join(os.tmpdir(),'br-vinyl-rehearsal');
fs.mkdirSync(tmp,{recursive:true});
const html=path.join(root,'BEATROOM · 热单间.html'),probe=path.join(tmp,'rehearsal.html');
let src=fs.readFileSync(html,'utf8');
const hook='      renderer.render(world,camera);';
if(!src.includes(hook))throw Error('Render hook missing');
src=src.replace(hook,'      window.D={world,room:portraits[index],camera,renderer,pose:poses[0],look,shotTravel,shot};camera.updateMatrixWorld(true);portraits[index].frame.updateWorldMatrix(true,true);');
fs.writeFileSync(probe,src);
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files']});
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080}});
 await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
 page.on('pageerror',e=>console.error(e));
 await page.goto(pathToFileURL(probe).href);
 const info=await page.evaluate(()=>{
  mode='play';chooseStyle('watch');index=scroll=destination=2;view=-2;watch=true;planShow();stage.resize(1920,1080);
  window.go=f=>{
    const t=Math.max(0,f/25),abs=TRACKS[index].start+t,b=(t-TRACKS[index].phase)*TRACKS[index].bpm/60;
    stage.draw(15+f/25,index,index,1,.5+.5*Math.cos(2*Math.PI*b),[0,0,0,0],true,0,watchCamera(t),abs,true,true);
    return window.D
  };
  for(let f=-48;f<=0;f++)go(f);
  const members=D.room.actors.map(a=>{let names=[];a.a.traverse(o=>{if(o.name&&o.name.length<55)names.push(o.name)});return {fields:Object.keys(a),names:[...new Set(names)].slice(0,110)}});
  let extra=[];D.room.frame.traverse(o=>{if(o.name&&/^(drum|stick|keyboard|piano|fret|[Aa]coustic)/.test(o.name))extra.push(o.name)});
  return {cuts:watchCuts,members,extra:[...new Set(extra)].slice(0,125),len:lengthSec(),aspect:D.camera.aspect,track:TRACKS[index].start}
 });
 fs.writeFileSync(path.join(tmp,'info.json'),JSON.stringify(info,null,2));
 console.log('cue sheet',JSON.stringify(info.cuts),info.len,info.aspect);
 if(process.argv[2]==='info')return;
 const run=fs.readFileSync(path.join(__dirname,'rehearsal-pass.js'),'utf8');
 await page.evaluate(run);
 const frames=[],shots=(process.argv[2]||'').split(',').filter(Boolean).map(Number).map(t=>Math.round(25*t));
 const count=shots.length?Math.max(...shots)+1:Math.ceil(info.len*25);
 for(let i=0;i<count;i+=240){
   const j=Math.min(i+240,count);
   const result=await page.evaluate(([a,b,shots])=>window.scan(a,b,shots),[i,j,shots]);
   frames.push(...result.frames);
   for(const [f,img,border] of result.stills){
     fs.writeFileSync(path.join(tmp,'f'+f+'.jpg'),Buffer.from(img,'base64'));
     console.log('Alpha check',f/25,JSON.stringify(border))
   }
 }
 if(!shots.length)fs.writeFileSync(path.join(tmp,'frames.json'),JSON.stringify(frames));
 console.log('rehearsed',frames.length,'frames')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
