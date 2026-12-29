// Export the actual posed concert and its animated joints from the offline player.
// Run with a Playwright core installation available through NODE_PATH.
const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),os=require('os'),{pathToFileURL}=require('url');
const room=2;
if(![0,1,2].includes(room))throw Error('Invalid BR_ROOM');
const home=path.resolve(__dirname,'../..'),scratch=path.join(os.tmpdir(),'br-vinyl-rt','animation');
fs.mkdirSync(scratch,{recursive:true});
const src=fs.readFileSync(path.join(home,'BEATROOM · 热单间.html'),'utf8')
 .replace('const copies=[stage,stage.clone(true),stage.clone(true)]',"band.name='Musicians';drum.name='Drum kit';piano.name='Stage piano';kick.name='Kick drum'; const copies=[stage,stage.clone(true),stage.clone(true)]")
 .replace('      renderer.render(world,camera);','      world.updateMatrixWorld(true);camera.updateMatrixWorld(true);window._liveExport={portraits,world,camera};')
 .replace('      profile.set(side/radius,up,low,tilt);','      root.userData.liveLid=[side/radius,up,low,tilt,arc];profile.set(side/radius,up,low,tilt);');
const probe=path.join(scratch,'capture.html');fs.writeFileSync(probe,src);
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--allow-file-access-from-files','--enable-unsafe-swiftshader']});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:810}});
 page.on('pageerror',e=>console.error(e.stack));
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let z=22001;Math.random=()=>((z=Math.imul(z,1664525)+1013904223>>>0)/4294967296)});
 await page.goto(pathToFileURL(probe).href);
 await page.waitForTimeout(850);
 const start=0,count=3817,fps=25;
 const songStart=await page.evaluate(n=>TRACKS[n].start,room);
 // Regenerate the exact soundtrack slice when making a new take so
 // re-exporting the .blend does not depend on an earlier temporary file.
 const {execFileSync}=require('child_process'),out=path.join(scratch,'live-take.wav');
 let ffmpeg=process.env.FFMPEG_BINARY||'ffmpeg';
 try{
   if(!process.env.FFMPEG_BINARY)ffmpeg=execFileSync('py',['-3.14','-X','utf8','-c','import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'],{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','ignore']}).trim()
 }catch{}
 try{
   execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-ss',String(songStart+start),'-i',path.join(home,'资源','live.m4a'),'-t',String(count/fps),'-ar','48000','-ac','2','-c:a','pcm_s16le',out],{windowsHide:true});
 }catch(e){
   if(e.code!=='ENOENT'||!fs.existsSync(out)||room!==0||start!==45.85||count!==210)throw e;
   console.warn('FFmpeg unavailable, using the existing 45.85-second take')
 }
 const info=await page.evaluate(({start,count,fps,room})=>{
   const T=THREE;mode='play';chooseStyle('watch');watch=true;index=scroll=destination=room;view=-2;planShow();
   function sceneAt(f){
     const t=Math.max(0,start+f/fps),beat=(t-TRACKS[room].phase)*TRACKS[room].bpm/60;
     stage.draw(15+f/fps,room,room,1,.5+.5*Math.cos(beat*Math.PI*2),[0,0,0,0],true,0,watchCamera(t),t+TRACKS[room].start,true,true)
   }
   for(let f=-48;f<=0;f++)sceneAt(f);
   const {portraits,world,camera}=window._liveExport;
   const actor=portraits[room].actors,root=portraits[room].frame.children[0];
   if(!root.getObjectByName('Musicians'))throw Error('Stage hierarchy was not named');
   const folder=['01  |  主唱 · Vocals','02  |  贝斯 · Bass','03  |  鼓手 · Drums','04  |  键盘 · Piano','05  |  吉他 · Guitar','06  |  Drum kit','07  |  Stage piano',['08  |  Velvet Club','08  |  Rainy Loft','08  |  Vinyl Lounge'][room]];
   const bank=window.dump={fps,start,count,room,song:TRACKS[room].name,audioStart:start+TRACKS[room].start,folder,nodes:[],geos:[],materials:[],textures:[],animations:[],flex:[],camera:[],eyes:[]};
   const labels=new Map(actor.map((a,j)=>[a.a,j]));
   labels.set(root.getObjectByName('Drum kit'),5);labels.set(root.getObjectByName('Stage piano'),6);
   const micStand=root.getObjectByName('Vocal · weighted microphone stand');
   if(micStand)labels.set(micStand,0);
   const geometries=new Map(),materials=new Map(),textures=new Map(),track=[],flex=[],eyes=[];
   const encode=data=>{
     const bytes=new Uint8Array(data.buffer,data.byteOffset,data.byteLength);let s='';
     for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+16384));
     return btoa(s)
   };
   const pose=(o)=>{
     const p=o.position,q=o.quaternion,s=o.scale;if(o.name==="singer-stool"&&!o.visible)return [p.x,-p.z,.035,q.w,q.x,-q.z,q.y,.00001,.00001,.00001];
     return [p.x,-p.z,p.y,q.w,q.x,-q.z,q.y,s.x,s.z,s.y]
   };
   function texId(map){
     if(!map?.image?.width)return -1;
     if(textures.has(map))return textures.get(map);
     let source=map.image;
     if(!source.toDataURL){const c=document.createElement('canvas');c.width=source.width;c.height=source.height;c.getContext('2d').drawImage(source,0,0);source=c}
     const id=bank.textures.length;bank.textures.push({data:source.toDataURL('image/png').split(',')[1],repeat:[map.repeat.x,map.repeat.y],offset:map.offset.toArray()});textures.set(map,id);return id
   }
   function matId(m){
     if(materials.has(m))return materials.get(m);
     const id=bank.materials.length;
     bank.materials.push({color:m.color?.toArray()||[.24,.23,.22],metal:m.metalness||0,rough:m.roughness??.78,emissive:m.emissive?.toArray()||[0,0,0],gain:m.emissiveIntensity||0,flat:m.isMeshBasicMaterial||false,opacity:m.opacity??1,vc:!!m.vertexColors,texture:texId(m.map),emissionMap:texId(m.emissiveMap),bumpMap:texId(m.bumpMap),bumpScale:m.bumpScale||0});
     materials.set(m,id);return id
   }
   function geoId(g){
     if(geometries.has(g))return geometries.get(g);
     const a=g.attributes;
     const id=bank.geos.length;
     const item={pos:encode(a.position.array),uv:a.uv?encode(a.uv.array):null,// For animated finger/eyelid meshes Blender must rebuild normals for
       // each deformed pose, rather than freezing the first frame's shading.
       normal:a.normal&&a.position.usage!==T.DynamicDrawUsage?encode(a.normal.array):null,
       col:a.color?encode(Float32Array.from(a.color.array)):null,index:g.index?encode(Uint32Array.from(g.index.array)):null};
     geometries.set(g,id);bank.geos.push(item);return id
   }
   function visit(o,parent=-1,collection=7){
     if(labels.has(o))collection=labels.get(o);
     const ocular=o.name.includes('-iris-')||o.parent?.parent?.name.includes('-eye-')&&o===o.parent.children[1];
     if((!o.visible&&!ocular&&o.name!=='singer-stool')||o.isPoints||o.isSprite||o.isLight||o.isLine||o.isCamera)return;
     if(o.isMesh&&(!o.material||o.material.isShaderMaterial||o.material.transparent&&o.material.opacity>.65&&o.material.map))return;
     let i=bank.nodes.length;
     const obj={name:o.name||'',parent,collection,transform:pose(o),kind:o.isMesh?'MESH':'GROUP'};
     if(o.userData?.liveLid)eyes.push({o,id:i,keys:[]});
     if(o.isMesh){
       if(o.userData?.sourceMesh){obj.sculpt=o.userData.sourceMesh;if(!obj.sculpt.endsWith('Face')&&obj.sculpt!=='bear.Groom'&&!obj.sculpt.includes('.Mask'))obj.mat=matId(o.material)}
       else{obj.geo=geoId(o.geometry);obj.mat=matId(o.material)}
       if(o.isInstancedMesh){
         const p=new T.Object3D(),mat=new T.Matrix4();
         obj.instances=[];
         for(let j=0;j<o.count;j++){
           o.getMatrixAt(j,mat);mat.decompose(p.position,p.quaternion,p.scale);
           obj.instances.push(pose(p))
         }
       }
       if(o.morphTargetInfluences)obj.morphs=o.morphTargetInfluences.slice();
       const pos=o.geometry.attributes.position;
       if(pos.usage===T.DynamicDrawUsage&&pos.count>10&&collection!==7){
         flex.push({o,id:i,pos,frames:[],name:o.name})
       }
     }
     bank.nodes.push(obj);
     if(collection!==7||o.name==='singer-stool')track.push({o,id:i,values:[],shapes:[]});
     for(const ch of o.children)visit(ch,i,collection)
   }
   for(const child of root.children)visit(child);
   const pieces=bank.nodes.filter(n=>n.sculpt?.includes('.Mask')).map(n=>n.sculpt);
   if(new Set(pieces).size!==pieces.length)throw Error('A native mask master is reused by multiple scene nodes');
   for(const id of ['bear','cat','rabbit','panda','raccoon']){
     if(!pieces.some(s=>s.startsWith(id+'.Mask')))throw Error('Missing mask geometry for '+id);
   }
   const tempMatrix=new T.Matrix4(),camObject=new T.Object3D();
   // Save the complete performance as fixed-stride local transforms and deformed vertices.
   // A scene only needs to be built once. No browser pixels are captured for the film.
   let stride=0;
   const reserve=n=>{const k=stride;stride+=n;return k};
   const curves=track.map(({id,o})=>({id,offset:reserve(10),shapes:o.morphTargetInfluences?.length||0,morph:reserve(o.morphTargetInfluences?.length||0)}));
   const flexes=flex.map(({id,pos,name})=>({id,name,length:pos.array.length,offset:reserve(pos.array.length)}));
   const lids=eyes.map(({id})=>({id,offset:reserve(5)}));
   const cam=reserve(10),land=reserve(5*12);
   const blueprint={fps,count,frames:count,duration:TRACKS[2].end-TRACKS[2].start,start:TRACKS[2].start,song:TRACKS[2].name,curves,flexes,lids,cam,land,stride,cuts:watchCuts};
   const vec=new T.Vector3(),mat=new T.Matrix4();
   if(eyes.length!==10||!flexes.length)throw Error('missing motion detail');
   window.motionChunk=(begin,end)=>{
     const out=new Float32Array((end-begin)*stride);
     for(let f=begin;f<end;f++){
       if(f)sceneAt(f);
       const base=(f-begin)*stride;
       for(let k=0;k<track.length;k++){
         const {o}=track[k],{offset,morph,shapes}=curves[k];
         out.set(pose(o),base+offset);
         if(shapes)out.set(o.morphTargetInfluences,base+morph);
       }
       for(let k=0;k<flex.length;k++)out.set(flex[k].pos.array,base+flexes[k].offset);
       for(let k=0;k<eyes.length;k++)out.set(eyes[k].o.userData.liveLid,base+lids[k].offset);
       const inv=mat.copy(root.matrixWorld).invert();
       tempMatrix.copy(inv).multiply(camera.matrixWorld);
       tempMatrix.decompose(camObject.position,camObject.quaternion,camObject.scale);
       out.set(pose(camObject),base+cam);
       for(let j=0;j<5;j++){
         const person=actor[j],offset=base+land+12*j;
         for(let l=0;l<4;l++){
           const ref=[person.head,person.a,person.torso,person.head][l];
           vec.set(0,l===0?.064:0,l===0?.54:l===3?.04:0).applyMatrix4(ref.matrixWorld).applyMatrix4(inv);
           out.set([vec.x,-vec.z,vec.y],offset+l*3);
         }
       }
     }
     if(!out.every(Number.isFinite))throw Error('non-finite curve in '+begin);
     return encode(out)
   };
   bank.eyes=lids;bank.flex=flexes;
   return blueprint
 },{start,count,fps,room});
 fs.writeFileSync(path.join(scratch,'plan.json'),JSON.stringify(info,null,2));
 for(const group of ['geos','textures']){
   const n=await page.evaluate(k=>dump[k].length,group);
   const dir=path.join(scratch,group);fs.mkdirSync(dir,{recursive:true});
   for(let i=0;i<n;i+=12){
     const records=await page.evaluate(([k,i])=>dump[k].slice(i,i+12),[group,i]);
     for(let j=0;j<records.length;j++)fs.writeFileSync(path.join(dir,(i+j)+'.json'),JSON.stringify(records[j]))
   }
 }
 const data=await page.evaluate(()=>{for(const k of ['geos','textures'])dump[k]=dump[k].length;return dump});
 fs.writeFileSync(path.join(scratch,'concert.json'),JSON.stringify(data));
 console.log('SCENE',data.nodes.length,info.stride,info.cuts.length,'shots',info.count,'frames');
 const dst=path.join(scratch,'motion.f32'),fd=fs.openSync(dst+'.writing','w');
 const t0=Date.now();
 try{
   for(let a=0;a<info.count;a+=24){
     const b=Math.min(a+24,info.count),bytes=Buffer.from(await page.evaluate(([a,b])=>window.motionChunk(a,b),[a,b]),'base64');
     if(bytes.length!==4*info.stride*(b-a))throw Error('truncated data');
     fs.writeFileSync(fd,bytes);
     if(a%240===0||b===info.count)console.log('FRAME',b,Math.round((Date.now()-t0)/1000));
   }
 }finally{fs.closeSync(fd)}
 fs.renameSync(dst+'.writing',dst);console.log('Motion ready',fs.statSync(dst).size);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
