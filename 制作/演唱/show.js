// Credits, captions and the little illustrations all use the audio playhead.
// No cue timers survive a seek, track change, loop, or manual pause.
const showFilm=(()=>{
  const el=id=>document.getElementById(id);
  const layer=el('showFilm'),card=el('showCard'),line=el('lyricLine'),word=el('lyricText'),toggle=el('lyricSwitch');
  const clamp=n=>Math.min(1,Math.max(0,n));
  const ease=n=>{n=clamp(n);return n*n*(3-2*n)};
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const tag=['#ff805b','#76ddff','#ffc75b'];
  let song=-1,current=null,enabled=true,lastPhase='',signature='';
  try{enabled=localStorage.getItem('br:lyrics')!=='off'}catch{}
  const cab=`<svg class="cab" viewBox="0 0 156 44" aria-hidden="true">
   <g stroke="#fff4ce" fill="none" stroke-width="2.5" stroke-linecap="round"><path d="M4 23H32m-17 9h10m-2-18h23"/></g>
   <g fill="#17332f"><circle cx="56" cy="34" r="9"/><circle cx="117" cy="34" r="9"/></g>
   <path d="M36 16h24l11-12h31l15 12 16 3q6 1 6 7v8h-13a10 10 0 00-19 0H66a10 10 0 00-20 0H34V18Z" fill="#68d5ae"/>
   <path fill="#174e52" d="M66 16l8-10h11v10zm23-10h12l11 10H89Z"/>
   <path d="M36 24h100" stroke="#ffe9a3" stroke-width="4"/><path d="M80 3h13" stroke="#ffbe46" stroke-width="5"/>
   <path fill="#ff674c" d="M34 20h7v7h-7z"/><path fill="#fff6b5" d="M131 21h8v6h-8z"/>
   <g fill="#e0e7d2"><circle cx="56" cy="34" r="4"/><circle cx="117" cy="34" r="4"/></g>
   <path d="M144 22l9-3m-10 8l9 2" stroke="#ffdf71" stroke-width="2.5" stroke-linecap="round"/></svg>`;
  const water=`<svg class="splash" viewBox="0 0 98 75" aria-hidden="true">
    <ellipse cx="51" cy="65" rx="35" ry="5" fill="#2393bf"/><ellipse cx="51" cy="64" rx="26" ry="2.7" fill="#0c405e"/>
    <path fill="#61d6f3" d="M24 63C26 51 7 50 10 41c4-10 19 2 23 10 2-18-23-37-10-43 12-6 18 26 21 32 4 8 5-5 13-14 11-12 19 0 10 9-8 10-10 16-5 15 11-12 26-10 25-3 0 8-17 5-18 16Q48 68 24 63Z"/>
    <g fill="#cbfaff"><path d="M26 13q7 3 9 18l-5-8Z"/><ellipse cx="63" cy="29" rx="3" ry="4"/><path d="M18 42q6 3 8 9l-9-6Z"/></g>
    <g fill="#72e7ff"><ellipse cx="5" cy="23" rx="4" ry="6" transform="rotate(-39 5 23)"/><circle cx="50" cy="10" r="4"/><ellipse cx="85" cy="18" rx="4.5" ry="8" transform="rotate(38 85 18)"/><circle cx="93" cy="36" r="3"/></g></svg>`;
  const sprout=`<svg class="bloom" viewBox="0 0 84 145" aria-hidden="true">
    <path d="M38 141Q26 77 44 42" stroke="#91b96a" fill="none" stroke-width="5"/>
    <path d="M34 98Q5 101 3 72q28 2 31 26" fill="#8bbc68"/><path d="M34 117q8-32 38-28-5 28-38 28" fill="#669749"/>
    <path d="M34 98l-22-18m22 37 27-21" stroke="#b5d784" stroke-width="2"/>
    <g class="petals">${Array.from({length:15},(_,i)=>'<ellipse cx="44" cy="16" rx="6.4" ry="16" transform="rotate('+(24*i)+' 44 40)" fill="'+['#ffca36','#ffe472','#ffad2b'][i%3]+'"/>').join('')}
      <circle cx="44" cy="40" r="17" fill="#874729"/><circle cx="44" cy="40" r="12" fill="#4c291e"/>
      <path d="M37 38h2m7 6h2m-7 2h1m5-12h2m-7-1h1m7 6h2" stroke="#cf8e42" stroke-width="3" stroke-linecap="round"/></g></svg>`;
  const titles=['<strong>谭</strong><b>SIR</b>'+cab,'下水道蚂蚁'+water,sprout+'数钱的女孩'];
  function stamp(i){
    return '<div class="sessionMark"><div class="trackArt art'+i+'">'+titles[i]+'</div><div class="artistLine"><i></i>连麻 Swimming <span>热单间 LIVE</span></div></div>'
  }
  function setFlag(){
    toggle.setAttribute('aria-pressed',String(enabled));toggle.classList.toggle('sel',enabled);
    toggle.title=(enabled?'关闭':'开启')+'字幕  L';
    toggle.setAttribute('aria-label',enabled?'关闭字幕':'开启字幕')
  }
  function change(){
    if(!watch||mode!=='play')return;
    enabled=!enabled;save('lyrics',enabled?'on':'off');setFlag();revealView();
    current=null;line.hidden=true
  }
  toggle.onclick=change;setFlag();
  function reset(){
    song=-1;current=null;lastPhase='';signature='';
    layer.hidden=true;line.hidden=true;card.hidden=true;word.textContent='';
    document.body.classList.remove('hasTitle','hasWords','showEnded')
  }
  function start(i){
    reset();song=i;layer.hidden=false;layer.style.setProperty('--ink',tag[i]);
    card.innerHTML=stamp(i);card.dataset.song=i;
    el('endRoster').innerHTML='<div class="stageHeading">现场乐队 <span>ON STAGE</span></div>'+
     ['主唱','贝斯手','鼓手','键盘手','吉他手'].map((n,k)=>'<div><em>'+['VOCALS','BASS','DRUMS','KEYS','GUITAR'][k]+'</em><b>'+n+'</b></div>').join('');
  }
  function find(i,ms){
    const rows=SHOW_CUES[i];let a=0,b=rows.length;
    while(a<b){const k=(a+b)>>1;if(rows[k][0]<=ms)a=k+1;else b=k}
    if(!a)return null;
    const prev=rows[a-1];
    // Bridge a single missing reference frame, but preserve all musical rests.
    return ms<prev[1]||(a<rows.length&&rows[a][0]-prev[1]<=40)?prev:null
  }
  function sizeLine(){
    if(line.hidden)return;
    const shape=innerWidth+'x'+innerHeight+'|'+word.textContent;
    if(shape===signature)return;
    signature=shape;
    const width=innerWidth*.867-28;
    const base=Math.max(18,Math.min(52,innerHeight*.0405,innerWidth*.043));
    word.style.fontSize=base+'px';
    word.style.whiteSpace='nowrap';
    const natural=word.offsetWidth;
    const min=Math.min(base,Math.max(15,innerWidth*.016));
    if(natural>width){
      const fit=Math.max(min,base*width/(natural+2));
      word.style.fontSize=fit+'px';
      if(word.offsetWidth>width){word.style.whiteSpace='normal';word.style.maxWidth=width+'px'}
    }
  }
  function render(t){
    if(song!==index)start(index);
    const ms=Math.round(t*1000),list=SHOW_CUES[index];
    const openUntil=Math.min(6.35,list[0][0]/1000-.22);
    const closeAt=Math.max(list.at(-1)[1]/1000+.12,lengthSec()-[4.15,4.2,6.7][index]);
    const ph=t>=closeAt?'closing':t<openUntil?'opening':'verse';
    const q=enabled?find(song,ms):null;
    if(ph!==lastPhase){
      lastPhase=ph;layer.dataset.phase=ph;card.hidden=ph==='verse';
      document.body.classList.toggle('hasTitle',!card.hidden)
    }
    if(!card.hidden){
      const closing=ph==='closing',u=closing?t-closeAt:t;
      const k=ease((u-(closing?0:.14))/.55)*(closing?1:ease((openUntil-t)/.48));
      card.style.opacity=k;
      card.style.transform=reduce.matches?'none':'translate3d('+((1-k)*-26)+'px,'+((1-k)*8)+'px,0)';
      const alpha=closing?ease(u/.65):0;
      layer.style.setProperty('--shade',alpha);
      if(!reduce.matches){
        const icon=card.querySelector('svg');
        if(index===0)icon.style.transform='translate('+(-92*(1-ease(u/1.24)))+'%,'+(-1.5+1.5*Math.cos(u*9))+'px)';
        if(index===1)icon.style.transform='scale('+(.1+.9*ease((u-.17)/.5))+','+(.14+ease((u-.2)/.43)*(.86+.10*Math.sin(5.3*u)))+')';
        if(index===2)icon.style.transform='rotate('+(-15*(1-ease(u/.8))+3*Math.sin(u*2.3))+'deg)'
      }
    }
    if(q!==current||line.hidden===!!q){
      current=q;line.hidden=!q;word.textContent=q?q[2]:'';
      document.body.classList.toggle('hasWords',!!q);signature=''
    }
    if(q){
      sizeLine();
      const x=ease((ms-q[0])/135);
      line.style.setProperty('--entry',reduce.matches?1:x);
      line.style.setProperty('--sung',clamp((ms-q[0])/(q[1]-q[0])));
      const speech=readVocal(t+track().start);
      line.style.setProperty('--voice',reduce.matches?.6:Math.min(1,speech.drive*.8+speech.jaw*.35))
    }
  }
  function end(i){
    document.body.classList.add('showEnded');
    return '<div class="endPlate" style="--ink:'+tag[i]+'">'+stamp(i)+'<div class="endRule"></div><div class="endOptions"><button id="advance" class="cta">下一首　'+TRACKS[(i+1)%3].name+'　›</button><div class="sub"><button id="retry">再看一次</button><button id="home">返回选曲</button></div></div></div>'
  }
  if(document.fonts)document.fonts.addEventListener('loadingdone',()=>{signature=''});
  return {start,render,reset,change,end,find}
})();
