const fs=require('fs'),path=require('path'),os=require('os'),{pathToFileURL}=require('url'),{chromium}=require('playwright-core');
const root=path.resolve(__dirname,'../..'),old=process.argv.includes('--old'),tmp=os.tmpdir();
const src=fs.readFileSync(old?path.join(tmp,'br-before-hands.html'):path.join(root,'BEATROOM · 热单间.html'),'utf8')
 .replace('      renderer.render(world,camera);','      window.rigRef=portraits[index].actors[0];')
 .replace('        a.ensemble(live?playhead:null);','').replace('        a.actors.forEach((actor,j)=>{','        a.actors.forEach((actor,j)=>{if(j!==0)return;')
 .replace('        a.actors[2].playDrums(live?playhead:-1,moment,hit[1]);','');
const probe=path.join(tmp,'br-gesture-'+old+'.html');fs.writeFileSync(probe,src);
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
const page=await browser.newPage({viewport:{width:1280,height:720}});
await page.addInitScript(()=>window.requestAnimationFrame=()=>0);page.on('pageerror',e=>console.log(e));
await page.goto(pathToFileURL(probe).href);
const result=await page.evaluate(()=>{
 const V=(...p)=>new THREE.Vector3(...p),stats={},check=(label,val,t)=>{
   const item=stats[label]??={data:[],max:-1,at:0};
   item.data.push(val);if(val>item.max){item.max=val;item.at=t}
 };
 for(let i=0;i<3;i++){
  index=scroll=destination=i;watch=true;view=2;mode='play';planShow();
  const track=TRACKS[i],prev={},vel={},fps=60;
  for(let j=0;j<(track.end-track.start)*fps;j++){
    const t=j/fps,abs=t+track.start;
    stage.draw(10+abs,index,index,1,.5,[0,0,0,0],true,0,watchCamera(t),abs,true,true);
    const {head,arms,hands,torso}=rigRef;
    const move=(name,pos)=>{
      if(prev[name]){
        const v=pos.clone().sub(prev[name]);
        check(name+'.travel',v.length(),abs);
        if(vel[name])check(name+'.accel',v.clone().sub(vel[name]).length(),abs);
        vel[name]=v;
      }
      prev[name]=pos
    };
    for(let k=0;k<2;k++){
      const hand=hands[k],limb=arms[k],side=k?'grip':'free';
      move(side+'.wrist',hand.position.clone());move(side+'.elbow',limb.lower.position.clone());
      check(side+'.stretch',limb.lower.scale.y,abs);
      if(prev[side])check(side+'.rotate',prev[side].angleTo(hand.quaternion)*180/Math.PI,abs);
      prev[side]=hand.quaternion.clone();
      if(!k){
        const dir=V(0,1,0).applyQuaternion(hand.quaternion);
        const forearm=V(0,-1,0).applyQuaternion(limb.lower.quaternion);
        check('wristAngle',dir.angleTo(forearm)*180/Math.PI,abs);
        const tip=hand.getObjectByName('bear-tip-3')||hand.getObjectByName('finger-3');
        const p=V(0,tip.name==='finger-3'?.133:.058,0);
        for(let obj=tip;obj!==torso;obj=obj.parent)p.applyQuaternion(obj.quaternion).add(obj.position);
        move('indexTip',p);
      }else if(readVocal(abs).mic>.99){
        const mouth=rigRef.mouth.position.clone().applyQuaternion(head.quaternion).add(head.position);
        const grille=V(0,.264,0).applyQuaternion(hand.quaternion).add(hand.position);
        check('mouthDistance',mouth.distanceTo(grille),abs)
      }
    }
  }
 }
 for(const a of Object.values(stats)){
   const data=a.data.sort((a,b)=>a-b);
   for(const p of [.05,.5,.95,.99,.999])a['p'+p]=+data[Math.floor(p*data.length)].toFixed(5);
   a.frames=data.length;delete a.data;a.max=+a.max.toFixed(5);a.at=+a.at.toFixed(4)
 }
 return stats
});
console.table(result);fs.writeFileSync(path.join(__dirname,'lead-motion-'+(old?'before':'after')+'.json'),JSON.stringify(result,null,2))
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
