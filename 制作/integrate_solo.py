from pathlib import Path
def integrate(m):
    def sub(a,b):
        nonlocal m
        if m.count(a)!=1:raise ValueError(('solo',a,m.count(a)))
        m=m.replace(a,b,1)
    sub("const scratchCanvas=$('scratchCanvas');","""const scratchCanvas=$('scratchCanvas'),challenge=createSolo(ui.deck);
const partOn=()=>play===challenge;
let playerPart=2,partGaps=[],partEnd=0,partStart=0,partPeek=false;
function choosePart(lane){
  playerPart=lane;
  document.body.style.setProperty('--tone',colors[lane]);
  for(const [i,b] of [...$('partSelect').children].entries()){
    b.classList.toggle('sel',i===lane);b.setAttribute('aria-pressed',i===lane);b.style.setProperty('--tone',colors[i])
  }
  if(partOn())$('start').lastChild.textContent='挑战'+['贝斯','鼓手','主唱','键盘','吉他'][lane]
}
function partShot(t){
  if(!partOn())return null;
  const offset=t-partStart;
  const isClose=partPeek||(!partGaps.some(p=>p[0]<t&&t<p[1])&&offset>4.4&&((offset-4.4)%(period()*32))<period()*10);
  const mode=isClose?(playerPart===2?'close':'detail'):'portrait';
  return {lane:playerPart,mode,strength:1,speed:4.2,score:true}
}
function partClock(notes){
  partGaps=[];partPeek=false;
  partStart=notes[0][0]-2.48;
  let last=0;
  for(const [at,key,d] of notes){
    if(at-last>7.75&&last>0)partGaps.push([last+.6,at-2.6,at]);
    last=Math.max(last,at+d)
  }
  partEnd=Math.min(lengthSec(),last+2.3);
  for(const [start,end] of partGaps){
    const rest=document.createElement('i');rest.className='rest';
    rest.style.left=100*start/lengthSec()+'%';rest.style.width=100*(end-start)/lengthSec()+'%';
    $('markers').appendChild(rest)
  }
}
function skipPhrase(){
  if(!partOn()||mode!=='play')return;
  const next=partGaps.find(g=>chartTime()>=g[0]&&chartTime()<g[1]);
  if(!next)return;
  releaseInputs();sound.seek(index,next[1]);$('jumpPhrase').hidden=true;
}
$('jumpPhrase').onclick=skipPhrase;
[...$('partSelect').children].forEach((b,i)=>b.onclick=()=>{
  if(mode!=='menu')return;
  choosePart(i);showSong();if(!preview)audition()
});
$('focusPart').onclick=()=>{
  if(mode!=='menu'||focusLane<0)return;
  choosePart(focusLane);chooseStyle('solo');enterStage()
};""")
    sub("  focusLane=lane;", """  focusLane=lane;
  $('focusPart').hidden=lane<0;
  if(lane>=0){
    $('focusPart').style.setProperty('--tone',colors[lane]);
    $('focusPart').textContent='挑战'+namesShort[lane]+'　·　'+levels[level];
    if(partOn())choosePart(lane)
  }""")
    sub("  if(!relayOn()||!['play','paused','resuming'].includes(mode))return null;", """  if(partOn()&&['play','paused','resuming'].includes(mode))return partShot(t);
  if(!relayOn()||!['play','paused','resuming'].includes(mode))return null;""")
    sub("  if(!relayOn())return notes;","""  if(partOn()){
    const chart=SOLO_CHARTS[index][playerPart][level];partClock(chart);
    total=chart.length;return chart
  }
  if(!relayOn())return notes;""")
    sub("  combo.hidden=!relayOn()||r.combo<2;", """  combo.hidden=!(relayOn()||partOn())||r.combo<2;""")
    sub("  if(t<-.08)hint=relayOn()?", """  if(partOn()){
    const wait=partGaps.find(g=>t>=g[0]&&t<g[1]);
    $('jumpPhrase').hidden=!wait||!running;
    if(wait)$('jumpPhrase').textContent='直达下段　'+Math.ceil(wait[2]-t)+' s  ›';
    if(t<partStart+2.27)hint='音符到左侧圆圈时按 D F J K，长音按住';
  }else if(t<-.08)hint=relayOn()?""")
    sub("const bestKey=()=>(relayOn()?'relay2-':'')+index+'-'+level;","const bestKey=()=>(partOn()?'part-'+playerPart+'-':relayOn()?'relay2-':'')+index+'-'+level;")
    sub("  $('song').textContent=track().name;","""  $('song').textContent=track().name;
  if(partOn())choosePart(playerPart);
  if(focusLane>=0)$('focusPart').textContent='挑战'+namesShort[focusLane]+'　·　'+levels[level];""")
    sub("  play=key==='classic'?classic:relay;", """  play=key==='classic'?classic:key==='solo'?challenge:relay;
  document.body.classList.toggle('soloSelected',partOn());$('partSelect').hidden=!partOn();
  if(partOn())choosePart(playerPart);""")
    sub("$('story').textContent=watch?","$('story').textContent=partOn()?'选一位乐手　·　跟随分轨演奏　·　命中时突出声部':watch?")
    sub('经典四轨中，音符到线时按对应键。','声部挑战中，先选一位乐手。音符从右往左进入圆圈时按 D F J K，或点对应行。鼓手按鼓种，主唱按口型，其他乐手按音区。命中会突出所选乐手的原声。间奏可按 → 直达下段，按 C 锁定细节。</p><p>经典四轨中，音符到线时按对应键。')
    sub("  resetListening();\n  ui.hud.hidden=", "  resetListening();$('jumpPhrase').hidden=true;\n  ui.hud.hidden=")
    sub("  play.reset(notes);releaseInputs();", """  if(partOn())play.reset(notes,playerPart,level,track().bpm,track().phase);else play.reset(notes);
  releaseInputs();""")
    sub("  zoom=1;mode='play';sound.start(index,-2.38);","""  if(partOn())$('songHud').innerHTML=track().name+'<small>'+musicians[playerPart]+'　/　'+levels[level]+'</small>';
  zoom=1;mode='play';sound.start(index,partOn()?partStart:-2.38);""")
    sub("    await sound.unlock();\n    if(id!==token)return;","""    await sound.unlock();
    if(id!==token)return;
    if(partOn()){
      const ok=await sound.preparePart(index,playerPart);
      if(id!==token)return;
      if(!ok)notice('无法解码独立声部，本轮使用原声合奏');
    }""")
    sub("  dialog('<h2>'+track().name+'</h2><p>'+levels[level]", "  dialog('<h2>'+track().name+'</h2><p>'+(partOn()?musicians[playerPart]+'　·　':'')+levels[level]")
    sub("  soloInput=false;const scored=play.down(lane,chartTime());hits[lane]=scored?1:.5;if(!soloInput)sound.hit(lane)","""  soloInput=false;
  const scored=play.down(lane,chartTime());
  if(partOn()){
    if(scored){sound.partHit(lane,scored.hold,scored.velocity);hits[playerPart]=Math.max(hits[playerPart]||0,.15)}
  }else{hits[lane]=scored?1:.5;if(!soloInput)sound.hit(lane)}""")
    sub("if(mode==='play'&&![...inputSources.values()].includes(lane))play.up(lane,chartTime())", "if(mode==='play'&&![...inputSources.values()].includes(lane)){play.up(lane,chartTime());if(partOn())sound.partUp(lane)}")
    sub("    if(mode==='play'&&scratching(chartTime())){","""    if(partOn()&&mode==='play'){
      if(code==='ArrowRight')skipPhrase();
      if(code==='KeyC'){partPeek=!partPeek;notice(partPeek?'已锁定细节机位':'已恢复自动取景')}
    }
    if(mode==='play'&&scratching(chartTime())){""")
    sub("const hits=[0,0,0,0],","const hits=[0,0,0,0,0],")
    sub("for(let j=0;j<4;j++)hits[j]*=", "for(let j=0;j<hits.length;j++)hits[j]*=")

    sub("    if(running)countdown(Math.ceil(-clock/.8));","    if(running)countdown(Math.ceil((partOn()?partStart+2.38-clock:-clock)/.8));")
    sub("    if(running&&dragTime==null&&clock>=lengthSec())finish()", "    if(running&&dragTime==null&&clock>=(partOn()?partEnd:lengthSec()))finish()")

    sub("relayOn()||focusLane>=0,energy,shot", "relayOn()||partOn()||focusLane>=0,energy,shot")
    sub("if(partOn()&&['play','paused','resuming'].includes(mode))return partShot(t);","""if(partOn()&&['play','paused','resuming'].includes(mode))return partShot(t);
  if(partOn()&&['zoom','enter'].includes(mode))return {lane:playerPart,mode:'portrait',strength:Math.min(1,zoom*1.08),speed:4.35,score:true};""")
    sub("const r=watch?null:updateConcert(clock-delay/1000,running),sec=Math.max(0,clock);", """const r=watch?null:updateConcert(clock-delay/1000,running),sec=Math.max(0,clock);
    const spanEnd=partOn()?partEnd:lengthSec();""")
    sub("format(sec)+' / '+format(Math.round(lengthSec()))+'</small>'","format(sec)+' / '+format(Math.round(spanEnd))+'</small>'")
    sub("100*sec/lengthSec()", "100*sec/spanEnd")
    sub("100*start/lengthSec()","100*start/partEnd")
    sub("100*(end-start)/lengthSec()","100*(end-start)/partEnd")
    return m
