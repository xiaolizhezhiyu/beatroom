// Absolute playhead in seconds. One continuous timeline for all three sets.
// 'quiet' is also the idle posture in the menu, without a recording playing.
const readVocal=(()=>{
  const keys=['jaw','round','spread','seal','dental','tongue','drive','attack','mic','breath','air','active'];
  const quiet=Object.freeze(Object.fromEntries(keys.map(k=>[k,0])));
  return seconds=>{
    if(seconds==null||seconds<0||!Number.isFinite(seconds))return quiet;
    const f=Math.min(PHONES.length/12-1.001,seconds*100),i=Math.floor(f),u=f-i,out={};
    for(let j=0;j<12;j++){
      const n=12*i+j;
      out[keys[j]]=(PHONES[n]*(1-u)+PHONES[n+12]*u)/255;
    }
    return out
  }
})();
