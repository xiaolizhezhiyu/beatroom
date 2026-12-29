const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),os=require('os'),{pathToFileURL}=require('url');
const root=path.resolve(__dirname,'../..');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:810},hasTouch:true});
 const errors=[];page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))});
 await page.goto(pathToFileURL(path.join(root,'BEATROOM · 热单间.html')).href);
 const at=ms=>page.waitForTimeout(ms),shot=name=>page.screenshot({path:path.join(os.tmpdir(),'br-listen-'+name+'.jpg'),quality:93});
 await page.locator('button[data-style="watch"]').click();await page.locator('#start').click();await page.waitForFunction(()=>mode==='play');
 const state=()=>page.evaluate(()=>[index,mode,view,viewDetail,soloOn,sound.spotState(),!!sectionLoop,dragTime]);
 await page.keyboard.press('g');await page.keyboard.press('s');
 await page.waitForFunction(()=>sound.spotState().active,{},{timeout:10000});await at(900);console.log('select',await state());
 await page.locator('#insert').click();await at(1000);await shot('gtr');
 await page.locator('#timecode').evaluate(el=>{el.value=51.3;el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'))});
 await at(230);let s=await state();assert.ok(s[5].clock>=51.3&&s[5].clock<52.6);assert.ok(s[5].active);
 await page.keyboard.press('j');await at(1150);await shot('solo');
 await page.keyboard.press('r');const first=await page.evaluate(()=>sectionLoop.slice());await at(3300);s=await state();console.log('loop range',first,'state',s);
 assert.ok(s[5].clock>=first[0]&&s[5].clock<first[1]+.12);
 await page.keyboard.press('Space');await at(250);s=await state();assert.equal(s[1],'paused');assert.equal(s[5].active,false);
 await page.keyboard.press('Space');await page.waitForFunction(()=>mode==='play');await at(350);s=await state();console.log('resume',s);
 assert.ok(s[5].active);assert.ok(s[4]);assert.ok(s[6]);
 await page.keyboard.press('r');await page.keyboard.press('a');s=await state();assert.equal(s[2],-2);assert.equal(s[4],false);assert.equal(s[5].active,false);
 for(const [width,height] of [[1280,760],[1024,680],[810,425],[390,844],[320,560]]){
   await page.setViewportSize({width,height});await page.evaluate(()=>{selectView(3);if(!soloOn)soloSwitch()});await at(520);
   const boxes=await page.evaluate(()=>['#theatre .monitorRow','#viewbar','#featured','#pause','#timecode'].map(key=>{const r=document.querySelector(key).getBoundingClientRect();return [key,r.left,r.top,r.width,r.height]}));
   console.log(width,JSON.stringify(boxes));await shot(width);
 }
 await page.setViewportSize({width:1440,height:810});const results=await page.evaluate(async()=>{
   const rec=[];
   for(let j=0;j<3;j++){
     index=scroll=destination=j;planShow();sound.start(j,22);
     for(let lane=0;lane<5;lane++){
       const before=performance.now(),ok=await sound.solo(j,lane);rec.push([j,lane,ok,Math.round(performance.now()-before),sound.spotState().active]);
     }
   }
   sound.solo(index,-1);return rec
 });
 assert.ok(results.every(r=>r[2]&&r[4]));assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(__dirname,'watch-report.json'),JSON.stringify({stems:results,errors},null,2));console.log('15 spot mics',results);
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
