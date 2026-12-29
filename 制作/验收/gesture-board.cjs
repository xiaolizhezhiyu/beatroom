const {chromium}=require('playwright-core'),path=require('path'),{pathToFileURL}=require('url'),fs=require('fs'),os=require('os');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const page=await browser.newPage({viewport:{width:960,height:540}});await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
 await page.goto(pathToFileURL(path.resolve('BEATROOM · 热单间.html')).href);
 await page.waitForTimeout(500);
 for (const [song,from,step] of [[0,48.4,.3],[1,52.27,.4],[0,11.0,.35]]) {
 const data=await page.evaluate(([song,from,step])=>{
  mode='play';index=scroll=destination=song;view=2;watch=true;planShow();let c=document.createElement('canvas');c.width=1560;c.height=1248;
  let ctx=c.getContext('2d');ctx.fillStyle='#100f16';ctx.fillRect(0,0,c.width,c.height);ctx.font='15px Arial';ctx.fillStyle='white';
  for(let j=-13;j<24;j++){
    const t=from+Math.max(0,j)*step;
    stage.draw(80+song*110+from+j*.115,index,index,1,0,[0,0,0,0],true,0,watchCamera(t),TRACKS[song].start+t,true,true);
    if(j<0)continue;
    let x=j%4*390,y=Math.floor(j/4)*208;ctx.drawImage($('stage'),85,0,790,505,x,y,388,206);ctx.fillText(t.toFixed(2),x+6,y+19)
  }return c.toDataURL('image/jpeg',.91).split(',')[1]
 },[song,from,step]);fs.writeFileSync(path.join(os.tmpdir(),'br-gestures-'+from+'.jpg'),Buffer.from(data,'base64'))
 }
 }finally{await browser.close()}
})()
