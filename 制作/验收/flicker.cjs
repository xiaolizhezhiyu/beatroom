// Node.js + Chrome + playwright-core. Run from any directory.
const os=require('node:os'),crypto=require('node:crypto');
const {chromium}=require(require.resolve('playwright-core',{paths:[__dirname,process.cwd(),require('node:path').join(os.tmpdir(),'heat-game-test')]})),path=require('path'),{pathToFileURL}=require('url'),fs=require('fs');
const here=file=>path.resolve(__dirname,file);
const opts=process.argv.slice(2);
const option=(flag,fallback)=>opts.includes(flag)?opts[opts.indexOf(flag)+1]:fallback;
const delay=Number(option('--delay',19));
if(!Number.isFinite(delay)||delay<0)throw Error('Invalid delay');
const labels=['自动导播 A','自动导播 B','全景','鼓手','主唱','键盘','自动跟拍','吉他特写'];
const save=(file,data)=>fs.writeFileSync(here(file),JSON.stringify(data,null,2)+'\n','utf8');
(async()=>{if(opts.includes('--report-only'))return report(JSON.parse(fs.readFileSync(here('flicker-new.json'),'utf8')));
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required']});
 try{
 const page=await browser.newPage({viewport:{width:800,height:450}});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.text().startsWith('sampled'))console.log(m.text());if(m.type()==='error')errors.push(m.text().slice(0,320))});
 await page.addInitScript(()=>{let seed=30997;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};window.requestAnimationFrame=()=>0});
 const old=opts.includes('--old');
 const version=old?'old-rerun':'new';
 const file=path.resolve(option(old?'--old':'--new',here('../../BEATROOM · 热单间.html')));
 const digest=()=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
 const sha256=digest();
 await page.goto(pathToFileURL(file).href);
 const stats=await page.evaluate(async ({old,delay})=>{
 await new Promise(r=>setTimeout(r,650));
 const canvas=document.createElement('canvas');canvas.width=144;canvas.height=81;
 const pen=canvas.getContext('2d',{willReadFrequently:true});
 const result=[];
 for(const [i,start,duration,cam] of [[0,45.1,8.64,-2],[0,7.02,5.91,-2],[1,5,6.4,-1],[0,61,4.8,1],[0,102,4.76,2],[2,86,4.76,3],[0,33.55,2.8,-2],[2,49.12,2.35,4]].slice(0,old?6:8)){
  mode='play';watch=true;index=destination=scroll=i;view=cam;planShow();
  let y0=null,mean0=0,mean1=0,blink=[],contrast=[],deltas=[],spikes=[],edits=[];
  const trace=[],shots=[],flashes=[];
  const round=x=>+x.toFixed(4);
  let previousShot=null,wasStep=0;
  for(let k=-32;k<duration*30;k++){
    const tm=start+k/30,song=TRACKS[i],b=(tm-song.phase)*song.bpm/60,pulse=Math.exp(-5*(b-Math.floor(b)));
    if(delay>0)await new Promise(r=>setTimeout(r,delay));
    const shot=watchCamera(tm);
    if(cam===4)shot.mode='detail';
    stage.draw(20+result.length*211+tm,i,i,1,pulse,[0,0,0,0],true,0,shot,tm+song.start,true,true);
    if(k<0)continue;
    pen.fillStyle='#110e16';pen.fillRect(0,0,144,81);pen.drawImage($('stage'),0,0,144,81);
    const data=pen.getImageData(0,0,144,81).data;
    let y=new Float32Array(data.length/4),delta=0,mean=0,changed=0;
    for(let n=0;n<y.length;n++){
      let l=y[n]=(.2126*data[n*4]+.7152*data[n*4+1]+.0722*data[n*4+2]);mean+=l;
      if(y0){let diff=Math.abs(l-y0[n]);delta+=diff;if(diff>42)changed++}
    }
    mean/=y.length;delta/=y.length;
    if(y0){
      deltas.push(delta);contrast.push(Math.abs(mean-mean0));
      if(k>1)blink.push(Math.abs((mean0-mean1)-(mean-mean0)));
      if(Math.abs(mean-mean0)>2.25||changed/y.length>.24)spikes.push([+tm.toFixed(2),+(mean-mean0).toFixed(2),+(changed/y.length).toFixed(3)]);
    }
    const key=(shot?.lane??-1)+'/'+(shot?.mode??'wide'),step=y0?mean-mean0:0;
    if(key!==previousShot){if(previousShot)edits.push(round(tm));shots.push([round(tm),key]);previousShot=key}
    if(k>1&&step*wasStep<0&&Math.min(Math.abs(step),Math.abs(wasStep))>2.25)flashes.push(round(tm-1/30));
    trace.push([round(tm),round(mean),round(step),round(changed/y.length),round(delta)]);
    wasStep=step;
    y0=y;mean1=mean0;mean0=mean
  }
  const stat=a=>{a.sort((x,y)=>x-y);return [.5,.95,1].map(q=>+a[Math.min(a.length-1,Math.floor(q*a.length))].toFixed(3))};
  if(!trace.length||!trace.every(row=>row[1]>2&&row[1]<253))throw Error('Blank frame at '+start);
  console.log('sampled',i,start,trace.length);
  result.push({i,start,duration,cam,frames:trace.length,shots,flashes,trace,brightness:stat(contrast),impulse:stat(blink),change:stat(deltas),spikes,edits});
 }
 return result
 },{old,delay});
 if(errors.length)throw Error(errors.join('\n'));
 if(sha256!==digest())console.warn('Game changed during sampling. Re-run on the final file.');
 const data={sha256,browser:browser.version(),viewport:[800,450],samplingHz:30,downsample:[144,81],seed:30997,warmup:32,traceColumns:['sec','meanY','signedDeltaY','areaOver42','meanAbsPixelDeltaY'],results:stats};
 save('flicker-'+version+'.json',data);
 for(const [i,s] of stats.entries())console.log(labels[i],s.frames,s.brightness,s.impulse,s.spikes.length,s.flashes.length,s.shots);
 if(!old)report(data);
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});

