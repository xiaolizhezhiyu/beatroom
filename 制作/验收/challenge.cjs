const fs=require('fs'),path=require('path'),os=require('os'),assert=require('node:assert/strict'),{chromium}=require('playwright-core'),{pathToFileURL}=require('url');
const home=path.resolve(__dirname,'../..'),errors=[];
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
try{
const page=await browser.newPage({viewport:{width:1440,height:810},hasTouch:true});page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
await page.goto(pathToFileURL(path.join(home,'BEATROOM · 热单间.html')).href);
const wait=ms=>page.waitForTimeout(ms),snap=async n=>{await wait(400);await page.screenshot({path:path.join(os.tmpdir(),'br-chal-'+n+'.jpg'),quality:94})};
await page.waitForFunction(()=>typeof stage!=='undefined'&&!!stage,undefined,{timeout:8000});await snap('menu');
await page.click('[data-style="solo"]');await page.click('#partSelect button:last-child');await snap('solo');
for(const [width,height] of [[1056,730],[820,580],[390,844],[320,560]]){
 await page.setViewportSize({width,height});await snap(width);
}
await page.setViewportSize({width:1440,height:810});
await page.click('#start');await page.waitForFunction(()=>mode==='play');
await wait(2700);await snap('live');
assert.equal(await page.evaluate(()=>sound.partState().lane),4);
await page.evaluate(()=>{sound.start(index,49.27);partPeek=true});await wait(1100);await snap('detail');
await page.keyboard.press('Space');assert.equal(await page.evaluate(()=>mode),'paused');await page.keyboard.press('Space');await page.waitForFunction(()=>mode==='play');assert.equal(await page.evaluate(()=>sound.partState().active),true);
await page.keyboard.press('Space');await page.click('#home');assert.equal(await page.evaluate(()=>sound.partState().ready),false);
await page.click('#next');await page.click('#partSelect button:nth-child(2)');await wait(650);await page.click('#start');await page.waitForFunction(()=>mode==='play');
console.log('drum intro',await page.evaluate(()=>[partStart,sound.position(),playerPart,sound.partState()]));
assert.ok(await page.evaluate(()=>partStart>46&&partStart<48));
await page.evaluate(()=>sound.start(index,partGaps[0][0]+.4));await page.waitForFunction(()=>!$('jumpPhrase').hidden);
await page.click('#jumpPhrase');assert.ok(await page.evaluate(()=>sound.position()>=partGaps[0][1]-.05&&sound.position()<partGaps[0][2]));
await page.evaluate(()=>sound.start(index,partEnd-.1));await page.waitForFunction(()=>mode==='result');await snap('result');
await page.click('#home');await page.keyboard.press('j');await wait(1400);await snap('focus');
await page.click('#focusPart');await page.waitForFunction(()=>mode==='play');assert.equal(await page.evaluate(()=>sound.partState().lane),2);
await page.keyboard.press('Space');await page.click('#home');
const res=await page.evaluate(()=>{
 const data=[];chooseStyle('solo');
 for(index=0;index<3;index++)for(let lane=0;lane<5;lane++)for(level=0;level<3;level++){
  choosePart(lane);const notes=prepareNotes();play.reset(notes,lane,level,track().bpm,track().phase);
  const ev=[];for(const [at,key,duration] of notes){ev.push([at,1,key],[at+(duration||.042),0,key])}
  ev.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);let bad=0;
  for(const [t,kind,key] of ev){if(kind){if(!play.down(key,t))bad++}else play.up(key,t)}
  play.draw(partEnd-.02,false);const r=getResult();
  data.push([index,lane,level,notes.length,r.perfect,r.score,r.miss,bad,partStart,partEnd]);
 }index=0;level=1;choosePart(2);return data
});
assert.ok(res.every(r=>r[3]===r[4]&&r[5]===1000000&&!r[6]&&!r[7]));assert.deepEqual(errors,[]);
console.log('All charts',res.length,'keys',res.reduce((s,r)=>s+r[3],0));fs.writeFileSync(path.join(__dirname,'challenge-report.json'),JSON.stringify({res,errors},null,2))
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
