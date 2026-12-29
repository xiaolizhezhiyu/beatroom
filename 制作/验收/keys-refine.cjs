// Keyboard verification in a temporary in-memory variant, no rebuilding the main page.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const root=path.resolve(__dirname,'../..'),tmp=path.join(os.tmpdir(),'beatroom-keysrefine');
fs.mkdirSync(tmp,{recursive:true});
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/^\uFEFF/,'').replaceAll('\r','');
const args=process.argv.slice(2),tag=args[0]||'after',old=tag==='before',shipped=tag==='shipped';
const html=read("BEATROOM · 热单间.html"),a=html.indexOf('  // BEGIN STRINGS AND KEYS'),b=html.indexOf('  // END STRINGS AND KEYS',a)+'  // END STRINGS AND KEYS'.length;
if(old&&!fs.existsSync(path.join(tmp,'base.part')))fs.writeFileSync(path.join(tmp,'base.part'),html.slice(a,b));
let part=old?fs.readFileSync(path.join(tmp,'base.part'),'utf8'):shipped?html.slice(a,b):read('制作/stringsKeys.part').trimEnd();
part=part.replace('    return playhead=>{\n      const clock=', '    window.krooms.push({piano,panda,keys,keyboardHands,assignments,fingersOnKeys});\n    return playhead=>{\n      const clock=')
 .replace('const jacket=isCat?blue:red,hem=isCat?paint(0x9c522e,.26):paint(0x252e42,.18);','const jacket=isCat?bandCotton.cat:bandCotton.panda,hem=paint(0xd5d3cc,.03);')
 .replace('isCat?paint(0xd5a774):paint(0x677089)','paint(0xbcbab5,.02)').replace('isCat?cream:INK,0,.001,0,cuff','paint(0xe8e6df),0,.001,0,cuff');
const draw=`      if(window.kprobe)return;
      if(window.kcam){
        const [from,to,fov]=window.kcam,ref=krooms[index].piano;
        ref.updateWorldMatrix(true,false);
        camera.position.copy(new T.Vector3(...from).applyMatrix4(ref.matrixWorld));
        camera.up.set(0,1,0).transformDirection(ref.matrixWorld);
        camera.lookAt(new T.Vector3(...to).applyMatrix4(ref.matrixWorld));
        camera.fov=fov;camera.updateProjectionMatrix();
      }
      renderer.render(world,camera);`;
const output=path.join(tmp,'keys-'+tag+'.html');
fs.writeFileSync(output,(html.slice(0,a)+part+html.slice(b)).replace('function makeStage(canvas){','window.krooms=[];function makeStage(canvas){').replace('      renderer.render(world,camera);',draw));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--allow-file-access-from-files','--enable-unsafe-swiftshader']});
 try{
 const p=await browser.newPage({viewport:{width:1040,height:650}});
 p.on('pageerror',e=>console.error(e.stack));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))});
 await p.addInitScript(()=>window.requestAnimationFrame=()=>0);await p.goto(pathToFileURL(output).href);
 const hi=await p.evaluate(()=>{if(krooms.length!==3)throw Error('Missing rooms');return krooms.map(r=>{
  const notes=r.assignments.flatMap(s=>s.grips.flatMap(g=>g.notes)),hits=new Map();
  for(const n of notes)hits.set(n.t,(hits.get(n.t)||0)+(n.key.accidental?1.12:1));
  return [...hits.entries()].sort((a,b)=>b[1]-a[1])[0][0];
 })});console.log('Chords',hi);
 const cams={wide:[[.31,.82,2.8],[.02,.43,-.44],40],hands:[[.17,.92,.772],[.093,.115,-.25],37],side:[[1.28,.539,.307],[.13,.168,-.26],32],profile:[[2.28,.87,-.155],[.038,.439,-.477],43],over:[[-.04,1.03,.365],[.01,.135,-.248],46]};
 if(!args.includes('--no-stills'))for(let [name,v] of Object.entries(cams))for(let t of args.includes('--sweep')?[...hi,5.7,112.08,226.17,390.85]:[hi[0],112.08]){
 const data=await p.evaluate(([v,t])=>{
   mode='play';index=scroll=destination=TRACKS.findIndex(a=>t>=a.start&&t<a.end);watch=true;planShow();view=3;window.kcam=v;
   for(let j=2;j>=0;j--)stage.draw(10+t-j*.04,index,index,1,.5,[0,0,0,0],true,0,watchCamera(t-TRACKS[index].start),t-j*.04,true,true);
   return $('stage').toDataURL('image/jpeg',.96).split(',')[1]
 },[v,t]);fs.writeFileSync(path.join(tmp,tag+'-'+name+'-'+t+'.jpg'),Buffer.from(data,'base64'));
 }
 if(args.includes('--metrics')){
 const script=read('制作/验收/keys-refine-metrics.js');
 const summary=await p.evaluate(script);console.log(JSON.stringify(summary));fs.writeFileSync(path.join(tmp,tag+'-scores.json'),JSON.stringify(summary,null,2));
 if(!old&&['distalUpperInTorso','fingerOverlap','unplayedBlackKey','sleeveInKeys','sleeveInTorso','cuffInTorso','contactError','headToHands'].some(key=>summary.metrics[key].count))throw Error('Keyboard clearance check failed')
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
