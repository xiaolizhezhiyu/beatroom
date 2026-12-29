const fs=require('fs'),path=require('path'),os=require('os'),{pathToFileURL}=require('url'),{chromium}=require('playwright-core');
const root=path.resolve(__dirname,'../..'),dir=path.join(os.tmpdir(),'beatroom-drumrefine'),bg=process.argv.includes('--old')?'old':'new';
fs.mkdirSync(dir,{recursive:true});
const load=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/^\uFEFF/,'');
let src=load('BEATROOM · 热单间.html');
if (bg==='new'){
const a=src.indexOf('// BEGIN DRUM PERFORMANCE'),b=src.indexOf('// END DRUM PERFORMANCE',a);
let block=load('制作/drumAct.part').replace('const silky=knit(0x6f262b),thread=paint(0xba7861,.17),ribbon=knit(0x302431);','const silky=bandCotton.rabbit,thread=paint(0xc0bbb1,.02),ribbon=knit(0xe2e0db);');
if(a<0||b<0)throw Error('Cannot find performance rig');
src=src.slice(0,a)+block+src.slice(b);
}
src=src.replace('      renderer.render(world,camera);',`
      window.drumDbg={renderer,camera,world,portraits,actor:portraits[index].actors[2],kit:portraits[index].frame.getObjectByName('drums-actions').parent};
      if(!window.offscreen)renderer.render(world,camera);`);
const file=path.join(dir,'drum.html');fs.writeFileSync(file,src);
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files']});try{
 const p=await browser.newPage({viewport:{width:1120,height:700}});
 p.on('pageerror',e=>console.error(e.stack));p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
 await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
 await p.goto(pathToFileURL(file).href);await p.waitForTimeout(650);
 await p.evaluate(()=>{
 index=scroll=destination=0;mode='play';watch=true;planShow();view=1;window.offscreen=true;
 let time=32;
 window.shot=(t,angle,song=0)=>{
   if(song!==index){index=scroll=destination=song;planShow()}
   const beat=(t-TRACKS[index].phase)*TRACKS[index].bpm/60;
   const draw=()=>stage.draw(time+=.107,index,index,1,.5+.5*Math.cos(beat*Math.PI*2),[0,0,0,0,0],true,0,{lane:1,mode:angle,speed:5,strength:1},TRACKS[index].start+t,true,true);
   for(let k=0;k<10;k++)draw();
   const {renderer,world,camera,actor,kit}=drumDbg;const V=(...a)=>new THREE.Vector3(...a);
   world.updateMatrixWorld(true);const aim=[-.196,1.967,-1.04];
   const poses={top:[[0,5.7,-1.61],[-.14,1.83,-1.08],44],side:[[-2.72,2.48,-1.02],[-.176,1.93,-1.09],40],face:[[-.22,2.48,.3],[-.19,1.98,-1.16],64],front:[[-.81,3,2.05],[-.28,1.99,-.9],43],rear:[[-2.62,3.1,-3.05],[-.67,1.865,-1.078],40],hand:[[-1.16,2.34,-.53],[-.435,1.909,-1.094],43],legs:[[2.25,.86,-1.48],[-.1,.96,-1.16],47]};
   const cam=camera.clone();if(poses[angle]){
     const [eye,target,fov]=poses[angle];cam.position.copy(kit.localToWorld(V(...eye)));cam.lookAt(kit.localToWorld(V(...target)));cam.fov=fov;cam.near=.02;cam.updateProjectionMatrix();
   }
   renderer.render(world,cam);return renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]
 }
 });
 for(const cfg of (process.env.DRUM_VIEWS?JSON.parse(process.env.DRUM_VIEWS):[[31.11,'portrait'],[31.11,'detail'],[31.11,'top'],[31.11,'side'],[31.11,'front'],[31.11,'hand'],[31.11,'rear'],[31.11,'legs']])){
 const data=await p.evaluate(a=>window.shot(...a),cfg);fs.writeFileSync(path.join(dir,bg+'-'+cfg.join('-')+'.jpg'),Buffer.from(data,'base64'));
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
