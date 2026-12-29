const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const root=path.resolve(__dirname,'../..'),errors=[],tmp=path.join(os.tmpdir(),'br-show');
fs.mkdirSync(tmp,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
 try{
 const p=await browser.newPage({viewport:{width:1600,height:900},hasTouch:true});
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=31;Math.random=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)});
 await p.goto(pathToFileURL(path.join(root,'BEATROOM · 热单间.html')).href);
 await p.addStyleTag({content:'*{transition:none!important;animation:none!important}'});
 await p.evaluate(async()=>{
   await sound.unlock();chooseStyle('watch');setMenu(false);
   window.tickTime=1000;window.moveToCue=(t,reps=1,quiet=true)=>{
    window.fake=t;for(let n=0;n<reps;n++){tickTime+=100;render(tickTime)}
    document.body.classList.toggle('watchQuiet',quiet)
   };
   window.showTrack=i=>{
    if(mode==='result')dismiss();
    sound.stop();hideGame();chooseStyle('watch');index=scroll=destination=i;window.fake=0;
    sound.position=()=>window.fake;begin()
   };
   showTrack(0);moveToCue(3,10);await document.fonts.ready
 });
 const snap=async name=>{await p.waitForTimeout(170);await p.screenshot({path:path.join(tmp,name+'.jpg'),quality:94})};
 const shot=async (i,t,n,quiet=true,lane=-2)=>{
   await p.evaluate(([i,t,q,k])=>{if(i!==index||mode==='result')showTrack(i);selectView(k);moveToCue(t,18,q)},[i,t,quiet,lane]);await snap(n)
 };
 const tests=[];
 for(let i=0;i<3;i++){
   await shot(i,2.73,'open'+i);
   await shot(i,[46.92,61,17][i],'line'+i,true,[2,0,-1][i]);
   await shot(i,[52.8,84,22][i],'controls'+i,false,[2,3,4][i]);
   const len=await p.evaluate(()=>lengthSec());await shot(i,len-1.8,'close'+i);
   await p.evaluate(()=>moveToCue(lengthSec()+.02,1));await snap('end'+i);
   assert.equal(await p.evaluate(()=>mode),'result');
   await p.evaluate(()=>{$('home').click();setMenu(false)});
   await p.evaluate(i=>showTrack(i),i)
 }
 for(const [w,h]of [[1600,900],[1440,900],[1366,768],[1280,720],[1024,620],[812,375],[667,320],[768,1024],[390,844],[320,568]]){
   await p.setViewportSize({width:w,height:h});
   if(w!==1600){await shot(2,17.45,'size'+w,false,2);await shot(2,2.5,'open'+w,false);await shot(2,151,'close'+w,false)}
   const result=await p.evaluate(()=>{
     const bad=[],near=[],visible=e=>e.getBoundingClientRect().width>0;
     const clash=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
     let checked=0;
     for(let i=0;i<3;i++){
       showTrack(i);selectView(2);caption(2);document.body.classList.remove('watchQuiet');
       for(const [a,b,text] of SHOW_CUES[i]){
        for(const m of [a,b-1,Math.floor((a+b)/2)]){
          showFilm.render(m/1000);
          if($('lyricText').textContent!==text||$('lyricLine').hidden)bad.push([i,m,'wrong lyric']);
        }
        const bounds=$('lyricLine').getBoundingClientRect();
        if(bounds.right>innerWidth-6||bounds.left<6||bounds.bottom>innerHeight-6||bounds.top<5)bad.push([i,a,'outside']);
        for(const sel of ['#viewbar','.monitorRow','#featured','#timecode','#songHud','#metrics','#pause']){
          const el=document.querySelector(sel);
          if(visible(el)&&clash(bounds,el.getBoundingClientRect()))bad.push([i,a,sel]);
        }
        checked++;
       }
       const [v,r]=[$('viewbar'),document.querySelector('.monitorRow')].map(el=>el.getBoundingClientRect());
       if(clash(v,r)||r.left<0||r.right>innerWidth)near.push([i,'controls']);
       for(const t of [2,lengthSec()-1.5]){
        showFilm.render(t);
        for(const sel of ['#showCard .trackArt','#showCard svg','#showCard .artistLine','#endRoster']){
         const el=document.querySelector(sel),b=el.getBoundingClientRect();
         if(!visible(el))continue;
         if(b.left<0||b.bottom>innerHeight||b.top<0||b.right>innerWidth||clash(b,v)||clash(b,r))near.push([i,t,sel,Math.round(b.left),Math.round(b.bottom)]);
        }
       }
     }
     return {checked,bad,near}
   });
   console.log(w,result.checked,result.bad.length,result.bad.slice(0,4),result.near);tests.push({w,h,...result})
 }
 await p.setViewportSize({width:1280,height:720});await shot(0,48.3,'beforeSeek',false,2);
 await p.keyboard.press('l');assert.ok(await p.evaluate(()=>$('lyricLine').hidden));
 await p.evaluate(()=>{$('lyricSwitch').click();moveToCue(50.9,2,false)});
 assert.equal(await p.evaluate(()=>$('lyricLine').hidden),false);
 await p.keyboard.press('Space');assert.equal(await p.evaluate(()=>mode),'paused');
 await p.evaluate(()=>{$('home').click();chooseStyle('classic');setMenu(false);begin();moveToCue(46.5,2,false)});
 assert.ok(await p.evaluate(()=>$('showFilm').hidden&&!document.body.classList.contains('hasTitle')&&!document.body.classList.contains('hasWords')));
 fs.writeFileSync(path.join(__dirname,'caption-layout.json'),JSON.stringify({tests,errors},null,2));
 assert.deepEqual(errors,[]);assert.ok(tests.every(r=>!r.near.length&&!r.bad.length));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
