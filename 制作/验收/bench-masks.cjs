// Render the whole first watch-mode show in sequence. Never seek between shots.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core'),{pathToFileURL}=require('url');
const root=path.resolve(__dirname,'../..'),html=path.join(root,'BEATROOM · 热单间.html'),fps=25;
const proof=process.argv.includes('--proof'),dir=path.join(os.tmpdir(),'br-tansir-redmask-1080');
fs.mkdirSync(dir,{recursive:true});
const digest=crypto.createHash('sha256').update(fs.readFileSync(html)).update(fs.readFileSync(__filename)).digest('hex');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-frame-rate-limit','--disable-gpu-vsync','--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling','--disable-backgrounding-occluded-windows','--enable-gpu','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 try{
 const p=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1,reducedMotion:'no-preference'}),errors=[];
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=33;Math.random=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)});
 await p.goto(pathToFileURL(html).href);
 await p.addStyleTag({content:`*{transition:none!important;animation:none!important}
  #hud,#featured,#viewbar,#theatre,#menu,#top,#overlay,#notice,#playCanvas,#scratchCanvas{display:none!important}
  #showFilm:before{opacity:var(--wash,0)!important}`});
 const info=await p.evaluate(async fps=>{
   if(!stage)throw Error('No stage');
   window.failGL=false;$('stage').addEventListener('webglcontextlost',()=>window.failGL=true);
   await sound.unlock();chooseStyle('watch');setMenu(false);index=scroll=destination=0;
   window.filmT=0;sound.position=()=>window.filmT;begin();document.body.classList.add('watchQuiet');
   const ease=x=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u)};
   const cues=SHOW_CUES[0];
   window.filmFrame=(f,warm=false)=>{
     const sec=f/fps;window.filmT=sec;
     if(warm)for(let n=17;n>0;n--)render(12000+sec*1000-n*100);
     render(12000+sec*1000);
     const wash=Math.max(ease((6.35-sec)/.55),ease((sec-cues[0][0]/1000+.30)/.30)*ease((cues.at(-1)[1]/1000+.32-sec)/.32));
     $('showFilm').style.setProperty('--wash',wash);
     if(window.failGL||mode!=='play'||!watch||!$('showFilm').isConnected||$('showFilm').hidden)throw Error('stage unavailable at '+sec);
     const text=$('lyricLine').hidden?'':$('lyricText').textContent;
     const expected=cues.find(([a,b])=>a<=f*40&&f*40<b)?.[2]||'';
     if(text!==expected)throw Error('caption mismatch at '+sec);
     return [text,$('showFilm').dataset.phase]
   };
   filmFrame(0,true);await document.fonts.load('820 48px ShowType','谭');await document.fonts.ready;
   return {seconds:lengthSec(),name:track().name,frames:Math.ceil(lengthSec()*fps),fps,canvas:[$('stage').width,$('stage').height],cues:cues.length,cuts:watchCuts.length}
 },fps);
 console.log(info);assert.deepEqual(await p.locator('#endRoster b').allTextContents(),['主唱','贝斯手','鼓手','键盘手','吉他手']);assert.deepEqual(info.canvas,[1920,1080]);assert.equal(info.cues,70);
 const c=await p.context().newCDPSession(p);
 const framesDir=path.join(dir,digest);if(!proof)fs.mkdirSync(framesDir,{recursive:true});
 const capture=async(f,warm,name)=>{
    const state=await p.evaluate(([f,warm])=>window.filmFrame(f,warm),[f,warm]);
    if(errors.length)throw Error(errors.join('\n'));
    const {data}=await c.send('Page.captureScreenshot',{format:'jpeg',quality:97,fromSurface:true,optimizeForSpeed:true});
    const buf=Buffer.from(data,'base64');assert.ok(buf.length>48000);
    const dest=path.join(proof?dir:framesDir,name+'.jpg');fs.writeFileSync(dest+'.writing',buf);fs.renameSync(dest+'.writing',dest);return state
 };
 if(true){let t=Date.now(); console.log(await p.evaluate(()=>{const gl=$('stage').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}));for(let n=0;n<15;n++){let t1=Date.now();await p.evaluate(n=>filmFrame(120+n),n);let t2=Date.now();await c.send('Page.captureScreenshot',{format:'jpeg',quality:97,fromSurface:true,optimizeForSpeed:true});console.log(n,t2-t1,Date.now()-t2)}return; 
   for(const f of [64,325,1314,3841])console.log(f,await capture(f,true,'test-'+f));
   return
 }
 const meta=path.join(dir,'film.json'),prev=fs.existsSync(meta)?JSON.parse(fs.readFileSync(meta)):{};
 fs.writeFileSync(meta,JSON.stringify({...info,digest},null,2));
 const first=Date.now(),changes=[];let last='';
 for(let f=0;f<info.frames;f++){
   const key=String(f).padStart(5,'0'),file=path.join(framesDir,key+'.jpg');
   const skip=prev.digest===digest&&fs.existsSync(file)&&fs.statSync(file).size>48000;
   const [text,phase]=skip?await p.evaluate(f=>window.filmFrame(f),f):await capture(f,false,key);
   if(last!==text){changes.push([f,text]);last=text}
   if(f%125===0||f===info.frames-1){
     const progress=[f+1,info.frames,Math.round((Date.now()-first)/1000),phase];
     fs.writeFileSync(path.join(dir,'progress.json'),JSON.stringify(progress));
     console.log(progress.join(' '))
   }
 }
 assert.equal(changes.filter(e=>e[1]).length,70);assert.deepEqual(errors,[]);
 const manifest=JSON.stringify({...info,changes,digest},null,2);
 fs.writeFileSync(path.join(dir,'captured.json'),manifest);
 fs.writeFileSync(path.join(framesDir,'captured.tmp'),manifest);
 fs.renameSync(path.join(framesDir,'captured.tmp'),path.join(framesDir,'captured.json'));
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
