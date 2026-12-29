const {chromium}=require('playwright-core'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required']});
try{
let page=await browser.newPage({viewport:{width:1280,height:768},hasTouch:true});
page.on('pageerror',e=>console.log('ERROR',String(e),e.stack));page.on('console',m=>{if(m.type()==='error')console.log('C',m.text().slice(0,400))});
await page.goto(pathToFileURL(path.resolve('BEATROOM · 热单间.html')).href);
const wait=ms=>page.waitForTimeout(ms);
const snap=async n=>{await page.screenshot({path:path.join(process.env.TEMP,'br-'+n+'.jpg'),quality:88,timeout:20000})};

const assert=require('assert');
await wait(900);
await page.locator('#next').click();await wait(1300);await snap('rain');
await page.locator('#start').click();await page.waitForFunction(()=>mode==='play');
const seek=async(t)=>page.evaluate(t=>{window.audiblePos??=sound.position; sound.position=()=>t},t);
const [start,lane,dur]=await page.evaluate(()=>track().notes[0]);await seek(start);await wait(550);
await page.touchscreen.tap(Math.round(640+(lane-1.5)*120*768/735),703);await seek(start+dur+.01);console.log('touch',await page.evaluate(()=>getResult()));assert.equal(await page.evaluate(()=>getResult().perfect),1);
const [t,b]=await page.evaluate(()=>[parts[0].start,period()]);await seek(t+.4);await wait(780);await snap('disk');
await seek(t+b*4);await page.keyboard.press('ArrowRight');await seek(t+b*6);
await page.mouse.move(640,433);await page.mouse.down();await page.mouse.move(575,433);await page.mouse.up();
await seek(t+b*7);
const client=await page.context().newCDPSession(page);
for(const [type,x] of [['touchStart',440],['touchMove',499],['touchEnd',0]])await client.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:422}]:[]});
await wait(220);console.log('scratch',await page.evaluate(()=>scratch.stats()));assert.equal(await page.evaluate(()=>scratch.stats().perfect),3);
await page.evaluate(()=>{sound.position=window.audiblePos;sound.start(index,51.25)});
await wait(200);await page.keyboard.press('Space');await wait(600);const a=await page.evaluate(()=>[frozen,sound.position(),mode]);await wait(400);assert.deepEqual(a,await page.evaluate(()=>[frozen,sound.position(),mode]));console.log('paused',a);
await page.keyboard.press('Space');await page.waitForFunction(()=>mode==='play');await wait(400);console.log('restored',await page.evaluate(()=>sound.position()));await snap('rain-play');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
