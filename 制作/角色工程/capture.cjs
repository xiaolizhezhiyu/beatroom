// Export the actual posed concert and its animated joints from the offline player.
// Run with a Playwright core installation available through NODE_PATH.
const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),os=require('os'),{pathToFileURL}=require('url');
const room=Number(process.env.BR_ROOM||0);
if(![0,1,2].includes(room))throw Error('Invalid BR_ROOM');
const home=path.resolve(__dirname,'../..'),scratch=path.join(os.tmpdir(),'beatroom-mask-capture'+(room?'-'+room:''));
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
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
 await page.goto(pathToFileURL(probe).href);
 await page.waitForTimeout(850);
 const start=+process.argv[2]||[45.85,52.2,18.2][room],count=+process.argv[3]||210,fps=24;
 const songStart=await page.evaluate(n=>TRACKS[n].start,room);
 // Regenerate the exact soundtrack slice when making a new take so
 // re-exporting the .blend does not depend on an earlier temporary file.
 const {execFileSync}=require('child_process'),out=path.join(scratch,'live-take.wav');
 let ffmpeg=process.env.FFMPEG_BINARY||'ffmpeg';
 try{
   if(!process.env.FFMPEG_BINARY)ffmpeg=execFileSync('python',['-X','utf8','-c','import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'],{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','ignore']}).trim()
 }catch{}
 try{
   execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-ss',String(songStart+start),'-i',path.join(home,'资源','live.m4a'),'-t',String(count/fps),'-ar','48000','-ac','2','-c:a','pcm_s16le',out],{windowsHide:true});
 }catch(e){
   if(e.code!=='ENOENT'||!fs.existsSync(out)||room!==0||start!==45.85||count!==210)throw e;
   console.warn('FFmpeg unavailable, using the existing 45.85-second take')
 }
 const info=await page.evaluate(({start,count,fps,room})=>{
   const T=THREE;mode='play';watch=true;index=scroll=destination=room;view=-2;planShow();
   function sceneAt(f){
     const t=start+f/fps,beat=(t-TRACKS[room].phase)*TRACKS[room].bpm/60;
     stage.draw(t+15,room,room,1,.5+.5*Math.cos(beat*Math.PI*2),[0,0,0,0],true,0,watchCamera(t),t+TRACKS[room].start,true,true)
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
     const p=o.position,q=o.quaternion,s=o.scale;if(o.name==="singer-stool"&&!o.visible)return [p.x,-p.z,-1.3,q.w,q.x,-q.z,q.y,s.x,s.z,.001];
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
   for(let frame=0;frame<count;frame++){
     if(frame)sceneAt(frame);
     for(const it of track){
       it.values.push(pose(it.o));
       if(it.o.morphTargetInfluences?.length)it.shapes.push(it.o.morphTargetInfluences.slice())
     }
     for(const it of flex)it.frames.push(encode(it.pos.array));
     for(const it of eyes)it.keys.push(it.o.userData.liveLid.slice());
     tempMatrix.copy(root.matrixWorld).invert().multiply(camera.matrixWorld);
     tempMatrix.decompose(camObject.position,camObject.quaternion,camObject.scale);
     bank.camera.push(pose(camObject))
   }
   for(const it of track){
     const changed=it.values.some(row=>row.some((v,j)=>Math.abs(v-it.values[0][j])>1e-6));
     if(changed||it.shapes.length)bank.animations.push({id:it.id,values:changed?it.values:null,shapes:it.shapes})
   }
   for(const it of flex)bank.flex.push({id:it.id,frames:it.frames,name:it.name});
   if(eyes.length!==10)throw Error('Expected an animated eyelid profile for all ten eyes, found '+eyes.length);
   for(const it of eyes)bank.eyes.push({id:it.id,keys:it.keys});
   return {nodes:bank.nodes.length,meshes:bank.geos.length,mats:bank.materials.length,textures:bank.textures.length,animated:bank.animations.length,eyes:bank.eyes.length,flex:bank.flex.map(f=>[f.name,f.frames[0].length]),objects:bank.nodes.filter(n=>n.sculpt).map(n=>n.sculpt)}
 },{start,count,fps,room});
 console.log(JSON.stringify(info));
 const groups=['geos','textures','flex'];
 for(const group of groups){
   const n=await page.evaluate(k=>dump[k].length,group);
   const dir=path.join(scratch,group);fs.mkdirSync(dir,{recursive:true});
   for(let i=0;i<n;i+=12){
     const records=await page.evaluate(([k,i])=>dump[k].slice(i,i+12),[group,i]);
     for(let j=0;j<records.length;j++)fs.writeFileSync(path.join(dir,(i+j)+'.json'),JSON.stringify(records[j]))
   }
 }
 const data=await page.evaluate(()=>{for(const k of ['geos','textures','flex'])dump[k]=dump[k].length;return dump});
 fs.writeFileSync(path.join(scratch,'concert.json'),JSON.stringify(data));
 console.log('Exported',data.nodes.length,'nodes to',scratch);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

