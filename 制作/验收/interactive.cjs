const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),os=require('os'),assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const home=path.resolve(__dirname,'../..'),dir=path.join(home,'实机预览');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
 try{
 let page=await browser.newPage({viewport:{width:1600,height:900},hasTouch:true});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=123;Math.random=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)});
 await page.goto(pathToFileURL(path.join(home,'BEATROOM · 热单间.html')).href);
 await page.waitForTimeout(700);
 await page.evaluate(()=>{window.clock=6840;window.frames=n=>{for(let j=0;j<n;j++){clock+=85;render(clock)}};frames(14)});
 const snap=async(name,save=true)=>{await page.waitForTimeout(190);await page.screenshot({path:path.join(save?dir:os.tmpdir(),name+'.jpg'),quality:95})};
 await snap('01 选曲');
 await page.evaluate(async()=>{
    chooseStyle('solo');choosePart(4);index=scroll=destination=2;level=2;showSong();
    await sound.unlock();await sound.preparePart(index,playerPart);setMenu(false);begin();
    window.pos=partStart;sound.position=()=>window.pos;
    window.previewScore=(at,peek)=>{
      const ev=[];
      for(const [t,l,d] of SOLO_CHARTS[index][playerPart][level]){
       if(t<at){ev.push([t,l,1]);if(t+(d||.055)<at)ev.push([t+(d||.055),l,0])}
      }
      ev.sort((a,b)=>a[0]-b[0]);
      for(const [t,l,on]of ev){window.pos=t;if(on)strike('key'+l,l);else up('key'+l)}
      partPeek=peek;window.pos=at;frames(23)
    };
    previewScore(8.51,true)
 });
 await snap('15 挑战吉他');
 await page.evaluate(()=>{releaseInputs();index=scroll=destination=0;choosePart(1);level=1;begin();previewScore(28.73,false)});
 await snap('16 挑战鼓手');
 await page.evaluate(async()=>{sound.stop();releaseInputs();chooseStyle('solo');choosePart(3);level=1;index=scroll=destination=1;await sound.preparePart(1,3);begin();window.pos=partStart;frames(17)});
 const first=await page.evaluate(()=>SOLO_CHARTS[1][3][1].slice(0,4));console.log('keyboard test',first);
 const [t,k,d]=first[0];await page.evaluate(t=>{window.pos=t;frames(1)},t);
 const y=900*(.706+.266*(k+.5)/4);await page.touchscreen.tap(355,y);await page.evaluate(()=>frames(1));
 const state=await page.evaluate(()=>[getResult(),sound.partState(),inputSources.size]);console.log('tap',state);assert.ok(state[0].perfect>0||d>0);assert.equal(state[2],0);
 // This passage starts with a two-key chord, then a held note and a short note.
 const client=await page.context().newCDPSession(page);
 const keys=['d','f','j','k'];
 const touch=(...lanes)=>client.send('Input.dispatchTouchEvent',{
   type:lanes.length?'touchStart':'touchEnd',
   touchPoints:lanes.map((l,i)=>({id:i+1,x:330+95*i,y:Math.round(900*(.706+.266*(l+.5)/4))}))
 });
 assert.equal(first[0][0],first[1][0]);assert.ok(first[2][2]>.3);
 for(const input of ['keyboard','touch']){
  await page.evaluate(t=>{releaseInputs();begin();window.pos=t;frames(1)},t);
  const hit=async rows=>{
    if(input==='touch')return touch(...rows);
    for(const row of rows)await page.keyboard.down(keys[row]);
  };
  const lift=async rows=>{
    if(input==='touch')return touch();
    for(const row of rows)await page.keyboard.up(keys[row]);
  };
  for(const group of [first.slice(0,2),[first[2]],[first[3]]]){
    const [at,,length]=group[0],rows=group.map(n=>n[1]);
    await page.evaluate(a=>{window.pos=a;frames(1)},at);
    await hit(rows);
    assert.equal(await page.evaluate(()=>inputSources.size),rows.length);
    await page.evaluate(a=>{window.pos=a;frames(1)},at+(length||.03));
    await lift(rows);
  }
  const r=await page.evaluate(()=>[getResult().perfect,getResult().miss,inputSources.size]);
  console.log(input,'chord + hold + tap',r);assert.deepEqual(r,[4,0,0])
 }
 await client.detach();
 for(const [w,h]of [[390,844],[812,375],[320,568]]){
   await page.setViewportSize({width:w,height:h});await page.evaluate(()=>{releaseInputs();begin();previewScore(8.07,true)});await snap('br-challenge-touch-'+w,false)
 }
 await page.setViewportSize({width:1600,height:900});await page.evaluate(()=>{
   releaseInputs();sound.stop();chooseStyle('relay');level=1;index=scroll=destination=0;begin();
   window.pos=parts[0].start+period()*3.06;frames(15)
 });await snap('08 搓碟');
 // Exercise the same teardown and entry path as returning to the menu mid-scratch.
 const layers=await page.evaluate(async()=>{
  pause();$('home').click();chooseStyle('watch');index=scroll=destination=0;
  await enterStage();window.clock=Math.max(window.clock,performance.now()+1551);frames(1);
  selectView(2);viewDetail=true;window.pos=52.91;frames(25);
  return [mode,watch,scratchCanvas.hidden,ui.deck.hidden,theatre.hidden]
 });
 assert.deepEqual(layers,['play',true,true,true,false]);
 const seek=await page.evaluate(()=>{
  let seeks=0;const real=sound.seek;
  sound.seek=(s,t)=>{seeks++;window.pos=t;real(s,t)};
  const slider=$('timecode');slider.value='53.2';slider.dispatchEvent(new Event('input',{bubbles:true}));slider.dispatchEvent(new Event('change',{bubbles:true}));slider.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));
  return new Promise(r=>setTimeout(()=>r([seeks,dragTime]),60))
 });assert.deepEqual(seek,[1,null]);console.log('seeks',seek);
 await page.evaluate(async()=>{soloOn=true;await hearView();loopSwitch();frames(4)});await snap('14 演出回放');
 await page.evaluate(()=>{sound.stop();releaseInputs();hideGame();index=scroll=destination=1;chooseStyle('relay');begin();frames(5)});
 const regular=await page.evaluate(()=>[sound.partState().ready,sound.spotState().active,soloOn,viewDetail,sectionLoop]);assert.deepEqual(regular,[false,false,false,false,null]);
 assert.deepEqual(errors,[]);console.log('PASS');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