function report(current){
 const source=JSON.parse(fs.readFileSync(here(option('--baseline','flicker-old.json')),'utf8'));
 const old=source.results??source,rows=current.results,fmt=a=>a==null?'—':a.toFixed(3);
 const count=(r,prop)=>r.reduce((n,s)=>n+s[prop].length,0);
 const sum=rows.reduce((n,s)=>n+s.frames,0),stable=rows.slice(2);
 const lines=['# 舞台画面连续性复测','',
 '三首歌共抽查 '+rows.length+' 段、'+sum+' 帧。全景、鼓手、主唱、键盘、自动跟拍和吉他特写中，有 '+count(stable,'spikes')+' 对相邻画面超过复核阈值。全部片段检测到 '+count(rows,'flashes')+' 次单帧明暗反转。','',
 '|片段|曲序 / 开始秒数|旧版亮度差 P95|新版亮度差 P95|新版亮度差峰值|新版需复核帧对|新版单帧反转|','|---|---|---:|---:|---:|---:|---:|'];
 for(const [j,s] of rows.entries()){
   const prior=old[j];
   if(j<6&&(!prior||['i','start','duration','cam'].some(k=>s[k]!==prior[k])))throw Error('Reference window mismatch at '+j);
   lines.push('|'+[labels[j],(s.i+1)+' / '+s.start,fmt(prior?.brightness[1]),fmt(s.brightness[1]),fmt(s.brightness[2]),s.spikes.length,s.flashes.length].join('|')+'|')
 }
 lines.push('','亮度差为相邻帧平均亮度之差的绝对值，范围为 0 到 255。P95 是第 95 百分位。若亮度差大于 2.25，或超过 24% 的像素亮度变化大于 42，则列为需复核帧对。同一帧前后若亮度反方向变化且两次都超过 2.25，则计作一次单帧反转。移动镜头也可能触发复核。','');
 for(const [j,s] of rows.entries()){
   if(!s.spikes.length)continue;
   const near=s.spikes.filter(([t])=>s.edits.some(cut=>t>=cut-.04&&t<=cut+1.2)).length;
   lines.push('- '+labels[j]+' 在 '+s.spikes[0][0]+' 至 '+s.spikes.at(-1)[0]+' 秒间有 '+s.spikes.length+' 对超过阈值，其中 '+near+' 对落在导播切换目标后的 1.2 秒内。'+(s.edits.length?'目标切换时间为 '+s.edits.join('、')+' 秒。':'本段未切换目标。'))
 }
 lines.push('','在 Chrome '+current.browser+' 中按歌曲时间每秒采 30 帧。画布为 800 × 450，逐段预演 32 帧后将三维舞台缩至 144 × 81，以 0.2126R + 0.7152G + 0.0722B 计算亮度。此测试不包含菜单或字幕，也不衡量实时帧率。','','## 复现','',
 '安装 Node.js、Chrome 和 playwright-core 后，在本目录运行 node flicker.cjs。默认读取随附的旧版六段历史数据 flicker-old.json。新增跟拍和吉他镜头只测新版。运行 node flicker.cjs --old "旧版 HTML 路径" 可以重测旧版，再运行 node flicker.cjs --baseline flicker-old-rerun.json 进行对照。新版可以通过 --new 指定其他单文件游戏。复测固定随机种子，最初历史样本未固定随机种子，结果可能有微小差异。','',
 'flicker-new.json 保存每帧的亮度、变化面积及镜头记录。测试文件 SHA-256 为 '+current.sha256+'。');
 fs.writeFileSync(here('画面连续性复测.md'),lines.join('\n')+'\n','utf8');
}

