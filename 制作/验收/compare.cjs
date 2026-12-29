const {chromium}=require('playwright-core'),path=require('path'),{pathToFileURL}=require('url'),assert=require('assert');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--allow-file-access-from-files']});
 try{
 const page=await browser.newPage({viewport:{width:1360,height:790}});
 page.on('pageerror',console.log);
 await page.goto(pathToFileURL(path.resolve(__dirname,'../../谭 Sir · 动作对照.html')).href);
 await page.waitForFunction(()=>document.querySelectorAll('video').length===2&&Array.from(document.querySelectorAll('video')).every(v=>v.readyState>=2&&v.currentTime>52&&!v.seeking),null,{timeout:13000});
 const read=()=>page.evaluate(()=>Array.from(document.querySelectorAll('video')).map(v=>[v.currentTime,v.paused,v.videoWidth,v.duration]));
 console.log(await read());await page.keyboard.press('ArrowRight');await page.waitForTimeout(300);
 const stepped=await read();console.log(stepped);assert(stepped[0][0]>52.44&&stepped[0][0]<52.48);
 await page.locator('#list button').nth(5).click();await page.waitForTimeout(330);
 await page.click('#play');await page.waitForTimeout(1080);const q=await read();console.log(q);assert(q[0][0]>64.5&&Math.abs(q[0][0]-q[1][0])<.102);
 await page.keyboard.press('Space');await page.waitForTimeout(300);const done=await read();console.log(done);assert(done.every(v=>v[1]));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
