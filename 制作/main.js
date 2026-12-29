const $=id=>document.getElementById(id);
const ui={menu:$('menu'),top:$('top'),overlay:$('overlay'),panel:$('panel'),hud:$('hud'),deck:$('playCanvas')};
const theme=['#ff684a','#69d8ff','#ffb04d'],levels=['入门','标准','困难'];
const sound=createSound(),classic=createPlay(ui.deck),relay=createRelay(ui.deck,recordSolo),scratch=createScratch($('scratchCanvas'));
const scratchCanvas=$('scratchCanvas'),challenge=createSolo(ui.deck);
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
    rest.style.left=100*start/partEnd+'%';rest.style.width=100*(end-start)/partEnd+'%';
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
};
let play=relay,parts=[],phrases=[],total=0,streak=0,longest=0,judged=0,missed=0,energy=0,soloInput=false;
const relayOn=()=>play===relay;
const scratching=t=>relayOn()&&parts.some(p=>t>=p.start&&t<p.end);
const period=()=>60/track().bpm;
const colors=['#6FE1FF','#FFBA58','#FF7966','#AFA2FF','#A6E4B7'];
const musicians=['贝斯手','鼓手','主唱','键盘手','吉他手'];
const sectionsEN=['BASS','DRUMS','VOCALS','KEYS','GUITAR'];
let focusLane=-1,editShots=[],watch=false,view=-2,viewTimer,touchView=null,watchCuts=[];
// Listen to one performance at a time. Film and sound always use the same playhead.
let soloOn=false,viewDetail=false,dragTime=null,listenToken=0,sectionLoop=null;
const namesShort=['贝斯','鼓','人声','键盘','吉他'];
const theatre=$('theatre');
function updateListening(){
  const chosen=view>=0;
  $('spot').classList.toggle('sel',soloOn);
  $('spot').setAttribute('aria-pressed',String(soloOn));
  $('spot').querySelector('span').textContent=soloOn?'单听'+namesShort[view]:'单听';
  $('insert').classList.toggle('sel',viewDetail);
  $('insert').setAttribute('aria-pressed',String(viewDetail));
  $('insert').querySelector('span').textContent=viewDetail?'回中景':'看细节';
  $('reprise').classList.toggle('sel',!!sectionLoop);
  $('reprise').setAttribute('aria-pressed',String(!!sectionLoop));
  theatre.style.setProperty('--tone',chosen?colors[view]:'#fff3db');
}
function atView(){
  const t=Math.max(0,dragTime??sound.position());
  if(view>=0)return view;
  if(view===-2){
    const shot=watchCamera(t);
    if(shot?.lane>=0)return shot.lane
  }
  return readVocal(track().start+t).active>.12?2:[1,3,4][index]
}
async function hearView(){
  const token=++listenToken;
  updateListening();
  const ok=await sound.solo(index,soloOn?view:-1);
  if(token!==listenToken||!watch||mode!=='play')return;
  if(!ok&&soloOn){
    soloOn=false;updateListening();sound.solo(index,-1);
    notice('当前浏览器未能解码分轨，已恢复全乐队声音')
  }
}
function soloSwitch(){
  if(mode!=='play'||!watch)return;
  if(view<0)selectView(atView());
  soloOn=!soloOn;revealView();hearView()
}
function closeSwitch(){
  if(mode!=='play'||!watch)return;
  if(view<0)selectView(atView());
  viewDetail=!viewDetail;updateListening();revealView()
}
function loopSwitch(){
  if(mode!=='play'||!watch)return;
  if(sectionLoop)sectionLoop=null;
  else{
    const length=period()*8;
    const first=Math.max(0,Math.min(lengthSec()-length-.04,track().phase+Math.floor((sound.position()-track().phase)/period())*period()));
    sectionLoop=[first,first+length]
  }
  updateListening();revealView()
}
function resetListening(){
  showFilm.reset();
  listenToken++;soloOn=false;viewDetail=false;dragTime=null;sectionLoop=null;
  theatre.hidden=true;updateListening()
}
function runListening(){
  resetListening();theatre.hidden=false;showFilm.start(index);
  $('timecode').max=lengthSec().toFixed(3);$('timecode').value=0;
  $('timecode').style.setProperty('--fill','0%')
}
function goTime(value,keepLoop=false){
  if(!watch||mode!=='play')return;
  const target=Math.max(0,Math.min(lengthSec()-.058,value));
  if(!keepLoop)sectionLoop=null;
  sound.seek(index,target);updateListening();
  if(!keepLoop)revealView()
}
function updateTransport(t){
  if(dragTime==null){
    if(sectionLoop&&t>=sectionLoop[1]&&mode==='play'){
      goTime(sectionLoop[0]+(t-sectionLoop[1])%(sectionLoop[1]-sectionLoop[0]),true);
      t=sound.position()
    }
    $('timecode').value=t
  }else t=dragTime;
  $('timecode').style.setProperty('--fill',Math.max(0,Math.min(100,t/lengthSec()*100))+'%');
  $('timecode').setAttribute('aria-valuetext',format(Math.max(0,t))+' / '+format(lengthSec()));
  showFilm.render(t);
  return t
}
$('spot').onclick=soloSwitch;
$('insert').onclick=closeSwitch;
$('reprise').onclick=loopSwitch;
$('timecode').oninput=e=>{
  if(watch&&mode==='play'){dragTime=+e.target.value;revealView()}
};
$('timecode').onchange=e=>{
  const t=+e.target.value;dragTime=null;goTime(t)
};
$('timecode').onpointercancel=()=>{dragTime=null};
$('timecode').onkeydown=e=>{if(e.code.startsWith('Arrow')||e.code==='Home'||e.code==='End')e.stopPropagation()};
$('timecode').onpointerup=()=>{setTimeout(()=>{if(dragTime!=null){const t=dragTime;dragTime=null;goTime(t)}},0)};
for(const type of ['pointerdown','pointerup','pointermove'])theatre.addEventListener(type,e=>{e.stopPropagation();revealView()});


