const {chromium}=require('playwright-core'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required']});
try{
let page=await browser.newPage({viewport:{width:1360,height:790}});
page.on('pageerror',e=>console.log('ERROR',String(e),e.stack));page.on('console',m=>{if(m.type()==='error')console.log('C',m.text().slice(0,400))});
await page.goto(pathToFileURL(path.resolve('BEATROOM · 热单间.html')).href);
const wait=ms=>page.waitForTimeout(ms);
const snap=async n=>{await page.screenshot({path:path.join(process.env.TEMP,'br-'+n+'.jpg'),quality:88,timeout:20000})};

const results=await page.evaluate(()=>{
const res=[];
for(const testStyle of ['relay','classic']){
 chooseStyle(testStyle);
 for(index=0;index<3;index++) for(level=0;level<3;level++){
 const notes=prepareNotes();
 play.reset(notes);
 const ev=[];
 for(let [t,l,d,,s] of notes){
   if(l===-1)l=s%4;
   ev.push([t,1,l],[t+(d||.03),0,l])
 }
 if(relayOn()){
  const pattern=[[4,6,8,10,12,14,16,18],[4,6,7,8,10,12,13,14,16,17,18,20],[4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,20]][level];
  parts.forEach(({start},k)=>pattern.forEach((o,j)=>{const dir=((index+k+j)%2?1:-1)*(level===2&&(j===5||j===11)?-1:1);ev.push([start+period()*o,2,dir])}));
 }
 ev.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 let bad=0;
 for(const [t,act,l] of ev){
  if(act===1){if(!play.down(l,t))bad++}
  else if(act===0)play.up(l,t);
  else if(!scratch.down(l,t))bad++;
  getResult()
 }
 play.draw(lengthSec()-.25,false);if(relayOn())scratch.draw(lengthSec()-.25,false);
 const result=getResult();res.push([testStyle,index,level,result.perfect,result.miss,result.score,result.maxCombo,bad,phrases.map(p=>p.notes.length),editShots.length]);
 }
 index=0;level=1;
}
return res;});console.log(JSON.stringify(results));if(!results.every(r=>r[4]===0&&r[5]===1000000&&r[3]===r[6]&&r[7]===0))throw Error('chart failures');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
