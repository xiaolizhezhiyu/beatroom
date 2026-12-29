// Capture the actual DOM type, SVG animation and WebGL stage at a shared fixed time.
const fs=require('fs'),path=require('path'),os=require('os'),{chromium}=require('playwright-core'),{pathToFileURL}=require('url');
const home=path.resolve(__dirname,'../..'),tmp=path.join(os.tmpdir(),'br-show-reel'),fps=25;
fs.mkdirSync(tmp,{recursive:true});
const takes=[[0,.06,86],[0,45.95,124],[1,.18,78],[1,13.05,116],[2,.25,86],[2,120.75,112],[2,145.75,172]];
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
 try{
  const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=33;Math.random=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)});
  await p.goto(pathToFileURL(path.join(home,'BEATROOM · 热单间.html')).href);
  await p.addStyleTag({content:'*{transition:none!important;animation:none!important}'});
  const starts=await p.evaluate(async()=>{
    await sound.unlock();chooseStyle('watch');setMenu(false);
    window.nowAt=12000;window.t=0;sound.position=()=>window.t;
    window.take=(i,sec,warm)=>{
      if(warm){sound.stop();hideGame();index=scroll=destination=i;begin();document.body.classList.add('watchQuiet')}
      window.t=sec;for(let n=0;n<(warm?19:1);n++){nowAt+=warm?100:40;render(nowAt)}
    };
    take(0,1,true);await document.fonts.ready;return TRACKS.map(r=>r.start)
  });
  fs.writeFileSync(path.join(tmp,'timing.json'),JSON.stringify({starts,fps,takes}));
  const c=await p.context().newCDPSession(p);let pos=0;
  for(const [song,start,n] of takes){
   for(let j=0;j<n;j++){
    await p.evaluate(([i,t,w])=>take(i,t,w),[song,start+j/fps,!j]);
    const {data}=await c.send('Page.captureScreenshot',{format:'jpeg',quality:94,fromSurface:true,optimizeForSpeed:true});
    fs.writeFileSync(path.join(tmp,String(pos++).padStart(5,'0')+'.jpg'),Buffer.from(data,'base64'));
   }
   console.log('captured',pos)
  }
  if(errors.length)throw Error(errors.join('\n'))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
