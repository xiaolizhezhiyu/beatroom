// Nine consecutive samples for each close-up. --original uses the local comparison snapshot.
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
const file=path.join(dir,'test.html');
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
  const page=await browser.newPage({viewport:{width:1200,height:684}});
  const errors=[];page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,600))});page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});await page.goto(pathToFileURL(file).href);await page.waitForTimeout(280);
  const frames=[
  ['gtr',0,41.65,'guitar-fret',[.88,.28,.839],[.68,-.058,.126]],
  ['chord',0,123.39,'guitar-fret',[.697,.172,.693],[.397,-.045,.109]],
  ['bass',0,1.728,'bass-fret',[1.22,.147,.919],[.958,-.026,.12]],
  ['bass-pick',0,1.91,'bass-pluck',[-.633,.16,.786],[-.353,.077,.123]],
  ['piano',1,231.6,'piano-left',[.164,1.28,.62],[.11,.141,-.213]],
  ['piano-rapid',2,390.758,'piano-left',[.84,1.16,.28],[.54,.139,-.185]],
  ['g-pick',0,41.66,'guitar-pick',[-.575,.223,.717],[-.342,.069,.147]],
  ['acoustic',2,304.821,'guitar-pick',[-.653,.175,.772],[-.326,.072,.162]],
  ['acoustic-neck',2,304.82,'guitar-fret',[.894,.077,.713],[.774,-.024,.127]]
  ];
  for(const [id,song,at,root,from,to] of frames){
   const shots=await page.evaluate(({song,at,root,from,to})=>{
    index=scroll=destination=song;mode='play';watch=true;view=4;planShow();window.rigCam={root,from,to};
    const c=document.createElement('canvas'),sheet=document.createElement('canvas');
    c.width=1200;c.height=684;sheet.width=1500;sheet.height=855;
    const pen=c.getContext('2d',{alpha:false}),page=sheet.getContext('2d',{alpha:false});
    let close;
    for(let i=0;i<9;i++){
      const t=at+i/45;
      stage.draw(t+25,index,index,1,.5,[0,0,0,0],true,0,watchCamera(t-TRACKS[index].start),t,true,true);
      pen.fillStyle='#151121';pen.fillRect(0,0,c.width,c.height);pen.drawImage($('stage'),0,0);
      if(i===4)close=c.toDataURL('image/jpeg',.952).split(',')[1];
      page.drawImage(c,(i%3)*500,Math.floor(i/3)*285,500,285);
    }
    return [sheet.toDataURL('image/jpeg',.949).split(',')[1],close]
   },{song,at,root,from,to});
   fs.writeFileSync(path.join(dir,id+'.jpg'),Buffer.from(shots[0],'base64'));fs.writeFileSync(path.join(dir,id+'-detail.jpg'),Buffer.from(shots[1],'base64'))
  }
  if(errors.length)throw Error(errors.join('\n'));
  console.log('Captured',frames.length,'× 9 frames. Images in',dir);
 }finally{await browser.close();fs.unlinkSync(file)}
})().catch(e=>{console.error(e);process.exitCode=1})

