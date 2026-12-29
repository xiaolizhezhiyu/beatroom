// Save consecutive 60 Hz render samples from the final poses, with a camera attached to each instrument.
const fs=require('fs'),path=require('path'),os=require('os'),{pathToFileURL}=require('url');
const {chromium}=require('playwright-core'),root=path.resolve(__dirname,'../..'),tmp=path.join(os.tmpdir(),'br-joints');
fs.mkdirSync(tmp,{recursive:true});
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'').replaceAll('\r','');
const original=process.argv.includes('--original'),src=path.join(root,'制作');
const dir=path.join(tmp,original?'in':'out');fs.mkdirSync(dir,{recursive:true});
const input=original&&fs.existsSync(path.join(tmp,'input.html'))?path.join(tmp,'input.html'):path.join(root,'BEATROOM · 热单间.html');
const game=read(input),rig=f=>read(path.join(original?tmp:src,f+'.part'));
const pageText=game.slice(0,game.indexOf('  // BEGIN STRINGS AND KEYS'))+rig('stringsKeys')+'\n'+game.slice(game.indexOf('  // END STRINGS AND KEYS')+'  // END STRINGS AND KEYS'.length,game.indexOf('  // Guitar: the sounding lengths'))+rig('guitarLive')+'\n'+game.slice(game.indexOf('  // End guitar performance.')+'  // End guitar performance.'.length);
if(!pageText.includes('      renderer.render(world,camera);'))throw Error('Missing render anchor');
const file=path.join(dir,'motion.html');
function customCam(){
  if(window.rigCam){
    const {root,from,to}=window.rigCam;
    const target=portraits[index].frame.getObjectByName(root);
    if(!target)throw Error('No rig named '+root);
    target.updateWorldMatrix(true,false);
    camera.position.copy(new T.Vector3(...from).applyMatrix4(target.matrixWorld));
    camera.up.set(0,1,0).transformDirection(target.matrixWorld);
    camera.lookAt(new T.Vector3(...to).applyMatrix4(target.matrixWorld));
  }
  renderer.render(world,camera);
}
fs.writeFileSync(file,pageText.replace('      renderer.render(world,camera);','('+customCam.toString()+')()'));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--allow-file-access-from-files','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,600))});page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});await page.goto(pathToFileURL(file).href);await page.waitForTimeout(280);
  const fps=60,clips=[
   [0,39.24,240,4,'guitar-fret',[.04,.322,1.321],[.145,-.02,.112]],
   [0,1.503,255,0,'bass-fret',[.441,.24,1.534],[.294,.012,.123]],
   [1,229.94,240,3,'piano-left',[.377,1.085,.622],[.196,.106,-.191]],
   [2,290.16,255,4,'guitar-fret',[.275,.234,1.34],[.134,-.02,.114]]
  ];
  const here=path.join(dir,'check');fs.mkdirSync(here,{recursive:true});
  let id=0;const started=Date.now();
  for(const [song,at,count,lane,root,from,to] of clips){
    for(let j=0;j<count;j++){
     const jpeg=await page.evaluate(({song,at,lane,root,from,to,j,fps})=>{
       index=scroll=destination=song;mode='play';watch=true;view=lane;
       if(!j)planShow();
       const f=j/fps,t=at+f;
       if(lane===3){from[0]-=.106*f;to[0]-=.097*f}
       if(lane===0)to[0]-=.028*f;
       if(lane===4)from[0]+=.038*f;
       window.rigCam={root,from,to};
       stage.draw(t+25,index,index,1,.5,[0,0,0,0],true,0,watchCamera(t-TRACKS[index].start),t,true,true);
       if(!window.motionCanvas){
         const a=window.motionCanvas=document.createElement('canvas');
         a.width=innerWidth;a.height=innerHeight
       }
       const c=window.motionCanvas,pen=c.getContext('2d',{alpha:false});
       pen.fillStyle='#151121';pen.fillRect(0,0,c.width,c.height);pen.drawImage($('stage'),0,0);
       return c.toDataURL('image/jpeg',.953).split(',')[1]
     },{song,at,lane,root,from,to,j,fps});
     fs.writeFileSync(path.join(here,String(id++).padStart(4,'0')+'.jpg'),Buffer.from(jpeg,'base64'))
    }
    console.log('captured',id,(Date.now()-started)/1e3)
  }
  fs.writeFileSync(path.join(here,'cuts.json'),JSON.stringify({fps,clips}));
  if(errors.length)throw Error(errors.join('\n'))
 }finally{await browser.close();fs.unlinkSync(file)}
})().catch(e=>{console.error(e);process.exitCode=1});

