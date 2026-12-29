// Probe the built game in Chrome without modifying it. --frames writes screenshots in the system temp directory.
const os=require('node:os'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
module.exports=async({root,read,part,inject,score,metrics,results,report})=>{
 const modulePath=require.resolve('playwright-core',{paths:[__dirname,root,path.join(os.tmpdir(),'heat-game-test')]});
 const {chromium}=require(modulePath);
 const html=read('BEATROOM · 热单间.html'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'beatroom-keys-'));
 const target=path.join(dir,'instruments.html');
 const start=html.indexOf('  // BEGIN STRINGS AND KEYS'),end=html.indexOf('  // END STRINGS AND KEYS',start)+'  // END STRINGS AND KEYS'.length;
 if(start<0||end<start)throw Error('First build the offline page using 制作/build.py.');
 const scriptStart=html.indexOf('const BAND_SCORE='),scriptEnd=html.indexOf('</script>',scriptStart);
 if(scriptStart<0||scriptEnd>start)throw Error('Missing BAND_SCORE in built page.');
 const draw=String.raw`      if(window.customKeysCamera){
        const [name,from,to]=window.customKeysCamera;
        const target=name==='cat'?testRooms[index].cat.a:testRooms[index][name];
        target.updateWorldMatrix(true,false);
        camera.position.copy(new T.Vector3(...from).applyMatrix4(target.matrixWorld));
        camera.up.set(0,1,0).transformDirection(target.matrixWorld);
        camera.lookAt(new T.Vector3(...to).applyMatrix4(target.matrixWorld));
      }
      renderer.render(world,camera);`;
 const tmp=html.slice(0,scriptStart)+score+'\n'+html.slice(scriptEnd,start)+inject+html.slice(end).replace('      renderer.render(world,camera);',draw);
 fs.writeFileSync(target,tmp.replace('function makeStage(canvas){','window.testRooms=[];\nfunction makeStage(canvas){'));
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required']});
 try{
   const page=await browser.newPage({viewport:{width:1280,height:768}});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,260))});
   await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
   await page.goto(pathToFileURL(target).href);
   await page.waitForTimeout(120);
   const rooms=await page.evaluate(()=>window.testRooms?.map(s=>[s.bassEvents.length,s.assignments.map(a=>a.grips.length),s.keys.length]));
   if(rooms?.length!==3||errors.length)throw Error(JSON.stringify({rooms,errors}));
   const realStats=JSON.parse(await page.evaluate(metrics));
   const parity=JSON.stringify(realStats)===JSON.stringify(results);
   report.chrome={parity,rooms,errors,shippedPartMatches:html.includes(part.trim()),shippedScoreMatches:html.includes(score.trim())};
   if(!parity)throw Error('WebGL and geometry regression differ.');
   const modes={
     keys:['piano',[.22,1.69,.86],[.06,.136,-.171]],
     side:['piano',[1.07,.791,.406],[.106,.159,-.193]],
     bass:['instrument',[.247,.507,2.05],[.107,.131,.116]],
     fret:['instrument',[.784,.213,.873],[.602,-.017,.113]],
     pluck:['instrument',[-.543,.115,.763],[-.35,.076,.124]]
   };
   const frames=await page.evaluate(()=>testRooms.map(({bassEvents,assignments},i)=>{
     const notes=assignments.flatMap(s=>s.grips.flatMap(g=>g.notes));
     const hits=new Map();for(const n of notes)hits.set(n.t,(hits.get(n.t)||0)+(n.key.accidental?1.12:1));
     const keys=[...hits.entries()].sort((a,b)=>b[1]-a[1])[0][0];
     const bass=bassEvents.filter(n=>Math.abs(n.cx-.56)<.104).sort((a,b)=>b.v-a.v)[0]?.t??bassEvents[0].t;
     return {i,keys,bass}
   }));
   for(const {i,keys,bass} of frames){
     for(const [label,cam] of Object.entries(modes)){
       const tm=['keys','side'].includes(label)?keys:bass;
       const jpeg=await page.evaluate(([song,tm,cam])=>{
         mode='play';index=scroll=destination=song;watch=true;planShow();view=1;
         window.customKeysCamera=cam;
         const from=TRACKS[index];
         stage.draw(100+tm,index,index,1,.4,[0,0,0,0],true,0,watchCamera(tm-from.start),tm,true,true);
         const canvas=document.createElement('canvas');canvas.width=innerWidth;canvas.height=innerHeight;
         const pen=canvas.getContext('2d',{alpha:false});pen.fillStyle='#19121c';pen.fillRect(0,0,canvas.width,canvas.height);
         pen.drawImage($('stage'),0,0,canvas.width,canvas.height);
         return canvas.toDataURL('image/jpeg',.952).split(',')[1]
       },[i,tm,cam]);
       fs.writeFileSync(path.join(dir,'song'+(i+1)+'-'+label+'.jpg'),Buffer.from(jpeg,'base64'))
     }
   }
   report.chrome.frames=frames;
   if(errors.length)throw Error(JSON.stringify(errors));
   console.log('WebGL matched. Captures:',dir)
 }finally{await browser.close();fs.unlinkSync(target)}
};
