// Build a reel directly from the live 3D stage. Consecutive moments share the same take.
const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),os=require('os'),{pathToFileURL}=require('url');
const home=path.resolve(__dirname,'../..'),dir=path.join(os.tmpdir(),'br-rooms'),fps=30;
const summary=process.argv.includes('--contact'), single=process.argv.includes('--screens');
fs.mkdirSync(dir,{recursive:true});
const takes=[
 [0,43.70,384,[[0,-2],[98,2,'duet'],[164,2,'travel'],[224,2,'close'],[295,2,'portrait']]],
 [0,29.38,98,[[0,1,'detail'],[57,1,'portrait']]],
 [1,4.37,185,[[0,3,'portrait'],[72,3,'detail']]],
 [1,52.56,246,[[0,2,'portrait'],[138,0,'detail']]],
 [2,1.40,151,[[0,4,'detail'],[101,4,'portrait']]],
 [2,22.21,253,[[0,-2],[46,2,'travel'],[170,2,'close']]],
 [2,32.40,111,[[0,2,'duet']]]
];
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-frame-rate-limit','--disable-gpu-vsync','--enable-unsafe-swiftshader','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required']});
try{
 const errors=[];
 const page=await browser.newPage({viewport:{width:1536,height:864}});
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=19025;Math.random=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)});
 await page.goto(pathToFileURL(path.join(home,'BEATROOM · 热单间.html')).href);
 await page.waitForTimeout(950);
 const data=await page.evaluate(()=>{
    const c=document.createElement('canvas'),ctx=c.getContext('2d',{alpha:false});
    c.width=innerWidth;c.height=innerHeight;
    let lastSong=-1,time=20;
    window.frameLive=(song,t,lane,kind,warm,score=false)=>{
      if(song!==lastSong){index=scroll=destination=song;mode='play';chooseStyle('watch');watch=true;planShow();lastSong=song}
      const music=TRACKS[index],beat=(t-music.phase)*music.bpm/60;
      view=lane;
      const shot=lane===-2?watchCamera(t):{lane,mode:kind||'portrait',speed:4.93,strength:1};
      if(shot&&score)shot.score=true;
      time+=warm?.135:1/30;
      stage.draw(time,index,index,1,.5+.5*Math.cos(beat*Math.PI*2),[0,0,0,0,0],true,0,shot,music.start+t,true,true);
      if(warm)return;
      ctx.fillStyle=['#170c1d','#091324','#1d1010'][song];ctx.fillRect(0,0,c.width,c.height);
      ctx.drawImage($('stage'),0,0,c.width,c.height);
      const grad=ctx.createRadialGradient(c.width*.5,c.height*.43,c.height*.315,c.width*.5,c.height*.43,c.width*.63);
      grad.addColorStop(0,'rgba(6,5,13,0)');grad.addColorStop(1,'rgba(6,5,12,.31)');
      ctx.fillStyle=grad;ctx.fillRect(0,0,c.width,c.height);
      return c.toDataURL('image/jpeg',.966).split(',')[1]
    };
    return TRACKS.map(t=>t.start)
 });
 fs.writeFileSync(path.join(dir,'timing.json'),JSON.stringify({fps,starts:data,takes}));
 const render=async args=>Buffer.from(await page.evaluate(a=>{for(let i=0;i<a[4];i++)frameLive(a[0],a[1],a[2],a[3],true);return frameLive(...a.slice(0,4),false)},args),'base64');

 for(const [song,t,lane,kind,label] of [
 [0,32.21,-1,'','01'],[1,52.22,-1,'','02'],[2,4.31,-1,'','03'],[0,11.06,1,'detail','drum'],[1,8.065,3,'detail','keys'],[0,29.31,1,'portrait','rabbit'],[1,52.22,2,'travel','seat'],[0,52.88,2,'duet','duet'],[2,2.12,4,'portrait','guest'],[2,144.64,2,'travel','end'],[2,30.55,0,'portrait','bass'],[0,37.22,3,'portrait','panda'],[0,114.22,2,'close','lead']
 ]){
   if(process.argv.includes('--wide')&&lane>=0)break;
   fs.writeFileSync(path.join(dir,label+'.jpg'),await render([song,t,lane,kind,16]))
 }
 if(errors.length)throw Error(errors.join(' / '));
 console.log('ok',dir)
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
