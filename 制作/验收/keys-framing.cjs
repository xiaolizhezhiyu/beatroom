// Playwright camera comparison. The candidate marks are prior to integrate_rooms.py's shared offset.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const root=path.resolve(__dirname,'../..'),tmp=path.join(os.tmpdir(),'beatroom-keysrefine');
fs.mkdirSync(tmp,{recursive:true});
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/^\uFEFF/,'').replaceAll('\r','');
const html=read("BEATROOM · 热单间.html"),a=html.indexOf('  // BEGIN STRINGS AND KEYS'),b=html.indexOf('  // END STRINGS AND KEYS',a)+'  // END STRINGS AND KEYS'.length;
let part=read('制作/stringsKeys.part').trimEnd();
part=part.replace('    return playhead=>{\n      const clock=', '    window.krooms.push({piano,panda,keys,keyboardHands,assignments,fingersOnKeys});\n    return playhead=>{\n      const clock=')
 .replace('const jacket=isCat?blue:red,hem=isCat?paint(0x9c522e,.26):paint(0x252e42,.18);','const jacket=isCat?bandCotton.cat:bandCotton.panda,hem=paint(0xd5d3cc,.03);')
 .replace('isCat?paint(0xd5a774):paint(0x677089)','paint(0xbcbab5,.02)').replace('isCat?cream:INK,0,.001,0,cuff','paint(0xe8e6df),0,.001,0,cuff');
const output=path.join(tmp,'keys-framing.html');
const src=(html.slice(0,a)+part+html.slice(b)).replace('function makeStage(canvas){','window.krooms=[];function makeStage(canvas){')
 .replace(/(\[3,'detail'.+\]),\n/, '(window.kmark?window.kmark(orbit,drift,keyboardAvoid,index):$1),\n')
 .replace('      renderer.render(world,camera);','      window.kcamera=camera;if(window.ksurvey){camera.updateMatrixWorld();return} renderer.render(world,camera);');
if(!src.includes('window.kmark?'))throw Error('Camera array not found');
fs.writeFileSync(output,src);
const modes={
 legacy:null,
 final:(o,d,v)=>[3,'detail',[3.43+.36*o,1.93+.30*d,1.46],[3.555,1.06,.285],2.12],
 glide:(o,d,v,i)=>{const x=Math.max(-.04,Math.min(.17,krooms[i].panda.torso.position.x));return [3,'detail',[3.28+.36*o+x,1.91+.30*d,1.39+.30*x],[3.385+x,1.06,.215+.33*x],2.12]},
 fine:(o,d,v)=>[3,'detail',[3.30+.36*o,1.91+.33*d,1.39],[3.385,1.07,.215],2.12],
 side:(o,d,v)=>[3,'detail',[3.66+.35*o,1.89+.37*d,1.41],[3.39,1.07,.229],2.12],
 gentle:(o,d,v)=>[3,'detail',[3.15+.32*o,1.83+.32*d,1.39],[3.365,1.07,.235],2.10],
 axis:(o,d,v)=>[3,'detail',[3.26+.34*o,2.03+.4*d,1.37],[3.43,1.065,.23],2.02],
 angle:(o,d,v)=>[3,'detail',[3.88+.38*o,1.96+.41*d,1.47],[3.45,1.067,.224],2.03],
 left:(o,d,v)=>[3,'detail',[2.78+.42*o,1.98+.37*d,1.23],[3.41,1.073,.23],2.03],
 steep:(o,d,v)=>[3,'detail',[3.72+.32*o,2.19+.31*d,1.11],[3.44,1.064,.21],2.05],
 home:(o,d,v)=>[3,'portrait',[3.06+.45*o,1.92+.52*d,2.49],[3.37,1.476,.047],2.58]
};
const args=process.argv.slice(2),test=args.filter(x=>x in modes);
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--allow-file-access-from-files','--enable-unsafe-swiftshader']});
 try{
 const p=await browser.newPage({viewport:{width:1152,height:648}});p.on('pageerror',e=>console.error(e.stack));await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
 await p.goto(pathToFileURL(output).href);
 await p.evaluate(()=>{window.kclock=100;mode='play';watch=true;planShow();view=3;window.kdraw=(t,kind)=>{
   index=scroll=destination=TRACKS.findIndex(a=>t>=a.start&&t<a.end);
   stage.draw(kclock+=.132,index,index,1,.5,[0,0,0,0],true,0,{lane:3,mode:kind,strength:1,speed:250},t,true,true);
 }});
 for(const name of test.length?test:Object.keys(modes)){
  const code=modes[name]?.toString(),kind=name==='home'?'portrait':'detail';
  await p.evaluate(code=>{window.kmark=code?(0,eval)(code):null;window.ksurvey=false},code);
  if(!args.includes('--no-stills'))for(let t of args.includes('--sweep')?[16.85,54.11,112.08,227.88,285.305,310.615,379.6,411.733]:[16.85,285.305,310.615]){
   const data=await p.evaluate(([t,kind])=>{kdraw(t,kind);return $('stage').toDataURL('image/jpeg',.96).split(',')[1]},[t,kind]);
   fs.writeFileSync(path.join(tmp,'frame-'+name+'-'+t+'.jpg'),Buffer.from(data,'base64'))
  }
  if(args.includes('--survey'))for(let dims of [[1152,648],[540,960]]){
   console.log(name,dims,await p.evaluate(([kind,dims])=>{
     stage.resize(...dims);window.ksurvey=true;
     let minX=1,maxX=0,minY=1,maxY=0,count=0,unsafe=0,minT=0,maxT=0;const occupancy=[];
     for(const [i,song] of TRACKS.entries())for(let t=song.start;t<song.end;t+=.175){
       kdraw(t,kind); const r=krooms[i];r.piano.updateWorldMatrix(true,false);
       const pts=r.keyboardHands.flatMap(h=>h.paw.tips.map(q=>q.position.clone()).concat([h.paw.palm.position.clone()]));
       let lo=1,hi=0;
       for(const p of pts){
         p.applyMatrix4(r.piano.matrixWorld).project(kcamera);
         const x=(1+p.x)*.5,y=(1-p.y)*.5;
         if(x<minX){minX=x;minT=t} if(x>maxX){maxX=x;maxT=t}
         minY=Math.min(minY,y);maxY=Math.max(maxY,y);
         lo=Math.min(lo,x);hi=Math.max(hi,x)
       }
       count++;if(lo<.06||hi>.94)unsafe++;occupancy.push(hi-lo)
     }
     window.ksurvey=false;stage.resize(1152,648);
     return {minX,maxX,minY,maxY,minT,maxT,count,unsafe,medianSpan:occupancy.sort((a,b)=>a-b)[Math.floor(occupancy.length*.5)]};
   },[kind,dims]));
  }
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})


