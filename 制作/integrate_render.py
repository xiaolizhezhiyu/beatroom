"""Apply draw optimizations only after the instrument rigs have been assembled."""
def integrate(s):
    def once(a,b):
        nonlocal s
        if s.count(a)!=1: raise ValueError(('render integration anchor',a,s.count(a)))
        s=s.replace(a,b,1)
    once("    const part=add(shape('ball',()=>new T.SphereGeometry(1,32,24)),m,x,y,z,g);","""    // Tiny studs and buttons use fewer rings. Geometry stays fixed through camera moves.
    const radius=Math.max(w,h,d),n=radius<.032?12:radius<.082?16:radius<.185?22:32;
    const part=add(shape('ball'+n,()=>new T.SphereGeometry(1,n,Math.ceil(.75*n))),m,x,y,z,g);""")
    once('new T.TorusGeometry(r,thick,7,48)','new T.TorusGeometry(r,thick,7,r<.047?24:r<.17?32:48)')
    once('key.shadow.mapSize.set(2048,2048);','key.shadow.mapSize.set(1536,1536);')
    once('    if(parts.length<3)continue;', '    if(parts.length<2)continue;')
    spot='  const lerp=(a,b,u)=>a+(b-a)*u;'
    once(spot,r"""  // Draw opaque foreground surfaces before the scenery. Keep translucent ordering unchanged.
  renderer.setOpaqueSort((a,b)=>a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||
    Math.floor(a.z*360)-Math.floor(b.z*360)||a.material.id-b.material.id||a.z-b.z||a.id-b.id);
  const clothCache=new Map();
  for(const room of portraits)room.frame.traverse(o=>{
    if(!o.isMesh||!o.material?.isMeshStandardMaterial)return;
    const m=o.material;
    if(o.castShadow&&!o.isInstancedMesh&&!o.morphTargetInfluences&&o.geometry.attributes.position.usage!==T.DynamicDrawUsage){
      const g=o.geometry;
      if(!g.boundingSphere)g.computeBoundingSphere();
      if(g.boundingSphere.radius*Math.max(Math.abs(o.scale.x),Math.abs(o.scale.y),Math.abs(o.scale.z))<.066)o.castShadow=false
    }
    if(m.transparent||m.roughness<.718||m.metalness>.075||m.emissiveMap||m.onBeforeCompile!==T.Material.prototype.onBeforeCompile)return;
    let alt=clothCache.get(m);
    if(!alt){
      // Preserve the broad glints on woven cloth. Plain matte surfaces need only diffuse light.
      const woven=m.map===fabric;
      const Surface=woven?T.MeshPhongMaterial:T.MeshLambertMaterial;
      const bounce=(woven?new T.Color(.0035,.0031,.0039):new T.Color(.0068,.0051,.0059)).multiplyScalar(.53+.47*m.envMapIntensity);
      alt=new Surface({color:m.color,emissive:m.emissive.clone().multiplyScalar(m.emissiveIntensity).add(bounce),map:m.map,
        vertexColors:m.vertexColors,side:m.side,alphaTest:m.alphaTest,normalMap:m.normalMap,bumpMap:m.bumpMap,bumpScale:m.bumpScale});
      if(woven){alt.specular.setHex(0x353535);alt.shininess=Math.max(1.6,2/Math.pow(m.roughness,4)-2)}
      alt.color.multiplyScalar(woven?1.035:1.045);
      clothCache.set(m,alt)
    }
    o.material=alt
  });
  // Group exact geometry and finish matches in a single local coordinate system.
  // For animated keys, only swap in the draw batches during the WebGL pass.
  // The original hinges remain the authoritative transforms for posing and export.
  const keyDraws=[];
  function batchSiblings(meshes,room){
    const byType=new Map();
    for(const o of meshes){
      if(!o.isMesh||o.isInstancedMesh||!o.visible||o.material.transparent)continue;
      const id=o.parent.id+'-'+o.geometry.id+'-'+o.material.id;
      if(!byType.has(id))byType.set(id,[]);
      byType.get(id).push(o)
    }
    for(const parts of byType.values()){
      if(parts.length<2)continue;
      const first=parts[0],batch=new T.InstancedMesh(first.geometry,first.material,parts.length);
      batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;
      first.parent.add(batch);
      if(room){
        batch.visible=false;batch.frustumCulled=false;
        batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
        keyDraws.push({room,parts,batch})
      }else{
        parts.forEach((o,j)=>{o.updateMatrix();batch.setMatrixAt(j,o.matrix);o.removeFromParent()})
      }
    }
  }
  for(const room of portraits)batchSiblings(room.keys,room);
  world.onBeforeRender=()=>{
    for(const {room,parts,batch} of keyDraws)if(room.frame.visible){
      for(let j=0;j<parts.length;j++){batch.setMatrixAt(j,parts[j].matrix);parts[j].visible=false}
      batch.instanceMatrix.needsUpdate=true;batch.visible=true
    }
  };
  world.onAfterRender=()=>{
    for(const {parts,batch} of keyDraws)if(batch.visible){
      for(const o of parts)o.visible=true;
      batch.visible=false
    }
  };
"""+spot)
    once('    portraits.push({ensemble,frame,', '    batchSiblings(props.children);\n    portraits.push({ensemble,frame,')
    return s
