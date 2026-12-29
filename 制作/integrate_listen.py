from pathlib import Path
src=Path(__file__).resolve().parent
def integrate(m):
    def change(a,b):
        nonlocal m
        if m.count(a)!=1:raise ValueError(('listen',a,m.count(a)))
        m=m.replace(a,b,1)
    change('function revealView(){',(src/'watch.part').read_text('utf-8-sig')+'\nfunction revealView(){')
    change("  view=k;\n  for(const b", """  const previous=view;
  view=k;
  if(view<0){soloOn=false;viewDetail=false}
  if(watch&&mode==='play'&&previous!==view)hearView();
  updateListening();
  for(const b""")
    change("if(watch&&['play','paused','resuming'].includes(mode))return watchCamera(t);","""if(watch&&['play','paused','resuming'].includes(mode)){
    const frame=watchCamera(t);
    if(frame&&view>=0&&viewDetail)frame.mode=view===2?'close':'detail';
    return frame
  }""")
    change("    document.body.classList.add('watching');selectView(-2);sound.start(index,0);", "    document.body.classList.add('watching');runListening();selectView(-2);sound.start(index,0);")
    change("function hideGame(){","function hideGame(){\n  resetListening();")
    change("  const previewAt=sound.previewTime();","  if(watch&&['play','paused','resuming'].includes(mode))clock=updateTransport(clock);\n  const previewAt=sound.previewTime();")
    change("      if(code==='KeyA')selectView(-2);","""      if(code==='KeyL')showFilm.change();
      if(code==='KeyS')soloSwitch();
      if(code==='KeyC')closeSwitch();
      if(code==='KeyR')loopSwitch();
      if(code==='BracketLeft'||code==='BracketRight')goTime(sound.position()+(code==='BracketLeft'?-5:5));
      if(code==='KeyA')selectView(-2);""")
    change("['D','F','J','K'].map((k,i)=>'<button aria-label=", "['D','F','J','K','G'].map((k,i)=>'<button aria-label=")
    change('看演出时按 D F J K 切换乐手，W 回全景，A 开启自动导播。','看演出时按 D F J K G 切换乐手，W 回全景，A 开启自动导播。S 单听当前声部，C 切换细节，R 循环八拍。拖动进度条可跳到任意片段。')
    change('自动导播　·　点击乐手切换机位','点击乐手切镜头　·　L 切换字幕　·　S 单听')
    change('S 单听当前声部，','L 开关歌词字幕，S 单听当前声部，')
    change("if(running&&clock>=lengthSec())finish()","if(running&&dragTime==null&&clock>=lengthSec())finish()")
    snd=(src/'角色工程/sound.base').read_text('utf-8-sig')
    def audio(a,b):
        nonlocal snd
        if snd.count(a)!=1:raise ValueError(('sound',a,snd.count(a)))
        snd=snd.replace(a,b,1)
    audio('  function previewBuffer(index) {',(src/'spot.part').read_text('utf-8-sig')+'\n  function previewBuffer(index) {')
    audio('    source.start(when, offset, length);','    source.start(when, offset, length);\n    if(spotIndex>=0&&spotTake===index&&relativeSeconds>=0)solo(index,spotIndex);')
    audio('  function resetDeck() {','  function resetDeck() {\n    clearSpot(false,.017);')
    audio('  function stop() {\n    stopPreview();','  function stop() {\n    clearSpot();\n    stopPreview();')
    audio('  return {unlock, preview, previewTime,','  return {solo,seek,spotState,unlock, preview, previewTime,')
    return m,snd
