const {chromium}=require('playwright-core'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required']});
try{
let page=await browser.newPage({viewport:{width:1520,height:855}});
page.on('pageerror',e=>console.log('ERROR',String(e),e.stack));page.on('console',m=>{if(m.type()==='error')console.log('C',m.text().slice(0,400))});
await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
await page.goto(pathToFileURL(path.resolve('BEATROOM · 热单间.html')).href);
const wait=ms=>page.waitForTimeout(ms);
const snap=async n=>{await page.screenshot({path:path.join(process.env.TEMP,'br-'+n+'.jpg'),quality:88,timeout:20000})};


const fs=require('fs');
const dir=path.join(process.env.TEMP,'br-express');fs.mkdirSync(dir,{recursive:true});
console.log('stages',await page.evaluate(()=>TRACKS.map(t=>[t.name,t.start,t.end])));
const fps=24;let n=0,start=Date.now();
await page.evaluate(()=>{
  const c=document.createElement('canvas');c.width=innerWidth;c.height=innerHeight;
  const pen=c.getContext('2d',{alpha:false});
  window.snapFrame=(song,tm,cameraAt,clock,skip)=>{
    if(index!==song||mode!=='play'){index=scroll=destination=song;mode='play';watch=true;planShow()}
    view=cameraAt;
    const from=TRACKS[index],beats=(tm-from.phase)*from.bpm/60, pulse=Math.exp(-5*(beats-Math.floor(beats)));
    stage.draw(clock,index,index,1,pulse,[0,0,0,0],true,0,watchCamera(tm),from.start+tm,true,true);
    if(skip)return;
    pen.fillStyle=['#170c1d','#091324','#1d1010'][song];pen.fillRect(0,0,c.width,c.height);
    pen.drawImage($('stage'),0,0,c.width,c.height);
    const shadow=pen.createRadialGradient(c.width*.5,c.height*.42,c.height*.34,c.width*.5,c.height*.42,c.width*.65);
    shadow.addColorStop(0,'rgba(10,5,13,0)');shadow.addColorStop(1,'rgba(9,5,12,.47)');
    pen.fillStyle=shadow;pen.fillRect(0,0,c.width,c.height);return c.toDataURL('image/jpeg',.954).split(',')[1]
  }
});

for(const [song,tm,cam,name] of [[0,1.56,2,'lower'],[0,5.41,2,'open'],[0,14.54,2,'chest'],[0,23.82,2,'reach'],[0,47.68,2,'cue'],[0,51.87,2,'point'],[0,52.91,2,'up'],[0,54.15,2,'punch'],[1,55.83,2,'sit'],[2,23.28,2,'rise'],[2,3.2,2,'low']]){
 const data=await page.evaluate(([song,tm,cam,n])=>{for(let k=0;k<10;k++)snapFrame(song,tm,cam,n-.12*(10-k),true);return snapFrame(song,tm,cam,n,false)},[song,tm,cam,50+(n++)*2]);fs.writeFileSync(path.join(process.env.TEMP,'br-act-'+name+'.jpg'),Buffer.from(data,'base64')); console.log(name);
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
