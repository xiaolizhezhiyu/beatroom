(()=>{
const V=(...a)=>new THREE.Vector3(...a),q=V(),r=V(),m=new THREE.Matrix4(),frame=D.room.frame;
const artists=[1,2,0,3,4].map(i=>D.room.actors[i]),vocal=artists[2];
const named=n=>{const o=frame.getObjectByName(n);if(!o)throw Error(n);return o};
const handles=[['bass-pluck-palm','bass-fret-palm'],['drum-grip--1','drum-grip-1','drum-bead--1','drum-bead-1'],['Vocal · free palm','Vocal · grip palm','bear-tip-3','wireless-mic'],['piano-left-palm','piano-right-palm','piano-left-tip-2','piano-right-tip-2'],['guitar-pick-palm','guitar-fret-palm','guitar-pick-tip-0','guitar-fret-tip-2']].map(row=>row.map(named));
const masks=artists.map((a,k)=>['Shell','Bill','Jaw','Coiffure'].map(piece=>named(['cat','rabbit','bear','panda','raccoon'][k]+'.Mask'+piece)));
const headDots=artists.map(a=>a.head);
const px=o=>{q.setFromMatrixPosition(o.matrixWorld).applyMatrix4(m);return [+(960*(1+q.x)).toFixed(1),+(540*(1-q.y)).toFixed(1),+q.z.toFixed(4)]};
const bbox=objs=>{
 let x=1e8,y=1e8,X=-1e8,Y=-1e8;
 for(const o of objs){
   const h=o.geometry.attributes.position,mat=new THREE.Matrix4().multiplyMatrices(m,o.matrixWorld);
   for(let n=0;n<h.count;n+=7){
     r.fromBufferAttribute(h,n).applyMatrix4(mat);
     x=Math.min(x,r.x);y=Math.min(y,r.y);X=Math.max(X,r.x);Y=Math.max(Y,r.y)
   }
 }
 return [960*(1+x),540*(1-Y),960*(1+X),540*(1-y)].map(Math.round)
};
const ellipses=masks.map(row=>row.map(o=>{o.geometry.computeBoundingBox();const bb=o.geometry.boundingBox;return {o,c:bb.getCenter(V()),r:bb.getSize(V()).multiplyScalar(.495),inv:new THREE.Matrix4()}}));
const O=V(),P=V(),dist=V();
function blocks(target,skip){
  const ids=[];
  for(let i=0;i<5;i++){
   if(i===skip)continue;
   for(const {o,c,r,inv} of ellipses[i]){
     O.copy(D.camera.position).applyMatrix4(inv).sub(c).divide(r);
     P.setFromMatrixPosition(target.matrixWorld).applyMatrix4(inv).sub(c).divide(r).sub(O);
     const z=-O.dot(P)/P.lengthSq();if(z<=0||z>=1)continue;
     if(dist.copy(O).addScaledVector(P,z).lengthSq()<1){ids.push(i);break}
   }
  }
  return ids
}
const round=v=>+v.toFixed(3);
let prev=null;
window.scan=(start,end,shots)=>{
  const frames=[],stills=[];
  for(let f=start;f<end;f++){
    const {camera,world,renderer,room,pose,look,shotTravel,shot}=f?go(f):D;
    m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const lane=shot?.lane??-1,kind=shot?.mode??'wide',w=lane<0?1-look.reduce((a,b)=>a+b):look[lane];
    const h=lane<0?2:lane;
    for(const row of ellipses)for(const {o,inv} of row)inv.copy(o.matrixWorld).invert();
    const head=bbox(masks[h]),lead=h===2?head:bbox(masks[2]),hands=handles[h].map(px);
    const key=handles[h].map(o=>blocks(o,h)),face=blocks(headDots[h],h);
    const eyes=artists[h].eyes.children.filter(o=>/eye-/.test(o.name)).map(px);
    const duet=kind==='duet'?bbox(masks[0]):null;
    const ankles=vocal.legs.map(L=>px(L.shoe));
    const body=V().setFromMatrixPosition(vocal.head.matrixWorld);
    const facing=V(0,0,1).transformDirection(vocal.head.matrixWorld).dot(camera.position.clone().sub(body).normalize());
    const pair=[0,2].map(k=>({head:k===2?lead:bbox(masks[k]),eyes:artists[k].eyes.children.filter(o=>/eye-/.test(o.name)).map(px),hands:handles[k].map(px)}));
    const mv=[3,6,9].map(z=>{
      if(!prev)return 0;
      const v=V(0,0,-z).applyMatrix4(prev).applyMatrix4(m);
      return Math.round(Math.hypot(960*v.x,540*v.y))
    });
    prev=camera.matrixWorld.clone();
    const seats=room.stools.map(({seat})=>({visible:seat.visible,h:round(seat.scale.y),center:px(seat)}));
    const leadDepth=-body.clone().applyMatrix4(camera.matrixWorldInverse).z;
    frames.push({f,t:f/25,lane,kind,w:round(w),head,eyes,hands,lead,leadDepth:round(leadDepth),pair,duet,ankles,face,key,facing:round(facing),sit:round(pose.sit),yaw:round(pose.yaw),gesture:pose.gesture,power:round(pose.strength),travel:[...shotTravel].map(round),cam:camera.position.toArray().map(round),mv,seats});
    if(shots.includes(f)){
       renderer.setSize(832,468,false);renderer.setPixelRatio(1);renderer.render(world,camera);
       const gl=renderer.getContext(),pix=new Uint8Array(832*468*4);
       gl.readPixels(0,0,832,468,gl.RGBA,gl.UNSIGNED_BYTE,pix);
       const empty=(x,y)=>pix[4*(832*(467-y)+x)+3]<10;
       const border={left:0,right:0,top:0,bottom:0,pixels:0};
       for(let y=0;y<468;y++){
         let l=0,r=0;while(l<832&&empty(l,y))l++;while(r<832&&empty(831-r,y))r++;
         if(y>36&&y<431){border.left=Math.max(l,border.left);border.right=Math.max(r,border.right)}
         for(let x=0;x<832;x++)border.pixels+=+empty(x,y);
       }
       for(let x=83;x<749;x++){
          let t=0,b=0;while(t<468&&empty(x,t))t++;while(b<468&&empty(x,467-b))b++;
          border.top=Math.max(border.top,t);border.bottom=Math.max(border.bottom,b);
       }
       stills.push([f,renderer.domElement.toDataURL('image/jpeg',.9).split(',')[1],border])
    }
  }
  return {frames,stills}
};
})()
