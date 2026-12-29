// Read-only comparison of the overlay source and runtime projections. No game files written.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const tmp=path.join(os.tmpdir(),'br-vinyl-rehearsal'),source=path.join(os.tmpdir(),'br-vinyl-rt','plates','_raster','source.html');
const copy=path.join(tmp,'overlays.html');fs.copyFileSync(source,copy);
const frames=JSON.parse(fs.readFileSync(path.join(tmp,'frames.json'),'utf8'));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const p=await browser.newPage({viewport:{width:1920,height:1080}});
 await p.goto(pathToFileURL(copy).href);
 const boxes=await p.evaluate(async()=>{
  await document.fonts.load('820 48px ShowType','数钱的女孩');await document.fonts.ready;
  const box=(key)=>{const r=document.querySelector(key).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)};
  const at=(t,selector,grab)=>{document.body.dataset.grab=grab;showFilm.render(t);
    document.querySelector('#showCard').style.transform='none';return box(selector)};
  return {intro:at(2,'#showCard','title'),credits:at(148,'#endRoster','roster'),end:at(148,'#showCard','title'),words:SHOW_CUES[2].map(([a,b],i)=>({a:a/1000,b:b/1000,i:i+1,box:at((a+200)/1000,'#lyricText','word')}))}
 });
 console.log('title',boxes.intro,boxes.end,boxes.credits,boxes.words.slice(0,2));
 const touches=(pt,[x,y,X,Y],r)=>pt[0]>x-r&&pt[0]<X+r&&pt[1]>y-r&&pt[1]<Y+r&&pt[2]>0&&pt[2]<1;
 const spans=(filter)=>{
   const out=[];for(const f of frames){const b=filter(f);if(!b)continue;const z=out.at(-1);if(!z||f.t-z[1]>.042||z[2]!==b)out.push([f.t,f.t,b]);else z[1]=f.t}
   return out.filter(([a,b])=>b>a+.075)
 };
 const lyric=fn=>spans(f=>{const q=boxes.words.find(q=>f.t>=q.a&&f.t<q.b);return q&&fn(f,q.box)?q.i:null});
 const result={boxes,eyes:lyric((f,b)=>f.eyes.some(p=>touches(p,b,20))),hands:lyric((f,b)=>f.hands.some(p=>touches(p,b,34))),face:lyric((f,[x,y,X,Y])=>f.kind!=='detail'&&f.head[2]>x&&f.head[0]<X&&f.head[1]<Y&&f.head[3]>y),title:spans(f=>f.t<6.35&&f.hands.some(p=>touches(p,boxes.intro,30))),credits:spans(f=>f.t>145.95&&f.eyes.some(p=>touches(p,boxes.credits,40)))};
 for(const [k,v] of Object.entries(result))if(k!=='boxes')console.log(k,JSON.stringify(v));
 fs.writeFileSync(path.join(tmp,'overlap.json'),JSON.stringify(result,null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
