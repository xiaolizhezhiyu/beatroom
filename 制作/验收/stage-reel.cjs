// Build a reel directly from the live 3D stage. Consecutive moments share the same take.
const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),os=require('os'),{pathToFileURL}=require('url');
const home=path.resolve(__dirname,'../..'),dir=path.join(os.tmpdir(),'br-rooms-reel'),fps=30;
const summary=process.argv.includes('--contact'), single=process.argv.includes('--screens');
fs.mkdirSync(dir,{recursive:true});
const takes=[
 [0,28.60,354,[[0,-1],[91,1,'portrait'],[146,1,'detail'],[285,1,'portrait']]],
 [0,46.42,183,[[0,2,'duet'],[117,2,'close']]],
 [1,4.29,339,[[0,-1],[89,3,'portrait'],[146,3,'detail'],[285,3,'portrait']]],
 [1,51.84,138,[[0,2,'travel'],[77,2,'portrait']]],
 [2,17.73,300,[[0,-1],[116,2,'travel'],[219,-1]]],
 [2,2.32,180,[[0,4,'portrait'],[95,4,'detail']]]
];
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-frame-rate-limit','--disable-gpu-vsync','--enable-unsafe-swiftshader','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required']});
try{
 const errors=[];
 const page=await browser.newPage({viewport:{width:1600,height:900}});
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
 if(single){
   const shots=[[1,72.53,-1,'','02 雨夜公寓'],[2,34.65,-1,'','03 黑胶唱片厅'],[0,31.11,1,'portrait','04 鼓手'],[1,59.18,0,'detail','05 贝斯'],[0,52.86,2,'close','06 主唱'],[1,8.065,3,'detail','07 键盘'],[2,3.29,4,'detail','09 木吉他'],[0,48.47,2,'duet','10 递麦'],[2,26.84,2,'travel','11 走台'],[1,55.95,2,'portrait','12 坐唱']];
   for(const [i,t,lane,k,name]of shots){fs.writeFileSync(path.join(dir,name+'.jpg'),await render([i,t,lane,k,19]))}
   return
 }
 let n=0,start=Date.now();
 for(const [song,t0,count,shots] of takes){
   for(let j=0;j<count;j++){
     const [at,lane,k]=shots.filter(u=>u[0]<=j).at(-1);
     if(summary&&j%40!==0&&j!==count-1)continue;
     const f=path.join(dir,(summary?'test-':'')+String(n).padStart(5,'0')+'.jpg');
     const buf=await render([song,t0+j/fps,lane,k,summary||!j?18:0]);fs.writeFileSync(f,buf);
     if(n%90===0)console.log('frames',n,'elapsed',Math.round((Date.now()-start)/1000),'s');n++;
   }
 }
 console.log('Finished',n,errors);
 if(errors.length)throw Error('WebGL errors')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
