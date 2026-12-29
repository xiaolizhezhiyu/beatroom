// Lens rehearsal in a temporary HTML. Never writes to stage.js or the main HTML.
const fs=require('fs'),path=require('path'),os=require('os'),{pathToFileURL}=require('url'),{chromium}=require('playwright-core');
const root=path.resolve(__dirname,'../..'),dir=path.join(os.tmpdir(),'beatroom-drumrefine');fs.mkdirSync(dir,{recursive:true});
const file=path.join(dir,'framing.html'),key='const [lane,kind,from,to,minWidth]=views[j];';
let src=fs.readFileSync(path.join(root,'BEATROOM · 热单间.html'),'utf8');
if(!src.includes(key))throw Error('Camera hook changed');
src=src.replace(key,"if(views[j][0]===1 && views[j][1]==='detail' && window.lens){const [x,y,z,a,b,c,d,p=.4,q=.5]=window.lens;views[j]=[1,'detail',[x+orbit*p,y+drift*q,z],[a,b,c],d]}"+key)
.replace('      renderer.render(world,camera);',"      if(!window.noRender)renderer.render(world,camera);");
fs.writeFileSync(file,src);
const lens=JSON.parse(process.env.LENSES||'null')||[null,[-2.12,3.83,-1.04,-1.73,2,-2.08,2.38],[-2.52,3.76,-1.16,-1.69,1.99,-2.10,2.35],[-1.45,3.87,-.79,-1.68,1.99,-2.08,2.39],[-2.64,3.48,-1.38,-1.74,1.98,-2.15,2.35],[-2.98,3.53,-1.45,-1.72,1.97,-2.17,2.41]];
const moments=JSON.parse(process.env.MOMENTS||'[[0,11.06],[1,52.22],[2,24.8]]');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files']});try{
const p=await browser.newPage({viewport:{width:1280,height:720}});
p.on('pageerror',e=>console.error(e.stack));
await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=19025;Math.random=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)});
await p.goto(pathToFileURL(file).href);await p.waitForTimeout(540);
await p.evaluate(()=>{
let now=20,lastSong=-1;
const c=document.createElement('canvas'),ctx=c.getContext('2d',{alpha:false});
window.frameTake=(lens,song,t)=>{
 if(song!==lastSong){index=scroll=destination=song;mode='play';chooseStyle('watch');watch=true;planShow();lastSong=song}
 view=1;window.lens=lens;
 const music=TRACKS[index],beat=(t-music.phase)*music.bpm/60;
 for(let n=0;n<20;n++){
 window.noRender=n<19;now+=.139;
 stage.draw(now,index,index,1,.5+.5*Math.cos(beat*Math.PI*2),[0,0,0,0,0],true,0,{lane:1,mode:'detail',speed:5.5,strength:1},music.start+t,true,true);
 }
 c.width=1280;c.height=720;ctx.fillStyle=['#170c1d','#091324','#1d1010'][song];ctx.fillRect(0,0,c.width,c.height);ctx.drawImage($('stage'),0,0,c.width,c.height);
 return c.toDataURL('image/jpeg',.94).split(',')[1];
};
});
for(const [song,t] of moments)for(const [i,L] of lens.entries()){
const data=await p.evaluate(args=>window.frameTake(...args),[L,song,t]);
fs.writeFileSync(path.join(dir,'lens-'+i+'-'+song+'-'+t+'.jpg'),Buffer.from(data,'base64'));
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
