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
 p.on('console',x=>{if(x.type()==='error')console.log(x.text())});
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
 // Cache the transparent title and credit plates from the actual show DOM. Draw the GPU
 // canvas directly so a sleeping desktop compositor never throttles the frame clock.
 await c.send('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
 const cover=await p.addStyleTag({content:'html,body{background:transparent!important} #stage,#backdrop,#fog{visibility:hidden!important} #showFilm:before{display:none!important}'});
 const plates=[];
 for(const t of [2,154]){
    await p.evaluate(t=>showFilm.render(t),t);
    const {data}=await c.send('Page.captureScreenshot',{format:'png',fromSurface:true,optimizeForSpeed:true});
    fs.writeFileSync(path.join(dir,'plate-'+t+'.png'),Buffer.from(data,'base64'));plates.push(data)
 }
 await cover.evaluate(n=>n.remove());
 await p.evaluate(async plates=>{
   const images=await Promise.all(plates.map(async data=>{let im=new Image;im.src='data:image/png;base64,'+data;await im.decode();return im}));
   showFilm.render(0);
   const canvas=document.createElement('canvas'),W=canvas.width=1920,H=canvas.height=1080,ctx=canvas.getContext('2d',{alpha:false});
   function grad(a,b,c,d,stops){const g=ctx.createLinearGradient(a,b,c,d);for(let [q,v] of stops)g.addColorStop(q,v);return g}
   const side=grad(0,0,W,0,[[0,'#07070ca1'],[.25,'#07070c00'],[.75,'#07070c00'],[1,'#07070ca1']]);
   const floor=grad(0,H,0,0,[[0,'#09090efa'],[.18,'#09090ed9'],[.37,'#09090e00'],[.84,'#09090e00'],[1,'#09090e8c']]);
   const u=Math.sin(Math.PI/20),v=Math.cos(Math.PI/20),r=(W*u+H*v)/2;
   const wash=grad(W/2-u*r,H/2+v*r,W/2+u*r,H/2-v*r,[[0,'#03030bee'],[.17,'#07071273'],[.35,'#07071200']]);
   window.composite=(f,warm)=>{
      const state=window.filmFrame(f,warm),[words,phase]=state;
      ctx.drawImage($('stage'),0,0);
      ctx.save();ctx.globalAlpha=.2;
      for(const gr of [floor,side]){ctx.fillStyle=gr;ctx.fillRect(0,0,W,H)}
      ctx.globalAlpha=+$('showFilm').style.getPropertyValue('--wash');ctx.fillStyle=wash;ctx.fillRect(0,0,W,H);
      if(phase!=='verse'){
         const a=+$('showCard').style.opacity;
         ctx.globalAlpha=a;ctx.drawImage(images[phase==='opening'?0:1],phase==='opening'?-26*(1-a):0,phase==='opening'?8*(1-a):0)
      }
      ctx.restore();
      if(words){
         const el=$('lyricText'),css=getComputedStyle(el),line=$('lyricLine'),rect=line.getBoundingClientRect();
         const pos=el.getBoundingClientRect(),fs=parseFloat(css.fontSize),pulse=+line.style.getPropertyValue('--voice');
         ctx.save();ctx.translate(rect.left+2,rect.top+rect.height/2);ctx.transform(1,0,-.1584,1,0,0);
         ctx.fillStyle='#ff805b';ctx.shadowColor='#0008';ctx.shadowBlur=5;ctx.shadowOffsetY=2;
         [.36+.35*pulse,.65+.35*pulse,.60-.33*pulse].forEach((q,k)=>ctx.fillRect(8.375*k,-17.82*q,5.375,35.64*q));ctx.restore();
         ctx.save();ctx.translate(pos.left+4,rect.top+rect.height/2);ctx.transform(1,0,-.12278,1,0,0);
         ctx.font='820 '+fs+'px ShowType,Microsoft YaHei UI,sans-serif';ctx.letterSpacing=css.letterSpacing;
         ctx.textBaseline='middle';ctx.fillStyle='#fffaf1';ctx.shadowColor='#000c';ctx.shadowBlur=5;ctx.shadowOffsetY=3;
         ctx.fillText(words,0,0,1663);ctx.restore()
      }
      return [state,canvas.toDataURL('image/jpeg',.97).split(',')[1]]
   }
 },plates);
 const capture=async(f,warm,name)=>{
    const [state,data]=await p.evaluate(([f,warm])=>window.composite(f,warm),[f,warm]);
    if(errors.length)throw Error(errors.join('\n'));
    const buf=Buffer.from(data,'base64');assert.ok(buf.length>48000);
    const dest=path.join(proof?dir:framesDir,name+'.jpg');fs.writeFileSync(dest+'.writing',buf);fs.renameSync(dest+'.writing',dest);return state
 };
 if(proof){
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
