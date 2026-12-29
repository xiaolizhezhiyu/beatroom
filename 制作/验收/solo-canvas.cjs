// Run with node 制作/验收/solo-canvas.cjs. Add --browser to draw on a real
// Chromium canvas. --preview or --portrait emits an in-memory PNG to stdout.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8').replace(/^\uFEFF/, '');
const source = ['资源/charts.js', '资源/solo-charts.js', '制作/solo.js'].map(read).join('\n');
const args = new Set(process.argv.slice(2));

function testSolo(createSolo, charts, tracks, canvas, real) {
  let assertions = 0;
  function check(v, message) {
    assertions++;
    if (!v) throw Error(message);
  }
  function same(a,b,label) {
    check(JSON.stringify(a)===JSON.stringify(b), label+' '+JSON.stringify(a)+' != '+JSON.stringify(b));
  }
  const play = createSolo(canvas);
  const expected = (n,miss=false) => ({
    score:miss?0:1000000,combo:miss?0:n,maxCombo:miss?0:n,
    perfect:miss?0:n,good:0,miss:miss?n:0,accuracy:miss?0:100
  });
  let count = 0, total = 0, holds = 0, pairs = 0;
  for (const [s,song] of charts.entries()) {
    const {bpm,phase} = tracks[s];
    for (const [p,part] of song.entries()) for (const [level,events] of part.entries()) {
      count++;
      const id = [s,p,level].join('/');
      const actions = [];
      const original = JSON.stringify(events);
      play.reset(events,p,level,bpm,phase);
      play.draw(-1.5);
      for (let i=0;i<events.length;i++) {
        const e=events[i];
        const [t,key,duration,velocity] = e;
        if (duration) holds++;
        if (i>0 && events[i-1][0]===t) pairs++;
        total++;
        actions.push({t,key,down:true,event:{hold:duration,velocity,time:t}});
        actions.push({t:t+(duration || .047),key,down:false});
      }
      actions.sort((a,b)=>a.t-b.t);
      for (const [j,a] of actions.entries()) {
        if (j%33===0) play.draw(a.t);
        if (a.down) {
          same(play.down(a.key,a.t),a.event,id+' hit');
          check(play.down(a.key,a.t+.001)===false,'repeated keydown');
        } else play.up(a.key,a.t);
      }
      play.draw(200);
      same(play.stats(),expected(events.length),id+' full combo');
      play.releaseAll();
      play.draw(210);
      same(play.stats(),expected(events.length),id+' stable grade');
      play.reset(events,p,level,bpm,phase);
      play.draw(200,true);
      check(play.stats().miss===0,'pause mutated score');
      play.draw(200);
      same(play.stats(),expected(events.length,true),id+' no input');
      check(original===JSON.stringify(events),'chart mutated');
    }
  }
  check(count===45,'missing playable chart');
  const reset = chart=>play.reset(chart,1,1,160,.21);
  reset([[1,0,1.5,.75],[1.4,1,0,.6]]);
  check(!play.down(-1,1)&&!play.down(4,1)&&!play.down(2.5,1),'invalid keys');
  check(!play.down(2,.98),'wrong lane');
  play.up(2,1);
  play.down(0,1);
  play.draw(1.12);
  play.releaseAll();
  play.draw(1.12,true);
  play.draw(1.12,true);
  check(play.stats().perfect===0,'hold scored twice');
  const recapture=play.down(0,1.27);
  check(recapture.time===1 && Math.abs(recapture.hold-1.23)<1e-6,'resume remaining hold');
  play.down(1,1.4);
  play.up(1,1.5);
  play.up(0,2.375);
  same(play.stats(),expected(2),'pause, re-grab and simultaneous tap');
  const snapshot = play.stats();
  snapshot.combo=999;
  check(play.stats().combo===2,'live stats object escaped');
  reset([[1,0,1.5,.9]]);
  play.down(0,1);
  play.draw(1.2);
  play.releaseAll();
  play.draw(1.7);
  same(play.stats(),expected(1,true),'unclaimed hold');
  reset([[1,0,1,.9]]);
  play.down(0,1);
  play.up(0,1.874);
  same(play.stats(),expected(1,true),'released just too early');
  reset([[1,1,0,.8],[1.4,2,0,.8],[2,3,0,.8],[2.6,0,0,.8]]);
  play.down(1,.935);
  play.up(1,1);
  play.down(2,1.552);
  play.up(2,1.59);
  play.draw(2.16);
  play.down(0,2.6);
  same(play.stats(),{score:650000,combo:1,maxCombo:2,perfect:2,good:1,miss:1,accuracy:65},'mixed grades');
  const sizes=[[1440,900],[1920,1080],[844,390],[390,844],[320,568],[768,1024]];
  for (const [w,h] of sizes) {
    play.resize(w,h);
    const top=(w<=h?.644:.706)*h, bottom=(w<=h?.966:.972)*h;
    reset([[1,0,1,.9],[1.3,1,0,.9],[1.3,2,0,.9],[1.6,3,0,.9]]);
    play.draw(.93);
    for (let k=0;k<4;k++) {
      const y=top+(bottom-top)*(k+.5)/4;
      for (const x of [.11,.5,.9]) check(play.laneAt(x*w,y)===k,'touch row '+k+' on '+w+'x'+h);
    }
    check(play.laneAt(.5*w,.5*h)===-1,'performer intercepted');
    check(play.laneAt(-100,h*.8)===-1,'offscreen input');
    if (real) {
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const y=Math.floor(canvas.height*(w<=h?.61:.67));
      const pixels=ctx.getImageData(0,0,canvas.width,y).data;
      check(!pixels.some(v=>v!==0),'art outside lower band');
      const drawn=ctx.getImageData(0,y,canvas.width,canvas.height-y).data;
      check(drawn.some(v=>v!==0),'empty browser canvas');
    }
  }
  return {charts:count,events:total,holds,doubles:pairs,assertions,realCanvas:real};
}

