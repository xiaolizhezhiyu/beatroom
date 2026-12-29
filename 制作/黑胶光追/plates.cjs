// Run with Playwright Core on NODE_PATH. This isolated page reads the game's
// typography, sunflower SVG, local speech envelope and exact reference captions.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..'),out=path.join(os.tmpdir(),'br-vinyl-rt','plates'),raw=path.join(out,'_raster');
fs.mkdirSync(raw,{recursive:true});
const data=file=>fs.readFileSync(path.join(root,file)),read=file=>data(file).toString('utf8').replace(/^\uFEFF/,'').replace(/\r/g,'');
const dims={width:1920,height:1080},duration=152650,frames=3817,fps=25,step=1000/fps;
const tracks=Function(read('资源/charts.js')+';return TRACKS')(),song=tracks[2];
if(Math.round((song.end-song.start)*1000)!==duration||song.name!=='数钱的女孩')throw Error('Unexpected track');
const readVocal=Function(read('资源/visemes.js')+'\n'+read('制作/vocal.js')+';return readVocal')();
const source=read('演出字幕/03 数钱的女孩.srt').trim().split(/\n\n+/),ms=s=>s.split(/[:,]/).reduce((n,x,k)=>n*[0,60,60,1000][k]+Number(x),0);
const cues=source.map((s,i)=>{const [n,t,w]=s.split('\n');if(Number(n)!==i+1||!w)throw Error('Expected one caption per line');return [...t.split(' --> ').map(ms),w]});
const check=read('制作/演唱/现场字幕3.tsv').trim().split('\n').filter(s=>!s.startsWith('#')).map(row=>{const [a,b,w]=row.split('\t');return [a,b].map(x=>Math.round(1000*(x-song.start))).concat(w.trim())});
if(JSON.stringify(check)!==JSON.stringify(cues)||cues.length!==36)throw Error('Reference cue mismatch');
const css=read('制作/演唱/show.css').replace('__SHOW_FONT__',data('资源/stage-type.woff2').toString('base64'));
const game=read('制作/game.html'),film=game.substring(game.indexOf('<div id="showFilm"'),game.indexOf('<section id="theatre"'));
const html='<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><style>'+
'*{box-sizing:border-box}html,body{margin:0;background:transparent;overflow:hidden}[hidden]{display:none!important}'+css+
'#showFilm:before,#showFilm:after{display:none}#lyricLine{bottom:200px;left:129px;transition:none !important;transform:none !important}'+
'#lyricText{text-shadow:0 2px 3px #0c0805e8,0 4px 15px #120d0dce,0 0 23px #251101a3;-webkit-text-stroke:1.45px #130b07ce;paint-order:stroke fill}'+
'#showFilm[data-phase=opening] #showCard{left:145px;bottom:207px}#showFilm[data-phase=closing] #showCard{left:212px;bottom:435px}'+
'#endRoster{right:351px;top:49.5%;width:423px;text-shadow:0 2px 8px #170f09a8}#endRoster em,.stageHeading span{font-family:Impact,"Arial Narrow",ShowType,sans-serif}'+
'body[data-grab=flower] .trackArt{color:transparent;text-shadow:none}body[data-grab=flower] .artistLine,body[data-grab=title] .bloom{visibility:hidden}'+
'body[data-grab=flower] .bloom{color:#fff8ea}body[data-grab=word] .bars,body[data-grab=bars] #lyricText{visibility:hidden}'+
'body[data-grab=roster] #showCard,body:not([data-grab=roster]) #endRoster{visibility:hidden}</style><body>'+
film+'<button hidden id="lyricSwitch"></button><script>const index=2,SHOW_CUES=[[],[],'+JSON.stringify(cues)+'],lengthSec=()=>152.65,track=()=>({start:288.85}),readVocal=()=>({jaw:0,drive:0});\n'+
read('制作/演唱/show.js')+'\nshowFilm.start(2);showFilm.render(2);</script></body></html>';
const atlas=path.join(raw,'source.html');fs.writeFileSync(atlas,html);
const smooth=x=>{x=Math.max(0,Math.min(x,1));return x*x*(3-2*x)};
const voice=ms=>{const v=readVocal(song.start+ms/1000);return Math.min(1,.8*v.drive+.35*v.jaw)};
const idx={width:dims.width,height:dims.height,fps,frameCount:frames,durationMs:duration,song:song.name,cues,assets:{},timeline:[]};
for(let f=0;f<frames;f++){
 const t=f*step,amp=(voice(t-80)+4*voice(t-40)+6*voice(t)+4*voice(t+40)+voice(t+80))/16;
 const q=cues.findIndex(([a,b])=>a<=t&&t<b);
 idx.timeline.push({cue:q,amp:Math.round(amp*48)});
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling','--force-color-profile=srgb']});
 try{
 const p=await browser.newPage({viewport:dims,deviceScaleFactor:1,reducedMotion:'no-preference'});
 p.on('pageerror',e=>console.error(e.stack));await p.goto(pathToFileURL(atlas).href);
 await p.evaluate(async()=>{await document.fonts.load('820 48px ShowType','数钱的女孩');await document.fonts.ready;if(!document.fonts.check('820 48px ShowType'))throw Error('Stage font missing')});
 const cdp=await p.context().newCDPSession(p);
 await cdp.send('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
 async function grab(name,mode,t,amount=0){
  const box=await p.evaluate(([mode,t,amount])=>{
   document.body.dataset.grab=mode;showFilm.render(t);
   const line=document.querySelector('#lyricLine'),card=document.querySelector('#showCard'),film=document.querySelector('#showFilm');
   card.style.opacity='1';card.style.transform='none';film.style.setProperty('--shade','1');
   line.style.setProperty('--voice',amount/48);
   const el=document.querySelector({title:'#showCard',flower:'.bloom',word:'#lyricText',bars:'.bars',roster:'#endRoster'}[mode]);
   const b=el.getBoundingClientRect(),g={word:50,roster:44,title:78,flower:22,bars:18}[mode];
   const x=Math.max(0,Math.floor(b.left-g)),y=Math.max(0,Math.floor(b.top-g));
   return {x,y,width:Math.min(1920,Math.ceil(b.right+g))-x,height:Math.min(1080,Math.ceil(b.bottom+g))-y}
  },[mode,t,amount]);
  const cached=path.join(raw,name+'.png');
  if(process.argv.includes('--resume')&&fs.existsSync(cached)&&mode!=='flower'){
    const buf=fs.readFileSync(cached);
    if(buf.readUInt32BE(16)===box.width*2&&buf.readUInt32BE(20)===box.height*2){
      idx.assets[name]=box;return
    }
  }
  let data;
  if(mode==='flower'){
   // The live SVG transform already contains the skew and the rotation
   // about the stem. Rasterise just the flower, with no full-frame readback.
   data=await p.evaluate(async box=>{
    const svg=document.querySelector('.bloom'),matrix=svg.getScreenCTM();
    if(!window.bloomSource){
      const copy=svg.cloneNode(true);
      copy.removeAttribute('style');copy.setAttribute('width','672');copy.setAttribute('height','1160');
      const markup=new XMLSerializer().serializeToString(copy),img=new Image();
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(markup);
      await img.decode();window.bloomSource=img
    }
    const tile=document.createElement('canvas');tile.width=2*box.width;tile.height=2*box.height;
    const ctx=tile.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.setTransform(2*matrix.a,2*matrix.b,2*matrix.c,2*matrix.d,2*(matrix.e-box.x),2*(matrix.f-box.y));
    ctx.shadowColor='rgba(11,7,3,.39)';ctx.shadowOffsetY=7;ctx.shadowBlur=9;
    ctx.drawImage(window.bloomSource,0,0,84,145);
    return tile.toDataURL().split(',')[1]
   },box)
  }else ({data}=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,clip:{...box,scale:2},captureBeyondViewport:true,optimizeForSpeed:true}));
  const buf=Buffer.from(data,'base64');
  if(buf.readUInt32BE(16)!==box.width*2||buf.readUInt32BE(20)!==box.height*2)throw Error('Unexpected capture scale '+name+' '+JSON.stringify(box)+' '+buf.readUInt32BE(16)+' '+buf.readUInt32BE(20));
  fs.writeFileSync(path.join(raw,name+'.png'),buf);idx.assets[name]=box
 }
 const words=new Map();
 for(const [i,[a,b,w]] of cues.entries()){
   if(!words.has(w)){const key='cue-'+String(i+1).padStart(2,'0');words.set(w,key);await grab(key,'word',(a+120)/1000)}
   idx.timeline.filter(o=>o.cue===i).forEach(o=>o.key=words.get(w))
 }
 for(let j=0;j<=48;j++)await grab('meter-'+j,'bars',14,j);
 for(const [kind,t] of [['in',1],['out',148]])await grab(kind,'title',t);
 await grab('credits','roster',148);
 console.log('Static artwork ready. Unique lyric layouts',words.size);
 for(const [f,o] of idx.timeline.entries()){
   const t=f/fps,closing=t>=145.95,u=closing?t-145.95:t;
   const k=smooth((u-(closing?0:.14))/.55)*(closing?smooth((152.64-t)/.64):smooth((6.35-t)/.48));
   if(k<.002||(!closing&&t>=6.35))continue;
   o.flower='sun-'+String(f).padStart(4,'0');
   await grab(o.flower,'flower',t)
 }
 fs.writeFileSync(path.join(raw,'index.json'),JSON.stringify(idx));console.log('Captured',Object.keys(idx.assets).length,'layers');
 }finally{await browser.close()}
 execFileSync(process.env.BR_PYTHON||'python',['-X','utf8',path.join(__dirname,'plates.py'),'--pack'],{stdio:'inherit',windowsHide:true});
})().catch(err=>{console.error(err);process.exitCode=1})




