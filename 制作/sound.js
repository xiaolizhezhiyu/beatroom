function createSound() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  const OfflineEngine = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const previews = new Map();
  let context, output, effects, noise;
  let recording, pendingDecode;
  let volume = .8;
  let audition = null, request = 0;
  let performanceVoice = null, origin = null, stoppedAt = 0;
  let deck, scratchVoice, applauseVoice, applause;
  const instrumentVoices = new Set();
  const vocalCuts = new Map();
  let lastStroke = -Infinity, lastDirection = 0, lastCrowd = -Infinity;

  function decode(engine) {
    if (recording) return Promise.resolve(recording);
    if (pendingDecode) return pendingDecode;
    const raw = atob(AUDIO_BASE64);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    pendingDecode = engine.decodeAudioData(bytes.buffer)
      .then(audio => {
        recording = audio;
        return audio;
      })
      .finally(() => { pendingDecode = null; });
    return pendingDecode;
  }

  // Pre-decode while browsing the stage. Only a gesture opens the audio device.
  if (OfflineEngine) {
    setTimeout(() => {
      if (context || recording || pendingDecode) return;
      try {
        decode(new OfflineEngine(2, 1, 44100)).catch(() => {});
      } catch (_) {
        // The live context can still decode on browsers without offline support.
      }
    }, 0);
  }

  async function unlock() {
    if (!context) {
      context = new AudioEngine({latencyHint: 'interactive'});
      output = context.createGain();
      output.gain.value = volume;
      output.connect(context.destination);
      effects = context.createGain();
      effects.gain.value = .68;
      effects.connect(output);
      noise = context.createBuffer(1, Math.ceil(context.sampleRate * .15), context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const ready = context.state === 'running' ? Promise.resolve() : context.resume();
    await Promise.all([ready, decode(context)]);
  }

  function voice(buffer, destination = output) {
    const source = context.createBufferSource();
    const amp = context.createGain();
    source.buffer = buffer;
    source.connect(amp);
    amp.connect(destination);
    source.onended = () => {
      source.disconnect();
      amp.disconnect();
    };
    return {source, gain: amp.gain};
  }

  function hold(gain, now) {
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
    else {
      const level = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(level, now);
    }
  }

  function release(voice, fade) {
    if (!voice) return;
    const {source, gain} = voice;
    const now = context.currentTime;
    hold(gain, now);
    gain.linearRampToValueAtTime(0, now + fade);
    source.stop(now + fade + .005);
  }

  // A spot microphone is decoded for one song only and shares the original
  // Web Audio transport. Moving between performers keeps the recording in time.
  const microphoneCache=new Map();
  let activeSpot=null,spotIndex=-1,spotTake=-1,spotVersion=0;
  function clearSpot(reset=true,seconds=.056){
    spotVersion++;
    const previous=activeSpot;
    activeSpot=null;
    if(previous){release(previous,seconds)}
    if(reset){spotIndex=spotTake=-1}
    if(deck&&context){
      const now=context.currentTime;
      hold(deck.dry.gain,now);deck.dry.gain.linearRampToValueAtTime(1,now+seconds)
    }
  }
  function microphone(song,lane){
    const k=song*5+lane;
    if(!microphoneCache.has(k)){
      const data=atob(SPOT_MIC[song][lane]),bytes=new Uint8Array(data.length);
      for(let j=0;j<data.length;j++)bytes[j]=data.charCodeAt(j);
      const decoder=OfflineEngine?new OfflineEngine(1,1,24000):context;
      const result=decoder.decodeAudioData(bytes.buffer).catch(err=>{microphoneCache.delete(k);throw err});
      if(microphoneCache.size>=3)microphoneCache.delete(microphoneCache.keys().next().value);
      microphoneCache.set(k,result)
    }
    return microphoneCache.get(k)
  }
  async function solo(song,lane){
    if(lane<0){clearSpot();return true}
    if(!context||lane>=5||song<0||song>=3)return false;
    closePart();
    const version=++spotVersion;
    spotIndex=lane;spotTake=song;
    if(!deck||origin===null)return true;
    const currentDeck=deck;
    let buffer;
    try{buffer=await microphone(song,lane)}catch(err){
      if(version===spotVersion)clearSpot();
      return false
    }
    if(version!==spotVersion||!deck||currentDeck!==deck||origin===null)return false;
    const now=context.currentTime,at=now+.015,offset=at-origin;
    if(offset<0||offset>=buffer.duration-.024)return false;
    const previous=activeSpot;
    const mic=voice(buffer),fade=.092;
    const vol=[1.16,1.01,.93,1.18,1.07][lane];
    mic.gain.setValueAtTime(0,at);mic.gain.linearRampToValueAtTime(vol,at+fade);
    mic.source.start(at,offset,Math.min(buffer.duration-offset,TRACKS[song].end-TRACKS[song].start-offset));
    if(previous)release(previous,fade+.015);
    activeSpot=mic;hold(deck.dry.gain,now);
    deck.dry.gain.linearRampToValueAtTime(0,at+fade);
    return true
  }
  function seek(song,t){
    if(!context||origin===null||!Number.isFinite(t))return;
    start(song,Math.max(0,Math.min(TRACKS[song].end-TRACKS[song].start-.03,t)))
  }
  function spotState(){
    return {lane:spotIndex,song:spotTake,active:!!activeSpot,started:origin!==null,clock:position(),cacheSize:microphoneCache.size}
  }


  // One phase-locked spot microphone for the entire take. Change its balance
  // without starting individual samples, altering tempo or replacing the band.
  let partRequest=0, partReady=null, partLive=null;
  function closePart(forget=true){
    if(forget){partRequest++;partReady=null}
    if(!partLive)return;
    const {mic,bus}=partLive;
    partLive=null;
    if(deck){
      const now=context.currentTime;
      hold(deck.input.gain,now);
      deck.input.gain.linearRampToValueAtTime(1,now+.014)
    }
    release(mic,.014);
    mic.source.addEventListener('ended',()=>bus.disconnect(),{once:true})
  }
  async function preparePart(song,lane){
    closePart();
    if(!context||!Number.isInteger(song)||!TRACKS[song]||!Number.isInteger(lane)||lane<0||lane>4)return false;
    clearSpot();
    const ticket=partRequest;
    try{
      const buffer=await microphone(song,lane);
      if(ticket!==partRequest||buffer.duration<TRACKS[song].end-TRACKS[song].start-.08)return false;
      partReady={song,lane,buffer};
      return true
    }catch{return false}
  }
  function startPart(song,when,offset,length,fade,outro){
    if(!partReady||partReady.song!==song){closePart();return}
    const {lane,buffer}=partReady;
    const duration=Math.min(length,buffer.duration-offset);
    if(duration<=0)return;
    // The mono Opus fold-down is ~sqrt(2) times the stereo centre. Retain
    // the side signal and part of the centre even when the player rests.
    const centre=.85*Math.SQRT1_2;
    const bed=-centre*[.62,.54,.53,.66,.64][lane];
    const top=centre*[.42,.29,.32,.84,.62][lane];
    const bus=context.createGain();
    bus.gain.value=bed;bus.connect(deck.input);
    // Reserve headroom for real vocal peaks and double stops.
    deck.input.gain.value=song===1&&lane===3?.775:.835;
    const mic=voice(buffer,bus);
    mic.gain.setValueAtTime(0,when);
    mic.gain.linearRampToValueAtTime(1,when+Math.min(fade,duration/3));
    mic.gain.setValueAtTime(1,when+duration-Math.min(outro,duration/3));
    mic.gain.linearRampToValueAtTime(0,when+duration);
    mic.source.start(when,offset,duration);
    partLive={mic,bus,bed,top,when,end:when+duration,keys:[null,null,null,null]}
  }
  function partEnvelope(){
    const {bus,bed,when,keys}=partLive;
    const now=Math.max(context.currentTime,when),gain=bus.gain;
    hold(gain,now);
    const voices=keys.filter(note=>note&&note.until>now);
    const release=[.155,.088,.163,.208,.176][partReady.lane];
    if(!voices.length){gain.linearRampToValueAtTime(bed,now+release);return}
    const peak=Math.max(...voices.map(n=>n.level)),until=Math.max(...voices.map(n=>n.until));
    const attack=Math.min(.012,.55*(until-now));
    gain.linearRampToValueAtTime(peak,now+attack);
    gain.setValueAtTime(peak,until);
    gain.linearRampToValueAtTime(bed,until+release)
  }
  function partHit(key,duration=0,velocity=1){
    if(!partLive||!Number.isInteger(key)||key<0||key>3)return false;
    const now=Math.max(context.currentTime,partLive.when);
    if(now>=partLive.end)return false;
    const power=Number.isFinite(velocity)?Math.max(0,Math.min(1,velocity)):1;
    const length=Number.isFinite(duration)?Math.max(0,duration):0;
    const tail=[.228,.167,.246,.282,.224][partReady.lane];
    partLive.keys[key]={long:length>0,until:now+Math.max(length,tail),level:partLive.top*(.48+.52*power)};
    partEnvelope();
    return true
  }
  function partUp(key){
    const note=partLive?.keys[key];
    // A tap keeps its transient. Releasing one key of a chord never mutes
    // the other finger, even if both started on the very same frame.
    if(!note?.long)return;
    note.long=false;
    const now=context.currentTime;
    if(note.until<=now)return;
    note.until=now;
    partEnvelope()
  }
  function partState(){
    const now=context?.currentTime??0;
    return {song:partReady?.song??-1,lane:partReady?.lane??-1,ready:!!partReady,
      active:!!partLive&&now<partLive.end,clock:position(),gain:partLive?.bus.gain.value??0,
      bed:partLive?.bed??0,keys:partLive?.keys.map(n=>!!n&&n.until>now)??[false,false,false,false]}
  }



  function previewBuffer(index) {
    if (previews.has(index)) return previews.get(index);
    const track = TRACKS[index];
    const beat = 60 / track.bpm;
    const rate = recording.sampleRate;
    const start = Math.round((track.start + (track.phase || 0) + beat * [48, 64, 56][index]) * rate);
    const length = Math.round(48 * beat * rate);
    const blend = Math.round(.065 * rate);
    const clip = context.createBuffer(recording.numberOfChannels, length, rate);
    for (let ch = 0; ch < recording.numberOfChannels; ch++) {
      const from = recording.getChannelData(ch);
      const data = clip.getChannelData(ch);
      data.set(from.subarray(start, start + length));
      // Splice the previous downbeat's lead-in into the tail of the loop.
      for (let n = 0; n < blend; n++) {
        const weight = .5 - .5 * Math.cos(Math.PI * n / (blend - 1));
        const k = length - blend + n;
        data[k] += weight * (from[start - blend + n] - data[k]);
      }
    }
    previews.set(index, clip);
    return clip;
  }

  async function preview(index) {
    if (origin !== null || !TRACKS[index]) return;
    const version = ++request;
    await unlock();
    if (version !== request || origin !== null || audition?.index === index) return;
    const next = voice(previewBuffer(index));
    next.index = index;
    next.source.loop = true;
    const now = context.currentTime;
    next.gain.setValueAtTime(0, now);
    next.gain.linearRampToValueAtTime(.65, now + .45);
    next.startedAt=now;next.source.start(now);
    release(audition, .48);
    audition = next;
  }

  function previewTime(){
    if(!audition||!context)return null;
    const song=TRACKS[audition.index],beat=60/song.bpm;
    return song.start+song.phase+beat*[48,64,56][audition.index]+(context.currentTime-audition.startedAt)%(48*beat)
  }
  function stopPreview() {
    request++;
    release(audition, .22);
    audition = null;
  }

  function start(index, relativeSeconds = 0) {
    stopPreview();
    resetDeck();
    if (relativeSeconds <= 0) vocalCuts.clear();
    const track = TRACKS[index];
    const now = context.currentTime;
    origin = now - relativeSeconds;
    const offset = track.start + Math.max(0, relativeSeconds);
    const length = Math.min(track.end, recording.duration) - offset;
    if (length <= 0) return;
    const when = Math.max(now, origin);
    const fade = Math.min(.012, length / 3);
    const outro = Math.min(.10, length / 3);
    deck = makeDeck(track);
    performanceVoice = voice(recording, deck.input);
    const {source, gain} = performanceVoice;
    gain.setValueAtTime(0, when);
    gain.linearRampToValueAtTime(.85, when + fade);
    gain.setValueAtTime(.85, when + length - outro);
    gain.linearRampToValueAtTime(0, when + length);
    source.start(when, offset, length);
    startPart(index,when,Math.max(0,relativeSeconds),length,fade,outro);
    if(spotIndex>=0&&spotTake===index&&relativeSeconds>=0)solo(index,spotIndex);
  }

  function position() {
    return origin === null ? stoppedAt : context.currentTime - origin;
  }

  function pause() {
    stoppedAt = position();
    origin = null;
    resetDeck();
    return stoppedAt;
  }

  function stop() {
    closePart();
    clearSpot();
    stopPreview();
    pause();
    vocalCuts.clear();
    stoppedAt = 0;
  }

  function setVolume(value) {
    if (!Number.isFinite(value)) return;
    volume = Math.max(0, Math.min(1, value));
    if (output) output.gain.setTargetAtTime(volume, context.currentTime, .012);
  }

  // The transport never changes speed. Scratches run on a second, very short voice.
  function makeDeck(track) {
    const input = context.createGain();
    const dry = context.createGain();
    const wet = context.createGain();
    const echo = context.createGain();
    const sweep = context.createBiquadFilter();
    const delay = context.createDelay(1);
    sweep.type = 'highpass';
    sweep.frequency.value = 60;
    sweep.Q.value = .25;
    delay.delayTime.value = 30 / track.bpm;
    wet.gain.value = echo.gain.value = 0;
    input.connect(dry).connect(output);
    input.connect(sweep).connect(wet).connect(output);
    sweep.connect(delay).connect(echo).connect(output);
    return {track, input, dry, wet, echo, sweep, mix: 0};
  }

  function setMix(value) {
    if (!deck || !Number.isFinite(value)) return;
    const amount = Math.max(0, Math.min(1, value));
    if (amount === deck.mix) return;
    deck.mix = amount;
    const now = context.currentTime;
    const {dry, wet, echo, sweep} = deck;
    dry.gain.setTargetAtTime(1 - .85 * amount, now, .025);
    wet.gain.setTargetAtTime(.78 * amount, now, .025);
    sweep.frequency.setTargetAtTime(60 + 285 * amount, now, .035);
    echo.gain.setTargetAtTime(.16 * amount, now, .032);
  }

  function endScratch() {
    if (!scratchVoice) return;
    release(scratchVoice, .018);
    scratchVoice = null;
    const now = context.currentTime;
    const gain = deck.input.gain;
    hold(gain, now);
    gain.linearRampToValueAtTime(1, now + .046);
  }

  function resetDeck() {
    closePart(false);
    clearSpot(false,.017);
    for (const note of instrumentVoices) {
      if (note.time >= context.currentTime) note.source.stop(context.currentTime);
      else release(note, .008);
    }
    instrumentVoices.clear();
    endScratch();
    release(applauseVoice, .025);
    release(performanceVoice, .014);
    if (deck) {
      // Mute any delay tail still queued for the previous song.
      deck.echo.gain.setTargetAtTime(0, context.currentTime, .007);
    }
    applauseVoice = performanceVoice = deck = null;
    lastStroke = lastCrowd = -Infinity;
    lastDirection = 0;
  }

  function scratch(direction, strength = 1) {
    if (!deck || !direction || !Number.isFinite(strength)) return false;
    const {track, input} = deck;
    const now = context.currentTime;
    const elapsed = now - origin;
    if (elapsed < 0 || elapsed >= track.end - track.start) return false;
    const sign = Math.sign(direction);
    if (now - lastStroke < (sign === lastDirection ? .088 : .035)) return false;
    lastStroke = now;
    lastDirection = sign;
    const amount = Math.max(0, Math.min(1, strength));
    const rate = recording.sampleRate;
    const length = Math.round(rate * (.18 + .06 * amount));
    const cursor = Math.round((track.start + elapsed) * rate);
    const first = Math.round(track.start * rate);
    const last = Math.min(Math.floor(track.end * rate), recording.length) - length;
    const offset = Math.max(first, Math.min(last, cursor - Math.round(length * .5)));
    const piece = context.createBuffer(recording.numberOfChannels, length, rate);
    for (let channel = 0; channel < piece.numberOfChannels; channel++) {
      const samples = piece.getChannelData(channel);
      recording.copyFromChannel(samples, channel, offset);
      if (sign < 0) samples.reverse();
    }
    release(scratchVoice, .011);
    const active = voice(piece);
    scratchVoice = active;
    const {source, gain} = active;
    const peak = 1.38 + amount * 1.08;
    const duration = length / rate / (.5 * (peak + .25 * .64 + .75 * .27)) * .96;
    source.playbackRate.setValueAtTime(.64, now);
    source.playbackRate.linearRampToValueAtTime(peak, now + duration * .25);
    source.playbackRate.linearRampToValueAtTime(.27, now + duration);
    const level = .30 + .23 * amount;
    gain.setValueAtTime(0, now);
    gain.linearRampToValueAtTime(level, now + .009);
    gain.setValueAtTime(level, now + duration * .57);
    gain.linearRampToValueAtTime(0, now + duration);
    const duck = input.gain;
    hold(duck, now);
    duck.linearRampToValueAtTime(1 - level, now + .009);
    duck.setValueAtTime(1 - level, now + duration * .57);
    duck.linearRampToValueAtTime(1, now + duration + .027);
    source.start(now);
    source.stop(now + duration + .002);
    source.addEventListener('ended', () => {
      if (scratchVoice === active) scratchVoice = null;
    });
    return true;
  }

  function makeApplause() {
    const rate = context.sampleRate;
    const clip = context.createBuffer(2, Math.round(rate * 1.17), rate);
    const left = clip.getChannelData(0), right = clip.getChannelData(1);
    for (let n = 0; n < 184; n++) {
      const t = Math.random();
      const start = Math.floor(t * rate);
      const level = (.24 + Math.random() * .76) * Math.min(1, t * 14, (1 - t) * 2);
      const pan = Math.random() * .82 + .09;
      const pitch = 2 * Math.PI * (820 + Math.random() * 1450) / rate;
      const decay = rate * (.009 + Math.random() * .014);
      let prior = 0, sample = 0;
      for (let i = 0; i < decay * 6; i++) {
        const burst = (Math.random() - .5) * level * Math.exp(-i / decay);
        const next = burst + 1.82 * Math.cos(pitch) * sample - .8281 * prior;
        prior = sample;
        sample = next;
        const clap = .22 * sample + burst;
        left[start + i] += clap * pan;
        right[start + i] += clap * (1 - pan);
      }
    }
    let max = .01;
    for (let i = 0; i < clip.length; i++) max = Math.max(max, Math.abs(left[i]), Math.abs(right[i]));
    for (let i = 0; i < clip.length; i++) { left[i] /= max; right[i] /= max; }
    return clip;
  }

  function crowd() {
    if (!deck || position() < 0 || context.currentTime - lastCrowd < 2) return;
    lastCrowd = context.currentTime;
    applause ||= makeApplause();
    applauseVoice = voice(applause, effects);
    applauseVoice.gain.value = .36;
    applauseVoice.source.start();
  }

  function envelope(node, duration, level) {
    const now = context.currentTime;
    const amp = context.createGain();
    node.connect(amp);
    amp.connect(effects);
    amp.gain.setValueAtTime(0, now);
    amp.gain.linearRampToValueAtTime(level, now + .002);
    amp.gain.exponentialRampToValueAtTime(.0001, now + duration);
  }

  function tone(from, to, duration, level) {
    const now = context.currentTime;
    const body = context.createOscillator();
    body.frequency.setValueAtTime(from, now);
    body.frequency.exponentialRampToValueAtTime(to, now + duration * .69);
    envelope(body, duration, level);
    body.start(now);
    body.stop(now + duration);
  }

  function tap(frequency, duration, level) {
    const attack = context.createBufferSource();
    attack.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = frequency;
    attack.connect(filter);
    envelope(filter, duration, level);
    attack.start(context.currentTime, 0, duration);
  }

  function hit(lane) {
    if (context?.state !== 'running') return;
    switch (lane) {
      case 0: tone(155, 48, .145, .56); tap(2200, .018, .10); break;
      case 1: tone(255, 146, .095, .25); tap(1500, .115, .30); break;
      case 2: tone(427, 296, .069, .26); tap(3200, .037, .14); break;
      case 3: tap(6800, .081, .32); tap(4000, .025, .13); break;
    }
  }

  function tick() {
    if (context?.state === 'running') tone(1020, 835, .065, .29);
  }

  function instrument(lane, index, beat = 0, echo = false, when = 0) {
    const track = TRACKS[index];
    if (!deck || track !== deck.track || !Number.isFinite(when) || !Number.isFinite(beat)) return false;
    const at = context.currentTime + Math.max(0, when);
    const step = ((Math.round(beat) % 8) + 8) % 8;
    const level = echo ? .64 : 1;
    const period = 60 / track.bpm;
    const root = [73.416, 73.416, 87.307][index];

    // Retain each scheduled source until it ends so a pause can cancel future notes.
    function play(source, duration, volume, attack, offset = 0, filter = null, delay = 0) {
      const time = at + delay;
      const amp = context.createGain();
      const gain = amp.gain;
      const note = {source, gain, time};
      instrumentVoices.add(note);
      source.onended = () => {
        instrumentVoices.delete(note);
        source.disconnect();
        if (filter) filter.disconnect();
        amp.disconnect();
      };
      if (filter) source.connect(filter).connect(amp);
      else source.connect(amp);
      amp.connect(effects);
      gain.setValueAtTime(0, time);
      gain.linearRampToValueAtTime(volume * level, time + attack);
      gain.exponentialRampToValueAtTime(volume * level * .22, time + duration * .59);
      gain.exponentialRampToValueAtTime(.0001, time + duration);
      if (source.buffer) source.start(time, offset);
      else source.start(time);
      source.stop(time + duration + .002);
    }

    function oscillator(frequency, startRatio, glide, duration, volume, type = 'sine', delay = 0) {
      const node = context.createOscillator();
      node.type = type;
      node.frequency.setValueAtTime(frequency * startRatio, at + delay);
      node.frequency.exponentialRampToValueAtTime(frequency, at + delay + glide);
      play(node, duration, volume, .004, 0, null, delay);
    }

    if (lane === 0) {
      const bass = root * 2 ** ([0, 0, 7, 0, 0, 12, 7, 5][step] / 12);
      oscillator(bass, 1.14, .033, period * 1.16, .49, 'triangle');
      oscillator(bass * 2, 1.07, .019, period * .57, .22);
      oscillator(bass / 2, 1.13, .07, period, .24);
    } else if (lane === 1) {
      // A tight kick with a brief double clap and brushed snare top.
      oscillator(58, 3.9, .055, .19, .57);
      oscillator(174, 1.58, .034, .115, .22);
      for (const delay of [0, .016]) {
        const body = context.createBufferSource();
        body.buffer = noise;
        const snare = context.createBiquadFilter();
        snare.type = 'highpass';
        snare.frequency.value = delay ? 3300 : 930;
        play(body, delay ? .115 : .068, delay ? .25 : .39, .001, delay, snare, delay);
      }
    } else if (lane === 2) {
      // Replay the identical captured phrase on the answer bar, including after a pause.
      const key = index * 8 + step;
      const playhead = track.start + at - origin;
      if (!echo || !vocalCuts.has(key)) {
        vocalCuts.set(key, Math.max(track.start, Math.min(playhead - .092, track.end - .48)));
      }
      const offset = vocalCuts.get(key);
      const ratio = [1.19, 1.33, 1.19, 1.5, 1.19, 1.33, 1.50, 1.12][step];
      for (const delay of [0, period * .45]) {
        const slice = context.createBufferSource();
        slice.buffer = recording;
        slice.playbackRate.value = ratio;
        const focus = context.createBiquadFilter();
        focus.type = 'bandpass';
        focus.frequency.value = 1530;
        focus.Q.value = .45;
        play(slice, period * .73, delay ? .32 : .88, .008, offset, focus, delay);
      }
    } else if (lane === 3) {
      // Bell-like tine attack followed by a gently detuned electric-piano chord.
      const degrees = index === 2 ? [0, 4, 7, 14] : [0, 3, 7, 10];
      degrees.forEach((degree, j) => {
        const hz = root * 4 * 2 ** (degree / 12);
        oscillator(hz, 1.003, .05, period * 2.3, .15, 'sine', j * .008);
        oscillator(hz * 2.01, 1, .01, .19, .048, 'sine', j * .008);
      });
    } else return false;
    return true;
  }

  return {preparePart,partHit,partUp,partState,solo,seek,spotState,unlock, preview, previewTime, stopPreview, start, pause, position, stop, setVolume, hit, tick,
          scratch, endScratch, crowd, setMix, instrument};
}