async function main() {
  if (!args.has('--browser') && !args.has('--preview') && !args.has('--portrait')) {
    const ctx = new Proxy({}, {
      get(o,key) {
        if (key==='createLinearGradient') return ()=>({addColorStop(){}});
        return o[key] || ((...args)=>{
          if (args.some(n=>typeof n==='number'&&!Number.isFinite(n))) throw Error('non-finite '+String(key));
        });
      }
    });
    const api = new Function('window',source+'\nreturn [createSolo,SOLO_CHARTS,TRACKS]')({
      innerWidth:1366,innerHeight:768,devicePixelRatio:1
    });
    console.log(testSolo(...api,{style:{},getContext:()=>ctx},false));
    return;
  }
  const playwright = require(require.resolve('playwright',{paths:[root,path.join(require('node:os').homedir(),
    '.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
  const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>fs.existsSync(p));
  const browser = await playwright.chromium.launch({executablePath:exe,headless:true});
  try {
    const page = await browser.newPage({viewport:args.has('--portrait')?{width:390,height:844}:{width:1280,height:720}});
    await page.setContent('<style>body{background:#0a0b11;margin:0}</style><canvas></canvas>');
    await page.addScriptTag({content:source+'\nwindow.soloTest='+testSolo.toString()});
    if (args.has('--preview')||args.has('--portrait')) {
      const out = await page.evaluate(()=>{
        const canvas=document.querySelector('canvas'), play=createSolo(canvas);
        const track=TRACKS[0];
        play.reset(SOLO_CHARTS[0][1][2],1,2,track.bpm,track.phase);
        play.draw(26.28,true);
        return canvas.toDataURL().split(',')[1];
      });
      process.stdout.write(out);
    } else {
      console.log(await page.evaluate(()=>window.soloTest(createSolo,SOLO_CHARTS,TRACKS,document.querySelector('canvas'),true)));
    }
  } finally {
    await browser.close();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
