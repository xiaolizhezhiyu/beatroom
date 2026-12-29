// Reproduce a host panel taking focus without hiding the game.
const {chromium}=require('playwright-core');
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const game=path.resolve(__dirname,'../../BEATROOM · 热单间.html');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
 try {
  const page=await browser.newPage({viewport:{width:800,height:480}});
  const errors=[],results=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
  await page.goto(pathToFileURL(game).href);
  const sample=()=>page.evaluate(()=>({mode,t:sound.position(),visible:!document.hidden,dialog:!ui.overlay.hidden,held:inputSources.size,drag:dragTime,spot:sound.spotState().active,part:sound.partState().active}));
  const play=()=>page.waitForFunction(()=>mode==='play',null,{timeout:14000});
  const blur=()=>page.evaluate(()=>window.dispatchEvent(new FocusEvent('blur')));
  const visibility=hidden=>page.evaluate(hidden=>{
    if(hidden)Object.defineProperty(document,'hidden',{value:true,configurable:true});
    else delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'))
  },hidden);
  for(const style of ['watch','relay','solo','classic']){
   await page.click('[data-style="'+style+'"]');await page.click('#start');await play();
   if(style==='watch'){
    await page.keyboard.press('j');await page.keyboard.press('s');
    await page.waitForFunction(()=>sound.spotState().active);
   }
   await page.evaluate(()=>sound.start(index,46.3));await page.waitForTimeout(720);
   if(style==='watch'){
    await page.waitForFunction(()=>sound.spotState().active);
    await page.evaluate(()=>{const slider=$('timecode');slider.value=42;slider.dispatchEvent(new Event('input'))});
   }else await page.keyboard.down('d');
   const before=await sample();
   assert.equal(before.visible,true);
   if(style==='watch')assert.equal(before.drag,42);else assert.equal(before.held,1);
   await blur();await blur();await page.waitForTimeout(600);
   const after=await sample();
   assert.equal(after.mode,'play');assert.equal(after.dialog,false);assert.equal(after.held,0);assert.equal(after.drag,null);
   assert.ok(after.t-before.t>.35);
   if(style==='watch')assert.ok(after.spot);else await page.keyboard.up('d');
   if(style==='solo')assert.ok(after.part);
   await visibility(true);await page.waitForTimeout(350);await visibility(false);
   const back=await sample();
   if(style==='watch'){
    assert.equal(back.mode,'play');assert.ok(back.t-after.t>.15);assert.ok(back.spot);
    await page.keyboard.press('Space');
   }else{
    assert.equal(back.mode,'paused');
    assert.match(await page.innerText('#panel h2'),/后台/);
   }
   const paused=await sample();assert.equal(paused.mode,'paused');
   await blur();await page.waitForTimeout(220);assert.equal((await sample()).t,paused.t);
   await page.click('#resume');await blur();await play();await page.waitForTimeout(340);
   const resumed=await sample();assert.ok(resumed.t>paused.t);assert.ok(resumed.t-paused.t<2);
   if(style==='watch')assert.ok(resumed.spot);
   if(style==='solo')assert.ok(resumed.part);
   if(style==='relay')await page.click('#pause');else await page.keyboard.press('Escape');
   assert.equal((await sample()).mode,'paused');
   await page.click('#home');assert.equal((await sample()).mode,'menu');
   const row={style,before,after,back,paused,resumed};results.push(row);
   console.log(style,before.t.toFixed(2),after.t.toFixed(2),after.mode,back.mode,resumed.mode)
  }
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(__dirname,'pause-focus-report.json'),JSON.stringify({sha256:crypto.createHash('sha256').update(fs.readFileSync(game)).digest('hex'),browser:browser.version(),results,errors},null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
