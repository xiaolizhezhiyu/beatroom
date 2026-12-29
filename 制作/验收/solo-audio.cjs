// Run with playwright-core in NODE_PATH. A disposable test page loads
// the same decoded audio and faders as the game, with two extra probe taps.
const {chromium}=require('playwright-core'),path=require('node:path'),fs=require('node:fs'),
  os=require('node:os'),{pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const read=(name,kind='utf8')=>fs.readFileSync(path.join(root,name),kind);
const py="from pathlib import Path;import sys;sys.path.insert(0,'制作');from integrate_audio import integrate;print(integrate(Path('制作/sound.js').read_text('utf-8-sig')))";
let snd=execFileSync('python',['-X','utf8','-c',py],{cwd:root,encoding:'utf8'}).replace(/\r\n/g,'\n');
function probe(take,rate,sec){
  const live=context,oldOut=output;
  const offline=new OfflineEngine(2,rate,rate);
  context=offline;output=context.createGain();output.connect(context.destination);
  start(take,sec);
  const {top,bed}=partLive;const buf=partReady.buffer;
  partHit(0,.5,1);
  // Subtract an equally scaled copy of the stereo master from the output
  // to isolate the waveform contributed by the real challenge fader.
  output.disconnect();
  const sum=offline.createChannelMerger(2);sum.connect(offline.destination);
  output.connect(sum,0,0);
  const ref=offline.createBufferSource(),amp=offline.createGain();ref.buffer=recording;
  amp.gain.value=.85*deck.input.gain.value;
  ref.connect(amp).connect(sum,0,1);ref.start(0,TRACKS[take].start+sec,1);
  partLive=deck=performanceVoice=origin=null;
  context=live;output=oldOut;
  return offline.startRendering().then(out=>{
    const hot=out.getChannelData(0),ref=out.getChannelData(1),stem=buf.getChannelData(0);
    const ratio=(t0,t1)=>{
      let dot=0,base=0,energy=0;
      for(let j=Math.round(t0*rate);j<Math.round(t1*rate);j+=2){
        const w=stem[Math.round((sec+j/rate)*buf.sampleRate)];
        const d=hot[j]-ref[j];dot+=w*d;base+=w*w;energy+=d*d
      }
      return [+(dot/base).toFixed(4),+(dot/Math.sqrt(energy*base)).toFixed(4)]
    };
    return {top,bed,hot:ratio(.07,.45),bedLevel:ratio(.73,.94)}
  })
}
snd=snd.replace('  return {preparePart,',probe.toString()+'\n  return {testMaster:()=>recording,testStem:microphone,probe,preparePart,');
const spots=Array.from({length:3},(_,s)=>Array.from({length:5},(_,k)=>read('资源/spot/'+s+'-'+k+'.ogg','base64')));
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'br-mix-test-')),target=path.join(folder,'index.html');
fs.writeFileSync(target,'<!DOCTYPE html><meta charset=utf-8><script>'+read('资源/charts.js')+'\nconst AUDIO_BASE64="'+read('资源/live.m4a','base64')+'";const SPOT_MIC='+JSON.stringify(spots)+';\n'+snd+'\nconst sound=createSound();</script>');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
  try{
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(target).href);
    await page.evaluate(()=>sound.unlock());
    const result=await page.evaluate(async()=>{
      const assert=(v,why)=>{if(!v)throw Error(why)};
      const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
      const rec=[],alignment=[],master=sound.testMaster(),rate=48000;
      for(let song=0;song<3;song++){
        const at=[45.75,69.33,77.91][song];
        const offline=new OfflineAudioContext(2,3*rate,rate),channels=offline.createChannelMerger(2);
        channels.connect(offline.destination);
        const connect=(buffer,ch,offset)=>{
          const source=offline.createBufferSource();source.buffer=buffer;source.connect(channels,0,ch);source.start(0,offset)
        };
        connect(master,0,TRACKS[song].start+at);
        for(let lane=0;lane<5;lane++){
          const id=song+'/'+lane;
          assert(await sound.preparePart(song,lane),'prepare '+id);
          const mic=await sound.testStem(song,lane);
          assert(Math.abs(mic.duration-(TRACKS[song].end-TRACKS[song].start))<.002,'duration '+id);
          connect(mic,1,at);
          const mix=await sound.probe(song,rate,at);
          assert(mix.hot[0]>.1&&mix.hot[1]>.94&&mix.bedLevel[0]<-.18&&mix.bedLevel[1]<-.94,'rendered gain '+id+' '+JSON.stringify(mix));
          sound.start(song,at);
          await wait(30);
          let s=sound.partState();
          assert(s.active&&s.ready&&s.song===song&&s.lane===lane&&s.gain<-.2,'start '+id+' '+JSON.stringify(s));
          assert(sound.partHit(0,1,.95),'hit '+id);
          sound.partHit(1,.9,.67);sound.partUp(0);await wait(45);s=sound.partState();
          assert(s.keys[1]&&!s.keys[0]&&s.gain>.08,'chord '+id+' '+JSON.stringify(s));
          sound.partUp(1);
          if(lane===0){
            await wait(260);s=sound.partState();assert(Math.abs(s.gain-s.bed)<.002,'release');
            sound.partHit(2,0,.83);sound.partUp(2);await wait(44);
            assert(sound.partState().gain>.08,'tap transient');
            const t=sound.pause();s=sound.partState();
            assert(s.ready&&!s.active&&s.clock===t&&s.keys.every(k=>!k),'pause');
            sound.start(song,t);await wait(44);s=sound.partState();
            assert(s.active&&s.clock>=t&&s.gain<-.21,'resume');
            sound.seek(song,at+.35);await wait(35);s=sound.partState();
            assert(s.active&&s.clock>=at+.35&&s.clock<at+1.5,'seek');
          }
          sound.stop();assert(!sound.partState().ready&&!sound.partState().active&&!sound.spotState().active,'stop '+id);
          rec.push([song,lane,mix.hot,mix.bedLevel]);
        }
        const sampled=await offline.startRendering(),masterData=sampled.getChannelData(0),stems=sampled.getChannelData(1);
        let best=-1,lagFrames=-1;
        for(let lag=-2400;lag<=2400;lag++){
          let cross=0,mm=0,ss=0;
          for(let i=2400;i<masterData.length-2400;i+=32){
            const a=masterData[i],b=stems[i+lag];cross+=a*b;mm+=a*a;ss+=b*b
          }
          const corr=cross/Math.sqrt(mm*ss);
          if(corr>best){best=corr;lagFrames=lag}
        }
        assert(Math.abs(lagFrames)<2&&best>.95,'sync '+song+' '+lagFrames+' '+best);
        alignment.push({song,at,lagFrames,correlation:+best.toFixed(4)});
      }
      const stale=sound.preparePart(0,0);sound.stop();assert(!await stale&&!sound.partState().ready,'stale prepare');
      assert(await sound.preparePart(2,2),'negative start');
      sound.start(2,-.175);assert(sound.position()<0,'count-in');await wait(250);
      assert(sound.partState().active&&sound.position()>0,'count-in start');
      assert(await sound.solo(2,2),'watch switch');
      assert(sound.spotState().active&&!sound.partState().ready&&!sound.partState().active,'watch isolated');
      sound.stop();sound.start(0,12);
      assert(!sound.partState().active&&!sound.spotState().active&&!sound.partHit(2,1,.85),'regular start');
      sound.stop();
      return {masterRate:master.sampleRate,transportRate:rate,alignment,gain:[...rec],ok:true};
    });
    if(errors.length)throw Error(JSON.stringify(errors));
    console.log(JSON.stringify(result));
  }finally{await browser.close();fs.unlinkSync(target);fs.rmdirSync(folder)}
})().catch(e=>{console.error(e);process.exitCode=1});

