const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),os=require('os'),assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const home=path.resolve(__dirname,'../..'),dir=path.join(os.tmpdir(),'br-rooms');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-frame-rate-limit','--disable-gpu-vsync','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
 try{
 let page=await browser.newPage({viewport:{width:1600,height:900},hasTouch:true});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=123;Math.random=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)});
 await page.goto(pathToFileURL(path.join(home,'BEATROOM · 热单间.html')).href);
 await page.waitForTimeout(700);
 await page.evaluate(()=>{window.clock=6840;window.frames=n=>{for(let j=0;j<n;j++){clock+=85;render(clock)}};frames(14)});
 const snap=async(name,save=true)=>{await page.waitForTimeout(190);await page.screenshot({path:path.join(save?dir:os.tmpdir(),name+'.jpg'),quality:95})};

 for(const [w,h,n] of [[1600,900,'wide'],[390,844,'phone'],[1280,840,'laptop']]){
   await page.setViewportSize({width:w,height:h});
   for(const song of [0,1,2]){
     await page.evaluate(song=>{index=scroll=destination=song;showSong();frames(9)},song);
     await snap('menu-'+n+'-'+song);
   }
 }
 console.log('Menu pass',errors);assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
