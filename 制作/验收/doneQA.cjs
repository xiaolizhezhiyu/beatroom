const {chromium}=require('playwright-core'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required']});
try{
let page=await browser.newPage({viewport:{width:1360,height:790}});
page.on('pageerror',e=>console.log('ERROR',String(e),e.stack));page.on('console',m=>{if(m.type()==='error')console.log('C',m.text().slice(0,400))});
await page.goto(pathToFileURL(path.resolve('BEATROOM · 热单间.html')).href);
const wait=ms=>page.waitForTimeout(ms);
const snap=async n=>{await page.screenshot({path:path.join(process.env.TEMP,'br-'+n+'.jpg'),quality:88,timeout:20000})};

const assert=require('assert');
await wait(1100);await snap('finishmenu');
await page.locator('[data-style=watch]').click();await page.locator('#start').click();
await page.waitForFunction(()=>mode==='play');await wait(1000);
console.log('cut coverage',await page.evaluate(()=>TRACKS.map((_,i)=>{const orig=index;index=i;planShow();const info=[...new Set(watchCuts.map(n=>n.lane))];index=orig;planShow();return info})));console.log('watch',await page.evaluate(()=>[watch,view,watchCuts.slice(0,8),sound.position(),$('playCanvas').hidden]));
await page.keyboard.press('f');await wait(1400);await snap('watchf');
await page.mouse.move(860,327);await page.mouse.down();await page.mouse.move(471,322,{steps:5});await page.mouse.up();await wait(950);
console.log('swipe to singer',await page.evaluate(()=>[view,sound.position(),Object.keys(sound)]));assert.equal(await page.evaluate(()=>view),2);
await page.keyboard.press('a');await wait(480);await page.keyboard.press('Space');await wait(280);
await page.keyboard.press('Space');await page.waitForFunction(()=>mode==='play');
await page.evaluate(()=>{sound.start(index,lengthSec()-.19)});await page.waitForFunction(()=>mode==='result');
await page.locator('#advance').click();await page.waitForFunction(()=>mode==='play');console.log('next',await page.evaluate(()=>[watch,index,view,watchCuts.length]));
await page.keyboard.press('k');await wait(4000);await snap('watchk');await page.keyboard.press('Escape');await page.locator('#home').click();
await page.setViewportSize({width:390,height:844});await wait(1200);await snap('finalphone');
await page.locator('[data-style=relay]').click();await page.locator('#start').click();await page.waitForFunction(()=>mode==='play');await wait(2400);console.log('back to relay',await page.evaluate(()=>[watch,index,relayOn(),mode,sound.position(),$('playCanvas').hidden]));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