function revealView(){
  if(!watch||mode!=='play')return;
  document.body.classList.remove('watchQuiet');
  clearTimeout(viewTimer);
  viewTimer=setTimeout(()=>{if(watch&&mode==='play')document.body.classList.add('watchQuiet')},3500)
}
function selectView(k){
  const previous=view;
  view=k;
  if(view<0){soloOn=false;viewDetail=false}
  if(watch&&mode==='play'&&previous!==view)hearView();
  updateListening();
  for(const b of $('viewbar').children){
    const v=+b.dataset.view;
    b.classList.toggle('sel',v===k);b.style.setProperty('--tone',colors[v]||'#fff3db')
  }
  revealView()
}
for(const b of $('viewbar').children)b.onclick=()=>selectView(+b.dataset.view);
// Every item is a new shot, measured in local seconds. The preceding camera
// holds to that exact cue. No second scheduler can slip in between two takes.
const cameraScript=[
  [[0,-1],[3.30,1],[7.67,0,'detail'],[11.32,2,'travel'],[16.03,2,'close'],[21.33,2,'portrait'],[26.08,-1],
   [29.35,1,'detail'],[32.31,2,'travel'],[36.90,2,'close'],[40.02,3],[43.11,-1],[45.51,2,'duet'],
   [49.51,2,'close'],[53.59,2,'portrait'],[56.53,0,'detail'],[59.72,2,'portrait'],[64.15,-1],
   [67.31,2,'travel'],[71.42,1],[75.41,-1],[79.34,2,'travel'],[83.16,2,'duet'],[87.31,2,'close'],
   [92.53,4,'detail'],[96.53,-1],[100.05,2,'travel'],[105.25,2,'duet'],[111.76,2,'close'],[115.41,-1],
   [119.51,0],[122.86,2,'close'],[126.43,2,'travel'],[130.40,1,'detail'],[134.04,-1],[137.93,2,'duet'],
   [143.32,2,'travel'],[147.32,2,'portrait'],[151.28,-1]],
  [[0,-1],[3.45,3,'portrait'],[7.43,3,'detail'],[11.01,2,'portrait'],[16.74,2,'travel'],[21.45,-1],
   [25.05,2,'close'],[29.64,2,'portrait'],[34.36,2,'travel'],[38.71,4,'portrait'],[41.61,4,'detail'],[45.53,2,'travel'],
   [49.28,1,'detail'],[52.35,2,'close'],[57.21,2,'portrait'],[62.52,3],[66.21,-1],[69.79,2,'travel'],
   [74.41,3,'detail'],[79.72,2,'travel'],[85.80,2,'portrait'],[90.72,3,'detail'],[94.57,2,'close'],
   [98.43,1],[101.70,2,'portrait'],[107.45,2,'travel'],[113.74,-1],[117.26,2,'close'],[122.42,2,'travel'],[127.89,-1]],
  [[0,-1],[1.21,4,'detail'],[4.74,2,'portrait'],[8.63,2,'travel'],[12.65,3,'detail'],[16.96,2,'portrait'],
   [20.10,-1],[23.10,2,'travel'],[28.34,2,'close'],[32.15,2,'duet'],[36.63,2,'travel'],
   [40.50,2,'close'],[45.77,-1],[48.78,4,'detail'],[52.13,2,'travel'],[57.96,2,'duet'],[63.47,-1],
   [67.71,3,'detail'],[71.21,2,'travel'],[76.04,0],[80.16,2,'duet'],[84.78,2,'close'],[89.42,-1],
   [93.12,3,'detail'],[97.86,2,'travel'],[102.88,2,'portrait'],[107.72,2,'duet'],[113.16,2,'travel'],
   [118.61,2,'close'],[123.15,1,'detail'],[127.28,2,'travel'],[132.54,2,'portrait'],[136.44,3,'portrait'],[141.63,-1]]
];
function planShow(){
  const f=track().start;
  const parts=typeof BAND_SCORE==='undefined'?null:[BAND_SCORE.bass,BAND_SCORE.drums,null,BAND_SCORE.keys,BAND_SCORE.guitar];
  const script=cameraScript[index],cuts=[];
  for(let n=0;n<script.length;n++){
    let [t,lane,mode='portrait']=script[n];
    const until=script[n+1]?.[0]??lengthSec();
    if(t>=lengthSec())break;
    // Silence on the chosen instrument is part of the performance. Use a
    // wider view of the band or a sounding instrument during those passages.
    if(parts&&parts[lane]?.length){
      const playing=k=>parts[k]?.some(e=>e[0]>=f+t+.22&&e[0]<f+until-.08);
      if(!playing(lane)){
        const alternate=[3,4,0,1].find(k=>playing(k)&&k!==cuts.at(-1)?.lane&&k!==script[n+1]?.[1]);
        lane=alternate??-1;mode='portrait'
      }
    }
    const prev=cuts.at(-1);
    if(prev&&prev.lane===lane&&(lane<0||prev.mode===mode))continue;
    cuts.push({t,lane,mode});
  }
  watchCuts=cuts
}
function watchCamera(t){
  if(view!==-2)return view<0?null:{lane:view,mode:'portrait',strength:1,speed:6.5};
  let q=watchCuts.length-1;
  while(q>0&&watchCuts[q].t>t+.32)q--;
  const cut=watchCuts[q];
  if(!cut||cut.lane<0)return null;
  return {lane:cut.lane,mode:cut.mode,strength:1,speed:index===0&&cut.t===7.67?2.42:3.12}
}
function caption(lane,echo=false){
  const el=$('featured');
  el.hidden=lane<0;
  if(lane<0)return;
  const key=lane+':'+echo;
  if(key===el.dataset.key)return;
  el.dataset.key=key;
  el.style.setProperty('--tone',colors[lane]);
  el.querySelector('small').textContent=(echo?'REPLAY   /   ':'0'+(lane+1)+'   /   ')+sectionsEN[lane];
  el.querySelector('span').textContent=(echo?'即兴回放　':'')+musicians[lane];
  el.animate([{opacity:0,transform:'translateX(-16px)'},{opacity:1,transform:'none'}],{duration:320})
}
function focusOn(lane){
  if(mode!=='menu')return;
  focusLane=lane;
  $('focusPart').hidden=lane<0;
  if(lane>=0){
    $('focusPart').style.setProperty('--tone',colors[lane]);
    $('focusPart').textContent='挑战'+namesShort[lane]+'　·　'+levels[level];
    if(partOn())choosePart(lane)
  }
  document.body.classList.toggle('focusing',lane>=0);
  $('focusBar').hidden=lane<0;
  [...$('focusBar').children].forEach((b,i)=>{b.classList.toggle('sel',i===lane);b.style.setProperty('--tone',colors[i]||'#fff')});
  caption(lane);
  if(lane>=0){if(lane<4)hits[lane]=1;if(!preview)audition()}
}
[...$('focusBar').children].forEach((b,k)=>b.onclick=()=>focusOn(k===5?-1:k));
function buildShots(notes){
  editShots=[];
  let last=-3,previous=-1;
  for(let i=0;i<notes.length;i++){
    const [at,lane,hold]=notes[i];
    const before=at-(notes[i-1]?.[0]??-4),after=(notes[i+1]?.[0]??(at+2))-at;
    if(lane<0||lane===previous||at-last<2.65||before<.31||after<.31)continue;
    if(parts.some(p=>at>=p.start-1&&at<p.end+1)||phrases.some(p=>at>p.start-1.8&&at<p.end+8*period()+.95))continue;
    const stay=Math.min(1.3,Math.max(.18,after-.27,hold-.06));
    editShots.push({lane,at,stay,hold});
    last=at;previous=lane
  }
}
function direction(t){
  if(mode==='menu'||mode==='options')return focusLane<0?null:{lane:focusLane,strength:1,menu:true,speed:5};
  if(watch&&['play','paused','resuming'].includes(mode)){
    const frame=watchCamera(t);
    if(frame&&view>=0&&viewDetail)frame.mode=view===2?'close':'detail';
    return frame
  }
  if(partOn()&&['play','paused','resuming'].includes(mode))return partShot(t);
  if(partOn()&&['zoom','enter'].includes(mode))return {lane:playerPart,mode:'portrait',strength:Math.min(1,zoom*1.08),speed:4.35,score:true};
  if(!relayOn()||!['play','paused','resuming'].includes(mode))return null;
  const beat=period();
  const take=phrases.find(p=>t>=p.end-.07&&t<p.end+beat*8);
  if(take){
    const offset=t-take.end;
    const tally=[0,0,0,0];
    for(const n of take.notes)tally[n.lane]++;
    const best=Math.max(...tally);
    const lane=take.notes.find(n=>tally[n.lane]===best)?.lane??[2,0,1][index];
    if(offset<beat*8-.52){
      return {lane,strength:1,speed:5.1,echo:true,recorded:!!best}
    }
    return null
  }
  const cue=editShots.find(n=>t>n.at-.71&&t<n.at+n.stay);
  if(!cue)return null;
  const width=Math.min(1,Math.max(.10,(innerWidth/innerHeight-.76)/.81));
  const u=Math.max(0,Math.min(1,(t-cue.at+.71)/.54,(cue.at+cue.stay-t)/.3));
  const amount=cue.hold>.55?.243:.174;
  return {lane:cue.lane,strength:amount*width*u*u*(3-2*u),speed:8}
}
function recordSolo(lane,step,start){
  const phrase=phrases.find(p=>Math.abs(p.start+step*period()-start)<.02);
  if(!phrase)return;
  soloInput=true;
  sound.instrument(lane,index,step);
  phrase.notes.push({lane,step,time:start+8*period(),queued:false,lit:false});
}
function loopTake(t,running){
  for(const phrase of phrases)for(const note of phrase.notes){
    const dt=note.time-t;
    if(running&&!note.queued&&dt<.22){
      if(dt>-.17)sound.instrument(note.lane,index,note.step,true,Math.max(0,dt));
      note.queued=true
    }
    if(!note.lit&&dt<=0){
      if(dt>-.22)hits[note.lane]=1;
      note.lit=true
    }
  }
}
function prepareNotes(){
  const notes=track().notes.filter(n=>n[3]<=level);
  parts=[];phrases=[];judged=missed=streak=longest=energy=0;
  $('markers').innerHTML='';$('combo').hidden=true;
  if(partOn()){
    const chart=SOLO_CHARTS[index][playerPart][level];partClock(chart);
    total=chart.length;return chart
  }
  if(!relayOn())return notes;
  scratch.reset(track(),index,level);
  parts=scratch.sections();
  const beat=period();
  phrases=[9,[64,70,78][index]].map(t=>{
    const start=track().phase+Math.round((t-track().phase)/beat)*beat;
    return {start,end:start+beat*8,notes:[]}
  });
  const events=notes.filter(n=>!parts.some(p=>n[0]+n[2]>=p.start-.4&&n[0]<=p.end+.82)
                      &&!phrases.some(p=>n[0]+n[2]>=p.start-1.24&&n[0]<=p.end+8*beat+.87));
  for(const p of phrases)for(let step=0;step<8;step++)events.push([p.start+step*beat,-1,0,0,step]);
  for(const p of [...parts,...phrases]){
    const mark=document.createElement('i');
    if(p.notes)mark.className='improv';
    mark.style.left=100*p.start/lengthSec()+'%';mark.style.width=100*(p.end-p.start)/lengthSec()+'%';$('markers').appendChild(mark)
  }
  total=events.length+scratch.stats().total;
  events.sort((a,b)=>a[0]-b[0]);buildShots(events);return events
}
function getResult(){
  const r=play.stats();if(!relayOn())return r;
  const d=scratch.stats(),perfect=r.perfect+d.perfect,good=r.good+d.good,miss=r.miss+d.miss;
  const count=perfect+good+miss,points=perfect+.6*good;
  if(count>judged){
    if(miss>missed)streak=0;
    else{
      const before=streak;streak+=count-judged;longest=Math.max(longest,streak);
      if(Math.floor(streak/12)>Math.floor(before/12)){energy=1.7;sound.crowd()}
    }
    judged=count;missed=miss
  }
  return {score:Math.round(1e6*points/total),accuracy:count?100*points/count:100,perfect,good,miss,combo:streak,maxCombo:longest}
}
function instruct(text){
  const coach=$('coach');if(coach.textContent!==text)coach.textContent=text;
  coach.hidden=!text
}
function updateConcert(t,running){
  const dj=scratching(t);
  if(relayOn()){
    scratch.draw(t,!running);
    loopTake(t,running);
  }
  const round=phrases.find(p=>t>=p.end-.05&&t<p.end+period()*8-.12);
  scratchCanvas.hidden=!dj;ui.deck.hidden=dj||!!round;
  if(running)sound.setMix(dj?.31:0);
  play.draw(t,!running);
  const r=getResult(),combo=$('combo');
  combo.hidden=!(relayOn()||partOn())||r.combo<2;
  if(!combo.hidden&&combo.dataset.n!==String(r.combo)){combo.dataset.n=r.combo;combo.innerHTML=r.combo+'<b>COMBO</b>'}
  $('coach').classList.toggle('short',t>=0);
  let hint='';
  if(partOn()){
    const wait=partGaps.find(g=>t>=g[0]&&t<g[1]);
    $('jumpPhrase').hidden=!wait||!running;
    if(wait)$('jumpPhrase').textContent='直达下段　'+Math.ceil(wait[2]-t)+' s  ›';
    if(t<partStart+2.27)hint='音符到左侧圆圈时按 D F J K，长音按住';
  }else if(t<-.08)hint=relayOn()?'外圈合拢时点乐手或按 D F J K，长音按住':'音符到线时按 D F J K，长条按住';
  else if(round&&!round.notes.length)hint='乐队示范';
  else if(!dj&&parts.some(p=>p.start-t<1.55&&t<p.start))hint='准备搓碟　←　→';
  instruct(hint);
  return r
}
document.querySelectorAll('.atmo').forEach((el,i)=>el.style.setProperty('--wall','url("'+ROOMS[i]+'")'));
const hits=[0,0,0,0,0],inputSources=new Map();
const read=(k,f)=>{try{return localStorage.getItem('br:'+k)??f}catch{return f}};
function save(k,v){try{localStorage.setItem('br:'+k,v)}catch{}}
let volume=Number(read('volume',.72)),delay=Number(read('delay',0)),level=Number(read('level',1));
let index=0,scroll=0,destination=0,drag=null,zoom=0,mode='menu',preview=false,quiet=false;
let started=0,frozen=0,lastTick=0,token=0,noticeId,stage,prevTime=0,previousScore='',resumeAt;
let previewClock=0;
let transitionFrom=0;
sound.setVolume(volume);
function notice(msg){
  clearTimeout(noticeId);$('notice').textContent=msg;$('notice').hidden=false;
  noticeId=setTimeout(()=>$('notice').hidden=true,3000)
}
try{stage=makeStage($('stage'))}catch(e){
  console.error(e);$('notice').hidden=false;$('notice').textContent='三维舞台需要 WebGL，请用 Chrome 或 Edge 开启图形加速。'
}
function format(sec){return Math.floor(sec/60)+':'+String(Math.floor(sec%60)).padStart(2,'0')}
const track=()=>TRACKS[index],lengthSec=()=>track().end-track().start;
const bestKey=()=>(partOn()?'part-'+playerPart+'-':relayOn()?'relay2-':'')+index+'-'+level;
function volumeIcon(){
  const active=preview&&!quiet&&volume>0;
  $('volumeBtn').querySelector('use').setAttribute('href',active?'#volume':'#mute');
  $('volumeBtn').title=active?'停止试听':'试听音乐';
  $('volumeBtn').setAttribute('aria-label',$('volumeBtn').title)
}
function audition(){
  if(quiet||mode!=='menu')return;
  preview=true;volumeIcon();
  previewClock=performance.now()/1000;
  sound.preview(index).catch(()=>{preview=false;volumeIcon();notice('请点右上角的声音按钮开启试听')})
}
function showSong(){
  $('song').textContent=track().name;
  if(partOn())choosePart(playerPart);
  if(focusLane>=0)$('focusPart').textContent='挑战'+namesShort[focusLane]+'　·　'+levels[level];
  $('tempo').textContent=track().bpm+' BPM';$('duration').textContent=format(Math.round(lengthSec()));
  document.documentElement.style.setProperty('--accent',theme[index]);
  document.querySelectorAll('.atmo').forEach((el,i)=>el.classList.toggle('active',i===index));
  [...$('dots').children].forEach((b,k)=>b.classList.toggle('sel',index===k));
  [...$('difficulties').children].forEach((b,k)=>{b.classList.toggle('sel',level===k);b.setAttribute('aria-pressed',k===level)});
  const best=Number(read(bestKey(),0));
  $('best').innerHTML=(best?'最佳 '+best.toLocaleString()+'　':'')+'乐手特写　'+['D','F','J','K','G'].map((k,i)=>'<button aria-label="'+musicians[i]+'特写" title="'+musicians[i]+'"><kbd>'+k+'</kbd></button>').join('');
  [...$('best').children].forEach((b,i)=>b.onclick=()=>focusOn(i));
}
function chooseStyle(key){
  watch=key==='watch';document.body.classList.toggle('watchSelected',watch);
  $('start').lastChild.textContent=watch?'观看现场':'开始演出';
  play=key==='classic'?classic:key==='solo'?challenge:relay;
  document.body.classList.toggle('soloSelected',partOn());$('partSelect').hidden=!partOn();
  if(partOn())choosePart(playerPart);
  for(const b of $('styles').children){
    b.classList.toggle('sel',b.dataset.style===key);
    b.setAttribute('aria-pressed',b.dataset.style===key)
  }
  $('story').textContent=partOn()?'选一位乐手　·　跟随分轨演奏　·　命中时突出声部':watch?'点击乐手切镜头　·　L 切换字幕　·　S 单听':relayOn()?'跟拍接力　·　即兴编曲　·　黑胶搓碟':'四轨下落　·　双押与长按';
  play.resize(innerWidth,innerHeight);showSong()
}
for(const b of $('styles').children)b.onclick=()=>{if(mode==='menu'){chooseStyle(b.dataset.style);if(!preview)audition()}};
function shift(step){
  if(mode!=='menu')return;
  if(focusLane>=0){focusOn((focusLane+step+5)%5);return}
  destination+=step;index=(destination%3+3)%3;showSong();audition();
  $('picker').animate([{opacity:.68,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:280})
}
TRACKS.forEach((song,k)=>{
  const b=document.createElement('button');b.title=song.name;b.setAttribute('aria-label',song.name);
  b.onclick=()=>shift((k-index+4)%3-1);$('dots').appendChild(b)
});
$('next').onclick=()=>shift(1);$('prev').onclick=()=>shift(-1);
[...$('difficulties').children].forEach((el,k)=>el.onclick=()=>{level=k;save('level',k);showSong();if(!preview)audition()});
$('volumeBtn').onclick=()=>{
  if(preview&&!quiet&&volume>0){quiet=true;preview=false;sound.stopPreview()}
  else{quiet=false;if(!volume){volume=.7;sound.setVolume(volume);save('volume',volume)}audition()}
  volumeIcon()
};
$('fullBtn').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{notice('请按 F11 切换全屏')}
};
const zone=$('stageZone');
zone.onpointerdown=e=>{
  if(drag||mode!=='menu'||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,at:performance.now(),base:scroll};
  zone.setPointerCapture(e.pointerId);
  if(!preview)audition()
};
zone.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(focusLane>=0)return;
  scroll=drag.base+Math.max(-1,Math.min(1,(drag.x-e.clientX)/(innerWidth*.44)))
};
zone.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=drag.x-e.clientX, speed=dx/Math.max(10,performance.now()-drag.at);
  drag=null;
  if(Math.abs(dx)>Math.min(75,innerWidth*.13)||Math.abs(speed)>.48&&Math.abs(dx)>16)shift(Math.sign(dx));
  else if(Math.abs(dx)<10){
    const player=stage?.performerAt(e.clientX,e.clientY)??-1;
    if(focusLane>=0)focusOn(player<0||focusLane===player?-1:player);
    else if(player>=0&&Math.abs(scroll-destination)<.09)focusOn(player);
    else if(e.clientX<innerWidth*.22)shift(-1);
    else if(e.clientX>innerWidth*.78)shift(1);
    else if(e.clientY>innerHeight*.18)enterStage()
  }
};
zone.onpointercancel=()=>{drag=null};
let lastWheel=-1000;
window.addEventListener('wheel',e=>{
  const now=performance.now(),v=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
  if(mode==='menu'&&now-lastWheel>460&&Math.abs(v)>12){shift(Math.sign(v));lastWheel=now}
},{passive:true});
function resize(){stage?.resize(innerWidth,innerHeight);play.resize(innerWidth,innerHeight);scratch.resize(innerWidth,innerHeight)}
window.addEventListener('resize',resize);resize();chooseStyle('relay');
function setMenu(show){
  ui.menu.classList.toggle('away',!show);ui.menu.inert=!show;ui.top.hidden=!show;
  document.body.classList.toggle('playing',!show)
}
function dismiss(){ui.overlay.hidden=true;ui.panel.innerHTML='';document.body.classList.remove('showEnded')}
function dialog(html){ui.panel.innerHTML=html;ui.overlay.hidden=false}
function settings(){
  if(mode!=='menu')return;
  mode='options';
  dialog('<h2>玩法与设置</h2><p>左右滑动选曲。点模型上的乐手可看特写，左右切人，按 Esc 回到全景。乐手接力中，外圈缩到唱片边缘时点亮起的乐手，或按 <kbd>D</kbd> 贝斯、<kbd>F</kbd> 鼓、<kbd>J</kbd> 主唱、<kbd>K</kbd> 键盘。长音按住，双押同时按。</p><p>金色段落可以即兴演奏，每拍任选一位乐手，八拍后自动回放。蓝色段落切换到搓碟，箭头进中圈时左右划动，或按 ← →。</p><p>声部挑战中，先选一位乐手。音符从右往左进入圆圈时按 D F J K，或点对应行。鼓手按鼓种，主唱按口型，其他乐手按音区。命中会突出所选乐手的原声。间奏可按 → 直达下段，按 C 锁定细节。</p><p>经典四轨中，音符到线时按对应键。看演出时按 D F J K G 切换乐手，W 回全景，A 开启自动导播。L 开关歌词字幕，S 单听当前声部，C 切换细节，R 循环八拍。拖动进度条可跳到任意片段。按空格或 Esc 暂停。</p><label for="gain">音量 <span id="value"></span></label><input id="gain" type="range" min="0" max="100"><label for="offset">打击校准 <span id="ms"></span></label><input id="offset" type="range" min="-250" max="250" step="5"><p>听到鼓点时音符已经越过判定线，可向右调。</p><button id="back" class="cta">完成</button>');
  $('gain').value=volume*100;$('offset').value=delay;
  function labels(){$('ms').textContent=(delay>0?'+':'')+delay+' ms';$('value').textContent=Math.round(volume*100)+'%'}
  $('gain').oninput=e=>{volume=+e.target.value/100;sound.setVolume(volume);save('volume',volume);volumeIcon();labels()};
  $('offset').oninput=e=>{delay=+e.target.value;save('delay',delay);labels()};
  $('back').onclick=()=>{dismiss();mode='menu'};labels()
}
$('settings').onclick=settings;
function releaseInputs(){inputSources.clear();play.releaseAll();hits.fill(0)}
function hideGame(){
  resetListening();$('jumpPhrase').hidden=true;
  ui.hud.hidden=ui.deck.hidden=scratchCanvas.hidden=$('viewbar').hidden=true;
  clearTimeout(viewTimer);touchView=null;
  document.body.classList.remove('watching','watchQuiet');
  $('countdown').textContent='';instruct('');caption(-1);energy=0;
}
function home(){
  token++;drag=null;dismiss();sound.stop();releaseInputs();
  hideGame();setMenu(true);mode='menu';showSong();audition()
}
function begin(){
  if(watch){
    parts=[];phrases=[];releaseInputs();planShow();frozen=0;zoom=1;mode='play';
    $('markers').innerHTML='';$('combo').hidden=true;ui.hud.hidden=false;
    $('songHud').innerHTML=track().name+'<small>LIVE　/　'+track().bpm+' BPM</small>';
    $('progress').style.width='0';$('viewbar').hidden=false;
    document.body.classList.add('watching');runListening();selectView(-2);sound.start(index,0);
    return
  }
  const notes=prepareNotes();
  if(partOn())play.reset(notes,playerPart,level,track().bpm,track().phase);else play.reset(notes);
  releaseInputs();lastTick=0;previousScore='';frozen=0;
  $('songHud').innerHTML=track().name+'<small>'+levels[level]+'　/　'+track().bpm+' BPM</small>';
  $('progress').style.width='0';ui.hud.hidden=false;ui.deck.hidden=false;
  if(partOn())$('songHud').innerHTML=track().name+'<small>'+musicians[playerPart]+'　/　'+levels[level]+'</small>';
  zoom=1;mode='play';sound.start(index,partOn()?partStart:-2.38);
  if(document.hidden)pause('background')
}
async function enterStage(){
  if(!['menu','result','paused'].includes(mode))return;
  const id=++token;
  if(focusLane>=0)focusOn(-1);
  drag=null;dismiss();hideGame();
  transitionFrom=zoom;mode='enter';setMenu(false);preview=false;sound.stop();started=performance.now();
  try{
    await sound.unlock();
    if(id!==token)return;
    if(partOn()){
      const ok=await sound.preparePart(index,playerPart);
      if(id!==token)return;
      if(!ok)notice('无法解码独立声部，本轮使用原声合奏');
    }
    mode='zoom'
  }catch(e){console.error(e);home();notice('音频加载失败，请用 Chrome 或 Edge 打开')}
}
$('start').onclick=enterStage;
function pause(reason){
  if(mode!=='play'&&mode!=='resuming')return;
  if(mode==='play')frozen=sound.pause();
  for(const p of phrases)for(const n of p.notes)if(n.time>frozen)n.queued=false;
  mode='paused';document.body.classList.remove('watchQuiet');releaseInputs();$('countdown').textContent='';
  const title=reason==='background'?'切到后台，已暂停计分':'演出暂停';
  dialog('<h2>'+title+'</h2><p>'+track().name+'　·　'+format(Math.max(0,frozen))+' / '+format(Math.round(lengthSec()))+'</p><button id="resume" class="cta">继续演出</button><div class="sub"><button id="retry">重新开始</button><button id="home">返回选曲</button></div>');
  $('resume').onclick=resume;$('retry').onclick=enterStage;$('home').onclick=home
}
function resume(){
  if(mode!=='paused')return;
  dismiss();mode='resuming';resumeAt=performance.now()+1500;lastTick=0;
  sound.unlock().catch(()=>pause())
}
$('pause').onclick=pause;
function finish(){
  if(watch){
    sound.stop();releaseInputs();mode='result';hideGame();
    dialog(showFilm.end(index));
    $('advance').onclick=()=>{index=(index+1)%3;scroll=++destination;zoom=0;showSong();enterStage()};
    $('retry').onclick=enterStage;$('home').onclick=home;return
  }
  const r=getResult(),grade=r.accuracy>=98?'S':r.accuracy>=90?'A':r.accuracy>=80?'B':r.accuracy>=65?'C':'D';
  const best=Number(read(bestKey(),0));if(r.score>best)save(bestKey(),r.score);
  sound.stop();releaseInputs();mode='result';hideGame();
  dialog('<h2>'+track().name+'</h2><p>'+(partOn()?musicians[playerPart]+'　·　':'')+levels[level]+'　·　'+(r.score>best?'刷新最佳成绩':'演出结束')+'</p><div id="resultScore"><b>'+grade+'</b>'+r.score.toLocaleString()+'</div>'+
    [['准确率',r.accuracy.toFixed(1)+'%'],['最高连击',r.maxCombo],...(relayOn()?[['即兴录制',phrases.reduce((v,p)=>v+p.notes.length,0)+' / 16'],['搓碟命中',(scratch.stats().perfect+scratch.stats().good)+' / '+scratch.stats().total]]:[]),['Perfect',r.perfect],['Good',r.good],['Miss',r.miss]].map(([k,v])=>'<div class="row">'+k+'<b>'+v+'</b></div>').join('')+
    '<button class="cta" id="advance">下一首　'+TRACKS[(index+1)%3].name+'</button><div class="sub"><button id="retry">再来一次</button><button id="home">返回选曲</button></div>');
  $('advance').onclick=()=>{destination++;index=(index+1)%3;scroll=destination;zoom=0;showSong();enterStage()};
  $('retry').onclick=enterStage;$('home').onclick=home
}
const chartTime=()=>sound.position()-delay/1000;
function strike(source,lane){
  if(mode!=='play'||lane<0||lane>3||inputSources.has(source))return;
  const old=[...inputSources.values()].includes(lane);
  inputSources.set(source,lane);
  if(old)return;
  soloInput=false;
  const scored=play.down(lane,chartTime());
  if(partOn()){
    if(scored){sound.partHit(lane,scored.hold,scored.velocity);hits[playerPart]=Math.max(hits[playerPart]||0,.15)}
  }else{hits[lane]=scored?1:.5;if(!soloInput)sound.hit(lane)}
}
function up(source){
  if(!inputSources.has(source))return;
  const lane=inputSources.get(source);inputSources.delete(source);
  if(mode==='play'&&![...inputSources.values()].includes(lane)){play.up(lane,chartTime());if(partOn())sound.partUp(lane)}
}
const codes=['KeyD','KeyF','KeyJ','KeyK'];
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
  const code=e.code,lane=codes.indexOf(code);
  if(mode==='options'){if(code==='Escape')$('back').click();return}
  if(code==='Space'||code==='Enter'||code.startsWith('Arrow'))e.preventDefault();
  if(mode==='menu'){
    if(lane>=0)focusOn(focusLane===lane?-1:lane);
    if(code==='KeyG')focusOn(focusLane===4?-1:4);
    if(code==='Escape')focusOn(-1);
    if(code==='ArrowLeft')shift(-1);if(code==='ArrowRight')shift(1);
    if(!watch&&(code==='ArrowUp'||code==='ArrowDown')){$('difficulties').children[(level+(code==='ArrowUp'?1:2))%3].click()}
    if(code==='Enter'||code==='Space')enterStage()
  }else if(mode==='paused'){
    if(['Escape','Space','Enter'].includes(code))resume()
  }else if(mode==='result'){if(code==='Escape')home();if(code==='Enter')enterStage()}
  else if(['zoom','enter'].includes(mode)&&code==='Escape')home();
  else if(['play','resuming'].includes(mode)){
    if(['Space','Escape'].includes(code))pause();
    if(watch){
      if(mode!=='play')return;
      if(lane>=0)selectView(lane);
      if(code==='KeyG')selectView(4);
      if(code==='ArrowLeft'||code==='ArrowRight')selectView(((view<0?(watchCamera(sound.position())?.lane??0):view)+(code==='ArrowLeft'?4:1))%5);
      if(code==='KeyL')showFilm.change();
      if(code==='KeyS')soloSwitch();
      if(code==='KeyC')closeSwitch();
      if(code==='KeyR')loopSwitch();
      if(code==='BracketLeft'||code==='BracketRight')goTime(sound.position()+(code==='BracketLeft'?-5:5));
      if(code==='KeyA')selectView(-2);if(code==='KeyW')selectView(-1);return
    }
    if(partOn()&&mode==='play'){
      if(code==='ArrowRight')skipPhrase();
      if(code==='KeyC'){partPeek=!partPeek;notice(partPeek?'已锁定细节机位':'已恢复自动取景')}
    }
    if(mode==='play'&&scratching(chartTime())){
      if(code==='ArrowLeft'||code==='ArrowRight')scratch.down(code==='ArrowLeft'?-1:1,chartTime());
    }else if(lane>=0)strike(code,lane)
  }
});
window.addEventListener('keyup',e=>up(e.code));
window.addEventListener('pointerdown',e=>{
  if(mode!=='play'||e.target.closest?.('button'))return;
  if(watch){touchView={id:e.pointerId,x:e.clientX,y:e.clientY};revealView();return}
  if(scratching(chartTime()))scratch.pointerDown(e.pointerId,e.clientX,e.clientY,chartTime());
  else{
    const lane=play.laneAt(e.clientX,e.clientY);
    strike(e.pointerId,lane<0&&relayOn()?(stage?.performerAt(e.clientX,e.clientY)??-1):lane)
  }
});
window.addEventListener('pointermove',e=>{
  if(watch&&mode==='play'){revealView();return}
  if(mode==='play'&&scratching(chartTime()))scratch.pointerMove(e.pointerId,e.clientX,e.clientY,chartTime())
});
window.addEventListener('pointerup',e=>{
  if(!watch||mode!=='play'||!touchView||touchView.id!==e.pointerId)return;
  const dx=e.clientX-touchView.x;touchView=null;
  if(Math.abs(dx)>42)selectView(((view<0?(watchCamera(sound.position())?.lane??0):view)+(dx<0?1:4))%5);
  else{const k=stage?.performerAt(e.clientX,e.clientY)??-1;if(k>=0)selectView(view===k?-1:k)}
});
for(const name of ['pointerup','pointercancel'])window.addEventListener(name,e=>{scratch.pointerUp(e.pointerId);up(e.pointerId)});
// The browser chrome or a neighbouring panel can take focus while the stage
// is still visible. Cancel stale inputs, but never stop the transport on blur.
function cancelGestures(){
  drag=null;touchView=null;scratch.cancelTouches();
  if(watch)dragTime=null;
  if(mode==='play'&&inputSources.size)releaseInputs()
}
window.addEventListener('blur',cancelGestures);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    cancelGestures();
    if(!watch)pause('background');
    if(preview)sound.stopPreview()
  }else if(mode==='menu'&&preview)audition()
});
function countdown(n){
  $('countdown').textContent=n>0?n:'';
  if(n>0&&lastTick!==n){sound.tick();lastTick=n}
}
function render(now){
  const dt=Math.min(.1,(now-prevTime)/1000),s=now/1000;prevTime=now;
  if(!drag)scroll+=(destination-scroll)*(1-Math.exp(-dt*11));
  if(mode==='enter'||mode==='zoom'){
    const u=Math.min(1,(now-started)/1550);zoom=transitionFrom+(1-transitionFrom)*u*u*(3-2*u);
    if(mode==='zoom'&&u===1)begin()
  }
  if(mode==='menu'||mode==='options')zoom+=(Number(focusLane>=0)-zoom)*(1-Math.exp(-dt*5.8));
  let clock=s-previewClock;
  if(mode==='resuming'){
    countdown(Math.ceil((resumeAt-now)/500));
    if(now>=resumeAt){sound.start(index,frozen);mode='play';revealView()}
  }
  if(mode==='play'||mode==='resuming'||mode==='paused'){
    const running=mode==='play';
    clock=running?sound.position():frozen;
    if(running)countdown(Math.ceil((partOn()?partStart+2.38-clock:-clock)/.8));
  }
  if(watch&&['play','paused','resuming'].includes(mode))clock=updateTransport(clock);
  const previewAt=sound.previewTime();
  const beats=(previewAt==null?clock-track().phase:previewAt-track().start-track().phase)*track().bpm/60;
  const pulse=.5+.5*Math.cos(beats*Math.PI*2);
  for(let j=0;j<hits.length;j++)hits[j]*=Math.exp(-dt*6.5);
  if(mode==='play')energy=Math.max(0,energy-dt*.82);
  if(stage){
    const shot=direction(clock-(watch?0:delay/1000));
    if(['play','paused','resuming'].includes(mode))caption(watch?(shot?.lane??-1):(shot?.echo&&shot.recorded?shot.lane:-1),!watch);
    const musicTime=['play','paused','resuming'].includes(mode)?(clock>=0?track().start+clock:null):sound.previewTime();
    const targets=stage.draw(s,index,scroll,zoom,pulse,hits,relayOn()||partOn()||focusLane>=0,energy,shot,musicTime,['play','paused','resuming'].includes(mode),watch,mode==='enter'||mode==='zoom');
    if(targets)relay.setTargets(targets)
  }
  if(['play','paused','resuming'].includes(mode)){
    const running=mode==='play';
    const r=watch?null:updateConcert(clock-delay/1000,running),sec=Math.max(0,clock);
    const spanEnd=partOn()?partEnd:lengthSec();
    const line=watch?format(sec)+'<small>/ '+format(Math.round(lengthSec()))+'</small>':String(r.score).padStart(7,'0')+'<small>'+r.accuracy.toFixed(1)+'%　·　'+format(sec)+' / '+format(Math.round(spanEnd))+'</small>';
    if(previousScore!==line){$('metrics').innerHTML=line;previousScore=line}
    $('progress').style.width=Math.min(100,100*sec/spanEnd)+'%';
    if(running&&dragTime==null&&clock>=(partOn()?partEnd:lengthSec()))finish()
  }
  requestAnimationFrame(render)
}
ui.deck.hidden=true;requestAnimationFrame(render);
