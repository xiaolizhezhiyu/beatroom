function makeStage(canvas){
  const T=THREE, PI=Math.PI, tau=2*PI;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setClearColor(0,0);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const world=new T.Scene(), camera=new T.PerspectiveCamera(43,1,.20,84);
  world.fog=new T.FogExp2(0x100812,.007);
  const stage=new T.Group();world.add(stage);
  const mats=new Map(),geos=new Map();
  function paint(color,gloss=0){
    const key=color+':'+gloss;
    if(!mats.has(key)) mats.set(key,new T.MeshStandardMaterial({color,roughness:.76-.52*gloss,metalness:.76*gloss}));
    return mats.get(key)
  }
  const flat=c=>new T.MeshBasicMaterial({color:c});
  const dark=paint(0x101017),black=paint(0x070709),steel=paint(0xb1aba9,.83),gold=paint(0xd5a65f,.71),wine=paint(0x772620,.42),cream=paint(0xe9d9b7),wood=paint(0x6c4235,.23);
  const warm=flat(0xffda8c),white=flat(0xfff1c0),strip=flat(0xff4927);
  function add(geo,mat,x,y,z,parent=stage){
    const m=new T.Mesh(geo,mat);parent.add(m);m.position.set(x,y,z);return m
  }
  function shape(key,build){if(!geos.has(key))geos.set(key,build());return geos.get(key)}
  function box(w,h,d,mat,x,y,z,parent){
    const m=add(shape('box',()=>new T.BoxGeometry()),mat,x,y,z,parent);m.scale.set(w,h,d);return m
  }
  function cyl(r,h,mat,x,y,z,parent,segments=32){
    const m=add(shape('tube'+segments,()=>new T.CylinderGeometry(1,1,1,segments)),mat,x,y,z,parent);m.scale.set(r,h,r);return m
  }
  function rod(a,b,r,mat=steel,parent){
    const v=new T.Vector3(...a),u=new T.Vector3(...b),axis=u.clone().sub(v),mid=u.clone().add(v).multiplyScalar(.5);
    const mesh=cyl(r,axis.length(),mat,...mid.toArray(),parent,8);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());return mesh
  }
  function hoop(r,thick,mat,x,y,z,parent){
    return add(shape('ring'+r+'-'+thick,()=>new T.TorusGeometry(r,thick,7,r<.047?24:r<.17?32:48)),mat,x,y,z,parent)
  }
  function group(x,y,z,par=stage){const g=new T.Group();g.position.set(x,y,z);par.add(g);return g}
  function texture(w,h,fn){
    const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map
  }
  // Softbox reflections, kept dim so the metals catch light without washing out the fabrics.
  const studio=texture(512,256,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#4d5264');g.addColorStop(.44,'#2d2732');g.addColorStop(.62,'#171323');g.addColorStop(1,'#403024');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(const [x,y,ww,hh,ink] of [[10,74,36,51,'#ffcb96'],[120,50,110,29,'#fff2dd'],[241,91,12,45,'#d4e9ff'],[349,75,52,12,'#ffc48e'],[428,62,22,77,'#d3e7ff']]){
      c.fillStyle=ink;c.fillRect(x,y,ww,hh)
    }
  });
  studio.mapping=T.EquirectangularReflectionMapping;
  world.environment=studio;
  const fabric=texture(256,256,(c,w,h)=>{
    c.fillStyle='#f1f1f1';c.fillRect(0,0,w,h);
    for(let i=0;i<w;i+=2)for(let j=0;j<h;j+=2){
      const n=216+Math.random()*38;c.fillStyle='rgb('+n+','+n+','+n+')';
      c.fillRect(i,j,1+(i+j)%4/2,2)
    }
  });
  fabric.wrapT=fabric.wrapS=T.RepeatWrapping;fabric.repeat.set(3,2);
  function knit(hex,grain=.006){
    return new T.MeshStandardMaterial({map:fabric,bumpMap:fabric,bumpScale:grain*.28,color:hex,roughness:.87,envMapIntensity:.25})
  }
  const glowMap=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [at,a] of [[0,1],[.09,.64],[.25,.26],[.56,.075],[1,0]])g.addColorStop(at,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,128)
  });
  function glow(x,y,z,s,color,alpha=.65,parent=stage){
    const sp=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,transparent:true,opacity:alpha,depthWrite:false,blending:T.AdditiveBlending}));
    sp.position.set(x,y,z);sp.scale.setScalar(s);parent.add(sp);return sp
  }
  const curtainMat=new T.MeshBasicMaterial({color:0xffffff});
  const backdrop=add(new T.PlaneGeometry(13.72,7.24),curtainMat,0,3.575,-5.82);
  const loader=new T.TextureLoader();
  const floorMap=texture(1024,1024,(c,w,h)=>{
    for(let k=0;k<32;k++){
      c.fillStyle='hsl(15,24%,'+(17+Math.random()*7)+'%)';c.fillRect(0,32*k,w,31);
      for(let j=0;j<32;j++){c.fillStyle='rgba(0,0,0,.13)';c.fillRect(Math.random()*w,32*k+Math.random()*31,Math.random()*150,1)}
      c.fillStyle='#150f10';c.fillRect(Math.random()*w,32*k,2,32)
    }
  });
  floorMap.wrapS=floorMap.wrapT=T.RepeatWrapping;floorMap.repeat.set(3,4);
  const deckFloor=box(13.85,.2,9.35,new T.MeshStandardMaterial({map:floorMap,roughness:.51}),0,-.12,-1.40);
  const rug=texture(1000,660,(c,w,h)=>{
    c.fillStyle='#602929';c.fillRect(0,0,w,h);
    for(let i of [8,18,44,50,65,78]){c.lineWidth=i===44?12:3;c.strokeStyle=i===44?'#2b2425':'#be8c5c';c.strokeRect(i,i,w-2*i,h-2*i)}
    for(let x=0;x<21;x++)for(let y=0;y<14;y++){
      c.save();c.translate(x*50+25*(y%2),y*50);c.rotate(PI/4);c.fillStyle='#a85532';c.fillRect(-6,-6,12,12);c.restore()
    }
    for(let i=0;i<23000;i++){c.fillStyle=i%2?'#ffc78f14':'#0000001e';c.fillRect(Math.random()*w,Math.random()*h,Math.random()*4+1,1)}
    for(let k=0;k<32;k++){for(let y of [32,h-32]){c.fillStyle='#ccb07e';c.fillRect(22+k*30,y-2,12,4)}}
  });
  const carpet=box(8.65,.028,5.84,new T.MeshStandardMaterial({map:rug}),0,.027,-1.35);
  const backline=[];
  const backCabinets=group(0,0,0),spareGuitar=group(0,0,0),sideRail=group(0,0,0),monitors=group(0,0,0);
  const wingGear=[backCabinets,spareGuitar,sideRail,monitors];
  for(const side of [-1,1]){
    for(let k=0;k<3;k++)box(.048,7.2,.05,dark,side*(6.15+k*.17),3.55,-4.45,sideRail);
    for(let k=0;k<12;k++)rod([side*6.15,k*.56,-4.44],[side*6.49,(k+1)*.56,-4.44],.026,steel,sideRail);
    for(const h of [.14,.23])box(13.4,.032,.045,strip,0,h,-5.0);
    for(let k=0;k<3;k++)box(.055,5.85-k*.24,.05,strip,side*(6.15+.16*k),3.42,-4.32,sideRail);
  }
  for(let y of [6.79,7.08])rod([-6.77,y,-3.45],[6.77,y,-3.45],.042,gold);
  for(let k=-10;k<10;k++)rod([k*.665,6.79,-3.45],[(k+1)*.665,7.08,-3.45],.022,steel);
  const grille=texture(256,256,(c,w,h)=>{
    c.fillStyle='#161515';c.fillRect(0,0,w,h);
    for(let i=0;i<256;i+=5)for(let j=0;j<256;j+=5){c.fillStyle='#57514a';c.fillRect(i,j,2,2)}
  });
  const cloth=new T.MeshStandardMaterial({map:grille,roughness:.82});
  function cabinet(x,z,side){
    const g=group(x,0,z,backCabinets);g.rotation.y=-side*.29;
    for(let y of [.8,2.26]){
      box(1.7,1.45,.89,dark,0,y,0,g);box(1.58,1.31,.037,cloth,0,y,.455,g);
      for(let s of [-1,1]){box(.032,1.38,.03,steel,s*.805,y,.48,g);box(1.65,.025,.03,steel,0,y+s*.665,.48,g)}
      for(let u of [-1,1])for(let v of [-1,1]){
        const cx=u*.377,cy=y+v*.306;
        cyl(.28,.038,black,cx,cy,.49,g).rotation.x=PI/2;hoop(.267,.013,dark,cx,cy,.516,g);
        cyl(.107,.036,paint(0x353335,.42),cx,cy,.521,g).rotation.x=PI/2
      }
    }
    box(1.64,.39,.81,black,0,3.18,0,g);box(1.5,.18,.05,gold,0,3.2,.418,g);
    for(let k=0;k<9;k++)cyl(.04,.045,k===0?strip:black,-.62+k*.153,3.2,.47,g,12).rotation.x=PI/2;
  }
  cabinet(-5.49,-2.42,-1);cabinet(5.49,-2.42,1);
  const drum=group(-1.97,.29,-2.46);drum.rotation.y=-.09;
  const cymbals=[];
  const kick=group(0,.922,.06,drum);kick.rotation.x=PI/2;
  {
    const chrome=paint(0xd5d7d8,.68), graphite=paint(0x34323a,.59), rimWood=paint(0x371813,.42);
    const brass=paint(0xe6b876,.64), felt=paint(0x1e1919), skin=paint(0xded9c7,.13);
    let seed=3828;
    function rnd(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
    const lacquer=new T.MeshStandardMaterial({map:texture(512,256,(c,w,h)=>{
      const a=c.createLinearGradient(0,0,0,h);
      for(const [t,v] of [[0,'#301418'],[.14,'#713122'],[.55,'#ae5838'],[.88,'#6b2b22'],[1,'#2a0e16']])a.addColorStop(t,v);
      c.fillStyle=a;c.fillRect(0,0,w,h);
      for(let j=0;j<470;j++){
        const y=rnd()*h, x=rnd()*w;
        c.strokeStyle=j%3?'rgba(38,5,0,.12)':'rgba(255,196,128,.16)';c.lineWidth=.3+rnd()*1.6;
        c.beginPath();c.moveTo(x-120,y);c.bezierCurveTo(x-20,y-7,x,y+6,x+150,y);c.stroke()
      }
      for(let j=0;j<8;j++){
        const x=j*64+6;const g=c.createLinearGradient(x-26,0,x+23,0);
        g.addColorStop(0,'#14091400');g.addColorStop(.48,'#ffe0c52c');g.addColorStop(.59,'#ffe7b610');g.addColorStop(1,'#18091400');
        c.fillStyle=g;c.fillRect(x-26,0,49,h)
      }
    }),metalness:.23,roughness:.26});
    const face=new T.MeshStandardMaterial({map:texture(512,512,(c,w,h)=>{
      const g=c.createRadialGradient(206,170,20,256,256,261);
      g.addColorStop(0,'#38383e');g.addColorStop(.82,'#191920');g.addColorStop(1,'#07080b');c.fillStyle=g;c.fillRect(0,0,w,h);
      c.translate(256,256);c.rotate(-PI/2);
      c.strokeStyle='#7b7168';c.lineWidth=2;c.beginPath();c.arc(0,0,234,0,tau);c.stroke();
      c.fillStyle='#e9d9b9';c.textAlign='center';c.font='italic 900 39px Arial';c.fillText('BEATROOM',0,-106);
      c.font='bold 11px Arial';c.fillText('L I V E   S E S S I O N',0,-83);
      for(let i=0;i<5;i++){const ht=[9,17,27,19,11][i];c.fillRect(-21+i*9,-163-ht*.5,5,ht)}
      for(const [r,col] of [[43,'#777070'],[40,'#2b2824'],[36,'#040407']]){
        c.fillStyle=col;c.beginPath();c.arc(126,124,r,0,tau);c.fill()
      }
    }),roughness:.48});
    function ring(g,r,t,y,m){hoop(r,t,m,0,y,0,g).rotation.x=PI/2}
    function drumShell(g,r,h,n,which){
      const bass=which==='bass', snare=which==='snare', d=h/2;
      cyl(r,h,snare?chrome:lacquer,0,0,0,g,48);
      if(snare)for(const q of [-1,1])ring(g,r,.009,q*.033,graphite);
      for(const s of [-1,1]){
        const y=s*d;
        cyl(r+.007,.019,graphite,0,y,0,g,48);
        cyl(r-.013,.015,bass&&s===1?face:skin,0,y+s*.015,0,g,64);
        ring(g,r+.002,bass?.028:.017,y+s*.021,bass?rimWood:chrome);
        ring(g,r+.008,.008,y+s*(bass?.044:.037),bass?brass:chrome);
        ring(g,r-.026,.006,y+s*.023,bass?graphite:cream);
        if(bass)ring(g,r+.014,.012,y-s*.009,chrome);
      }
      for(let j=0;j<n;j++){
        const a=(j+.5)*tau/n,x=Math.sin(a),z=Math.cos(a);
        for(const s of [-1,1]){
          const len=snare?.072:bass?.19:.114, yo=s*(d-len*.5);
          cyl(.011,len+.057,chrome,x*(r+.031),yo,z*(r+.031),g,8);
          cyl(.023,.031,chrome,x*(r+.03),s*(d+.035),z*(r+.03),g,6);
          const shoe=box(.058,bass?.115:.075,.052,chrome,x*(r+.019),s*(d-len),z*(r+.019),g);shoe.rotation.y=a;
          const clip=box(bass?.062:.045,.026,bass?.092:.064,chrome,x*r,s*(d+.018),z*r,g);clip.rotation.y=a;
        }
      }
      if(!bass){
        box(.136,.085,.016,brass,0,0,r+.005,g);
        box(.111,.061,.016,graphite,0,0,r+.014,g);
        for(let j=-1;j<2;j++)box(.013,.043-.014*Math.abs(j),.008,brass,j*.023,0,r+.026,g);
      }
    }
    drumShell(kick,.842,.986,10,'bass');
    for(const s of [-1,1]){
      rod([s*.717,.59,.28],[s*.951,.088,.538],.031,chrome,drum);
      cyl(.047,.076,felt,s*.951,.08,.538,drum,12);
      box(.101,.153,.089,chrome,s*.725,.571,.282,drum).rotation.z=s*.33;
      const shell=group(s*(s<0?.469:.497),s<0?1.951:1.908,-.213,drum);
      shell.rotation.x=-.235;shell.rotation.z=s*.088;
      drumShell(shell,s<0?.41:.45,s<0?.445:.485,8,'tom');
      rod([0,1.878,.024],[s*.355,1.842,-.104],.031,chrome,drum);
      box(.11,.156,.156,graphite,s*.16,1.864,-.035,drum);
    }
    cyl(.075,.197,chrome,0,1.808,.024,drum);
    cyl(.11,.055,graphite,0,1.772,.024,drum);
    const floorTom=group(1.309,1.11,-.718,drum);
    drumShell(floorTom,.526,.804,8,'floor');
    for(let k=0;k<3;k++){
      const a=k*tau/3+.29,x=Math.cos(a),z=Math.sin(a);
      rod([.55*x,.159,.55*z],[.55*x,-.58,.55*z],.018,chrome,floorTom);
      rod([.55*x,-.58,.55*z],[.643*x,-1.018,.643*z],.018,chrome,floorTom);
      cyl(.037,.075,felt,.643*x,-1.023,.643*z,floorTom,10);
      cyl(.042,.139,chrome,.55*x,-.18,.55*z,floorTom,10)
    }
    function tripod(x,z,y,r,offset){
      const leg=group(x,0,z,drum);
      cyl(.03,y*.65,chrome,0,y*.325+.075,0,leg,12);
      cyl(.019,y*.38,chrome,0,y*.81,0,leg,12);
      for(const h of [.246,.563,y*.65+.073]){
        cyl(.048,.059,graphite,0,h,0,leg,12);cyl(.049,.017,chrome,0,h+.027,0,leg,12);
        box(.097,.019,.027,chrome,.049,h,.017,leg)
      }
      for(let j=0;j<3;j++){
        const a=j*tau/3+offset,u=Math.cos(a)*r,v=Math.sin(a)*r;
        rod([0,.565,0],[u,.095,v],.018,chrome,leg);
        rod([0,.24,0],[u*.653,.257,v*.653],.011,steel,leg);
        rod([u*.93,.128,v*.93],[u*1.05,.069,v*1.05],.036,felt,leg)
      }
    }
    const snare=group(-1.127,1.35,-.801,drum);snare.rotation.z=-.058;
    drumShell(snare,.48,.274,10,'snare');tripod(-1.127,-.801,1.066,.368,.52);
    for(let i=0;i<3;i++){
      const a=i*tau/3;
      rod([0,-.302,0],[Math.cos(a)*.474,-.149,Math.sin(a)*.474],.021,chrome,snare)
    }
    // Twin uprights, rocker axle, adjustable felt beater and the two footboards.
    for(const [x,z] of [[0,-.486]]){
      const p=group(x,.058,z,drum);
      box(.204,.032,.53,graphite,0,.017,-.242,p);
      for(const s of [-1,1])cyl(.018,.319,chrome,s*.084,.171,0,p,10);
      rod([-.11,.327,0],[.11,.327,0],.026,graphite,p);
    }
    const bronzeMap=texture(512,512,(c,w,h)=>{
      c.translate(256,256);
      c.fillStyle='#d1a060';c.fillRect(-256,-256,512,512);
      for(let j=0;j<360;j++){
        let a=j*PI/180,b=.5+.3*Math.sin(a*4+.1)+.19*Math.sin(a*8+.7);
        c.fillStyle='rgba(255,240,186,'+b*.55+')';c.beginPath();c.moveTo(0,0);c.arc(0,0,258,a,a+.022);c.fill()
      }
      for(let j=0;j<3500;j++){
        const a=rnd()*tau,r=43+213*rnd();
        c.fillStyle=j%2?'rgba(95,44,7,.20)':'rgba(255,255,209,.39)';
        c.beginPath();c.ellipse(r*Math.cos(a),r*Math.sin(a),.65+rnd()*1.4,.42+rnd(),a+PI/2,0,tau);c.fill()
      }
      for(let i=7;i<=255;i+=1.42){
        c.lineWidth=.36+rnd()*.5;c.strokeStyle=i%5<2?'#fff0b97c':'#613b1360';
        c.beginPath();c.arc(0,0,i,0,tau);c.stroke()
      }
      c.font='italic bold 26px Georgia';c.textAlign='center';c.fillStyle='#432b16';c.fillText('BR',0,-172);
    });
    const bronze=new T.MeshStandardMaterial({map:bronzeMap,bumpMap:bronzeMap,bumpScale:.0021,roughness:.455,metalness:.54,side:T.DoubleSide});
    const disc=new T.LatheGeometry([[.019,.119],[.067,.121],[.126,.107],[.171,.073],[.217,.048],[.4,.036],[.66,.019],[.922,.003],[1,0],[1,-.008],[.92,-.006],[.66,.01],[.4,.027],[.217,.039],[.171,.063],[.126,.097],[.067,.112],[.019,.11]].map(v=>new T.Vector2(...v)),64);
    const uv=disc.attributes.uv, pos=disc.attributes.position;
    for(let i=0;i<pos.count;i++)uv.setXY(i,.5+pos.getX(i)*.497,.5+pos.getZ(i)*.497);
    for(const [x,y,z,r,bx,bz] of [[-1.532,2.478,.117,.677,-1.957,.397],[1.598,2.384,.083,.737,1.945,.428],[-1.656,1.871,-1.36,.484,-1.656,-1.36],[1.426,2.676,-1.73,.453,1.701,-1.888]]){
      const hat=cymbals.length===2, pivot=hat?y-.21:y-.508;
      tripod(bx,bz,pivot,.422,cymbals.length*.73);
      rod([bx,pivot,bz],[x,y+.035,z],.019,chrome,drum);
      cyl(.051,.067,graphite,bx,pivot,bz,drum,12);
      if(!hat){
        rod([bx,pivot,bz],[bx+(bx-x)*.47,pivot-.254,bz+(bz-z)*.47],.02,chrome,drum);
        rod([bx+(bx-x)*.29,pivot-.155,bz+(bz-z)*.29],[bx+(bx-x)*.47,pivot-.254,bz+(bz-z)*.47],.04,graphite,drum)
      }
      const g=group(x,y,z,drum);g.rotation.z=hat?-.01:x*.102;cymbals.push(g);
      add(disc,bronze,0,0,0,g).scale.setScalar(r);
      if(hat){const bottom=group(x,y-.036,z,drum);bottom.rotation.z=g.rotation.z;
        add(disc,bronze,0,0,0,bottom).scale.set(r,-r,r)}
      cyl(.016,.207,chrome,0,r*.095+.025,0,g,10);
      cyl(.057,.034,felt,0,r*.119+.017,0,g,16);
      cyl(.045,.014,chrome,0,r*.119+.038,0,g,16);
      box(.091,.023,.022,chrome,0,r*.119+.062,0,g).rotation.z=.18
    }
    // Merge fixed hardware by material in each independently animated assembly.
    for(const root of [kick,...cymbals,drum]){
      root.updateWorldMatrix(true,true);
      const inv=root.matrixWorld.clone().invert(),sets=new Map();
      root.traverse(m=>{
        if(!m.isMesh)return;
        for(let p=m.parent;p&&p!==root;p=p.parent)if(p===kick||cymbals.includes(p))return;
        if(!sets.has(m.material))sets.set(m.material,[]);
        sets.get(m.material).push(m)
      });
      for(const [material,meshes] of sets){
        if(meshes.length<2)continue;
        const xyz=[],norm=[],uvs=[],idx=[];
        for(const m of meshes){
          const matrix=new T.Matrix4().multiplyMatrices(inv,m.matrixWorld);
          const geo=m.geometry.clone().applyMatrix4(matrix),base=xyz.length/3;
          const attr=geo.attributes;
          for(const [arr,src] of [[xyz,attr.position],[norm,attr.normal],[uvs,attr.uv]])for(const n of src.array)arr.push(n);
          for(let j=0;j<(geo.index?geo.index.count:attr.position.count);j++)idx.push(base+(geo.index?geo.index.getX(j):j));
          geo.dispose();m.removeFromParent()
        }
        const merged=new T.BufferGeometry();
        for(const [key,arr,n] of [['position',xyz,3],['normal',norm,3],['uv',uvs,2]])merged.setAttribute(key,new T.Float32BufferAttribute(arr,n));
        merged.setIndex(idx);add(merged,material,0,0,0,root)
      }
    }
  }
  function buildStrings(g,isBass){
    // Neck is local +X. The saddle and nut define the speaking length.
    const maple=paint(0xd8994c,.12),rosewood=paint(0x392226,.08),iv=paint(0xffefce,.12);
    const lacquer=paint(isBass?0xcc2a20:0xeaa953,.27),rimCoat=paint(isBass?0x6a111b:0xa44218,.19);
    const chrome=paint(0xe5e6dc,.56),guard=isBass?iv:paint(0x301b20,.24);
    const n=isBass?5:6,bridge=-.552,nut=isBass?1.13:.895,L=nut-bridge;
    function panel(path,mat,z,d,b){
      const s=new T.Shape();s.moveTo(...path[0]);
      for(const p of path.slice(1)){if(p.length===2)s.lineTo(...p);else s.bezierCurveTo(...p)}
      s.closePath();
      return add(new T.ExtrudeGeometry(s,{depth:d,curveSegments:10,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:3}),mat,0,0,z,g)
    }
    function disc(x,y,z,r,m,d=.012){const p=cyl(r,d,m,x,y,z,g,14);p.rotation.x=PI/2;return p}
    const body=isBass?[
      [-.765,.006],[-.779,.213,-.637,.303,-.478,.297],[-.348,.293,-.315,.204,-.196,.243],
      [-.071,.289,.1,.302,.163,.225],[.197,.181,.13,.158,.043,.167],
      [-.052,.174,-.104,.094,-.037,.051],[-.036,-.05],[-.131,-.138,-.09,-.194,.018,-.187],
      [.098,-.184,.105,-.225,.021,-.257],[-.112,-.305,-.201,-.175,-.32,-.226],
      [-.59,-.359,-.764,-.24,-.765,.006]
    ]:[
      [-.771,.005],[-.759,.234,-.618,.331,-.448,.314],[-.352,.303,-.293,.197,-.19,.224],
      [-.024,.276,.074,.314,.136,.231],[.156,.194,.121,.182,.065,.186],
      [-.052,.192,-.12,.105,-.059,.045],[-.057,-.041],[-.134,-.128,-.083,-.201,.008,-.184],
      [.081,-.166,.089,-.231,.005,-.248],[-.158,-.282,-.204,-.163,-.34,-.25],
      [-.569,-.384,-.787,-.224,-.771,.005]
    ];
    panel(body,rimCoat,-.071,.115,.021);
    panel(body,lacquer,.045,.028,.012);
    panel([[-.551,.113],[-.402,.239,-.321,.137,-.185,.182],[-.068,.218,.009,.24,.055,.212],
      [-.064,.19,-.158,.154,-.108,.071],[-.103,-.081],[-.141,-.093,-.175,-.104,-.2,-.137],
      [-.325,-.222,-.479,-.233,-.553,-.18],[-.496,-.095],[-.501,.079]],guard,.086,.008,.002);
    for(const [u,v] of [[-.496,.119],[-.184,.154],[-.211,-.114],[-.484,-.172]])disc(u,v,.098,.008,steel,.004);
    const neckStart=-.125,heel=isBass?.092:.085,tip=isBass?.061:.059;
    const neck=[[neckStart,-heel],[nut,-tip],[nut,tip],[neckStart,heel]];
    panel(neck,maple,.029,.065,.005);
    panel(neck,rosewood,.096,.016,.002);
    const stockEnd=nut+(isBass?.388:.362);
    panel([[nut,-tip],[nut+.084,-.051,nut+.134,-.092,stockEnd-.1,-.093],
      [stockEnd+.021,-.136,stockEnd+.05,.007,stockEnd-.011,.027],
      [stockEnd-.071,.056,nut+.14,.079,nut+.031,.074],[nut,tip]],maple,.025,.067,.005);
    box(.018,tip*2+.009,.021,iv,nut,0,.119,g);
    let last=nut;
    for(let i=1;i<=(isBass?20:22);i++){
      const u=nut-L*(1-2**(-i/12)),w=tip+(heel-tip)*(nut-u)/(nut-neckStart);
      box(.0054,w*2,.006,chrome,u,0,.118,g);
      if([3,5,7,9,12,15,17,19,21].includes(i)){
        for(const v of i===12?[-.031,.031]:[0])disc((u+last)/2,v,.115,.0105,iv,.003)
      }
      last=u
    }
    box(.094,.183,.023,chrome,bridge-.012,0,.103,g);
    box(.023,.178,.022,steel,bridge-.052,0,.118,g);
    const pickups=isBass?[[-.414,0,5],[-.257,.031,3],[-.218,-.046,2]]:[[-.44,0,6],[-.306,0,6],[-.165,0,6]];
    for(const [u,v,count] of pickups){
      const width=count<=3?(count===2?.072:.102):.165;
      box(.058,width+.014,.023,isBass?black:iv,u,v,.11,g);
      for(let j=0;j<count;j++)disc(u,v+(j-(count-1)/2)*(isBass?.0306:.025),.123,.0065,steel,.005)
    }
    for(const [u,v] of (isBass?[[-.545,-.157],[-.432,-.195],[-.335,-.175]]:[[-.475,-.158],[-.38,-.165],[-.296,-.134]])){
      disc(u,v,.106,.031,black,.029);disc(u,v,.126,.024,isBass?chrome:iv);
      box(.017,.005,.004,black,u+.007,v,.133,g)
    }
    if(!isBass)rod([-.545,.032,.137],[-.297,-.089,.156],.006,chrome,g);
    for(let j=0;j<n;j++){
      const v=.5-j/(n-1),vy=v*.136,ny=v*(isBass?.092:.092),sx=bridge+(j%3)*.006;
      const tx=nut+.05+j*(stockEnd-nut-.096)/(n-1),ty=.047-.068*j/(n-1);
      const gauge=(isBass?.0047:.0034)-j*(isBass?.00056:.00032);
      box(.046,isBass?.027:.019,.016,steel,sx,vy,.124,g);
      if(!isBass)rod([sx-.023,vy,.14],[nut,ny,.134],gauge,chrome,g);
      rod([nut,ny,.134],[tx,ty,.121],gauge,chrome,g);
      disc(tx,ty,.105,isBass?.021:.014,steel,.024);
      disc(tx,ty,.122,isBass?.012:.009,chrome,.014);
      rod([tx,ty,.05],[tx,ty+.087,.05],.009,steel,g);
      oval(g,tx,ty+.095,.05,isBass?.033:.022,.017,.026,chrome)
    }
    disc(-.778,0,.009,.021,steel,.032);disc(.135,.242,.018,.016,steel,.025)
  }
  function guitar(x,z,side){
    const root=group(x,.052,z,spareGuitar);root.rotation.y=-side*.38;
    const g=group(-.094,1.196,.017,root);g.rotation.z=PI/2+side*.124;g.rotation.x=-.061;
    g.scale.setScalar(1.346);buildStrings(g,false);
    for(const k of [-1,1]){
      rod([0,.46,-.184],[k*.397,.027,.178],.023,black,root);
      rod([k*.211,.167,-.134],[k*.211,.167,.182],.025,black,root);
      rod([k*.211,.167,.182],[k*.211,.239,.193],.028,dark,root)
    }
    rod([0,.46,-.184],[0,.028,-.488],.024,black,root);
    rod([0,.304,-.184],[-.154,1.48,-.203],.026,dark,root)
  }
  guitar(5.65,.14,1);
  function mic(x,z){
    const g=group(x,0,z);
    cyl(.32,.055,black,0,.075,0,g);cyl(.028,2.58,steel,0,1.37,0,g);
    cyl(.055,.25,black,0,1.68,0,g);rod([-.35,2.33,.06],[.41,3,-.07],.023,steel,g);
    rod([.28,2.88,-.08],[.68,3.03,.02],.074,dark,g);
    add(new T.SphereGeometry(.111,16,12),steel,.67,3.03,.02,g);
    const cable=new T.CatmullRomCurve3([new T.Vector3(.28,2.89,0),new T.Vector3(-.16,2.75,0),new T.Vector3(-.3,1.7,0),new T.Vector3(.04,.1,.11),new T.Vector3(1.6,.06,.76),new T.Vector3(3,.045,.5)]);
    add(new T.TubeGeometry(cable,38,.016,7,false),black,0,0,0,g)
  }
  
  // Keep the aisle clear for the front row.
  const lounge=group(0,0,-3.93);
  for(const s of [-1,1]){
    const lamp=group(s*4.54,0,0,lounge);
    cyl(.28,.08,gold,0,.09,0,lamp);cyl(.038,2.38,gold,0,1.22,0,lamp);
    add(new T.CylinderGeometry(.34,.57,.68,24),warm,0,2.48,0,lamp);
    for(const [y,r] of [[2.15,.568],[2.82,.34]])hoop(r,.015,gold,0,y,0,lamp).rotation.x=PI/2;
    for(let q=0;q<18;q++){
      const a=q*PI/9;rod([.57*Math.cos(a),2.15,.57*Math.sin(a)],[.34*Math.cos(a),2.82,.34*Math.sin(a)],.006,gold,lamp)
    }
    glow(0,2.38,.54,2.5,0xffbd74,.62,lamp);
  }
  const couch=group(-2.88,0,-1.55);
  const leather=paint(0x8a4b32,.23);
  for(let k=-1;k<=1;k++){box(1.06,.43,1.34,leather,k*1.09,.48,0,couch);box(1.05,1.06,.36,leather,k*1.09,1.01,-.53,couch).rotation.x=-.17}
  for(let s of [-1,1])box(.28,.76,1.37,leather,s*1.73,.64,0,couch);
  const overhead=new T.HemisphereLight(0xffe7dd,0x513449,.93);world.add(overhead);
  const key=new T.DirectionalLight(0xffeedb,1.92);key.position.set(-4,8,5);world.add(key);
  key.castShadow=true;key.shadow.mapSize.set(1536,1536);
  Object.assign(key.shadow.camera,{left:-8,right:8,top:7,bottom:-6,near:.4,far:28});
  key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00036;key.shadow.normalBias=.022;
  deckFloor.receiveShadow=carpet.receiveShadow=true;
  const rim=new T.PointLight(0xff5825,54,13);rim.position.set(0,3,-3.8);stage.add(rim);
  const fill=new T.PointLight(0xffcc77,22,10);fill.position.set(3,4.1,2.1);stage.add(fill);
  const fixtures=[];
  for(let i=0;i<7;i++){
    const x=[-5.97,-4.86,-3.18,0,3.18,4.86,5.97][i],z=-3.42;
    const g=group(x,i===3?7.4:6.72,z);g.visible=i!==3;cyl(.24,.52,black,0,-.1,0,g);cyl(.201,.032,white,0,-.38,0,g);
    const beamMat=new T.ShaderMaterial({uniforms:{tone:{value:new T.Color(0xff7744)},strength:{value:.17}},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 coord; varying float edge;void main(){vec3 eye=normalize(-(modelViewMatrix*vec4(position,1.)).xyz);edge=abs(dot(normalize(normalMatrix*normal),eye));coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 coord;varying float edge; uniform vec3 tone; uniform float strength;void main(){float u=coord.y;float haze=smoothstep(0.,.56,u)*(.24+.76*u*u)*smoothstep(.0,.88,edge);gl_FragColor=vec4(tone,strength*haze);}'});
    const beam=add(new T.CylinderGeometry(.15,1.35,6.38,36,6,true),beamMat,0,-3.58,0,g);
    const shine=glow(0,-.42,.1,1.85,0xffde99,.84,g);
    fixtures.push({g,beam,shine,beamMat})
  }
  const dust=new Float32Array(1300*3);
  for(let i=0;i<dust.length;i+=3){dust[i]=(Math.random()-.5)*13;dust[i+1]=Math.random()*7;dust[i+2]=Math.random()*7.7-5}
  const specks=new T.BufferGeometry();specks.setAttribute('position',new T.BufferAttribute(dust,3));
  const motes=new T.Points(specks,new T.PointsMaterial({color:0xffdbb3,size:.016,transparent:true,opacity:.52,depthWrite:false}));stage.add(motes);

  box(14,.55,9.55,dark,0,-.39,-1.4);
  box(13.90,.073,9.52,strip,0,-.34,-1.36);
  box(13.85,.17,9.54,black,0,-.73,-1.4);
  for(const side of [-1,1]){
    box(.25,7.42,4.6,dark,side*6.82,3.4,-3.87);
    box(.14,7.34,.15,steel,side*6.81,3.42,-1.55);
    box(.056,7.23,.065,strip,side*6.7,3.42,-1.46);
    for(let j=0;j<12;j++)box(.36,.108,.18,steel,side*6.55,.4+j*.48,-3.1,sideRail);
    for(let k=0;k<2;k++){
      const mon=group(side*(4.53+k*.91),.28,2.67,monitors);
      mon.rotation.x=-.48;box(.85,.5,.55,black,0,0,0,mon);box(.74,.37,.035,cloth,0,0,.29,mon)
    }
    box(.14,.84,.18,gold,side*6.75,-.31,3.39)
  }
  for(let x=-6.35;x<=6.36;x+=.35)box(.15,.044,.04,warm,x,-.18,3.39);
  const band=group(0,0,0);
  const red=knit(0xb62830),tan=knit(0xcd8956,.004),blue=knit(0x254956),ivory=knit(0xffe6c8,.003),inky=paint(0x17151c),yellow=knit(0x282534),pink=paint(0xe89692);
  const piping=paint(0xd9b384,.31),chest=knit(0xe8d6b8),trimBlack=knit(0x151625),silk=knit(0xab6144);
  const micMesh=texture(256,128,(c,w,h)=>{
    c.fillStyle='#393944';c.fillRect(0,0,w,h);c.strokeStyle='#c7c0ac';c.lineWidth=1.6;
    for(let x=-h;x<=w+h;x+=7)for(let dir of [-1,1]){c.beginPath();c.moveTo(x,0);c.lineTo(x+dir*h,h);c.stroke()}
  });
  const capsule=new T.MeshStandardMaterial({map:micMesh,roughness:.38,metalness:.67,envMapIntensity:1.3});
  function oval(g,x,y,z,w,h,d,m){
    // Tiny studs and buttons use fewer rings. Geometry stays fixed through camera moves.
    const radius=Math.max(w,h,d),n=radius<.032?12:radius<.082?16:radius<.185?22:32;
    const part=add(shape('ball'+n,()=>new T.SphereGeometry(1,n,Math.ceil(.75*n))),m,x,y,z,g);
    part.scale.set(w,h,d);return part
  }
  const figures=[];
  const blush=paint(0xf59175),velvet=paint(0x431320),earBrown=paint(0x713827),lens=paint(0x111526,.28);
  const starGeo=shape('singerStar',()=>{
    const s=new T.Shape();
    for(let j=0;j<10;j++){
      const r=j%2?.45:1,x=Math.sin(j*PI/5)*r,y=Math.cos(j*PI/5)*r;
      if(j)s.lineTo(x,y);else s.moveTo(x,y)
    }
    s.closePath();return new T.ShapeGeometry(s)
  });
  function star(g,x,y,z,r,m){add(starGeo,m,x,y,z,g).scale.setScalar(r)}
  // After cloning the sets, each eye has its own lid curves. Clip all optical
  // surfaces in the same eye-local frame, including the white and catchlights.
  function makeLids(root,iris,kind,side){
    const unit=kind==='bear'?.89:1,wing=kind==='rabbit'||kind==='cat';
    const rim=root.children.find(o=>o!==iris&&o.isGroup);
    const whiteBall=rim.children[1];
    for(const piece of rim.children)piece.visible=piece===whiteBall;
    const inverse=new T.Matrix4(),profile=new T.Vector4(),bend={value:0};
    const shields={lidWorld:{value:inverse},lidProfile:{value:profile},lidBend:bend};
    const localEye=()=>inverse.copy(root.matrixWorld).invert();
    function shadeEye(node){
      if(!node.isMesh)return;
      const material=node.material=node.material.clone();
      node.onBeforeRender=localEye;
      material.customProgramCacheKey=()=> 'br-ocular-arc-03';
      material.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,shields);
        shader.vertexShader='uniform mat4 lidWorld; varying vec2 lidPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\nlidPoint=(lidWorld*modelMatrix*vec4(transformed,1.0)).xy;');
        shader.fragmentShader='uniform vec4 lidProfile; uniform float lidBend; varying vec2 lidPoint;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          float lidU=lidPoint.x*lidProfile.x;
          float lidH=1.0-lidU*lidU;
          float lidArc=lidBend*lidH+lidProfile.w*lidU;
          float lidRound=sqrt(max(0.0,lidH));
          if(lidH<=0.0||lidPoint.y>lidArc+lidProfile.y*lidRound||lidPoint.y<lidArc+lidProfile.z*lidRound)discard;
        `);
      }
    }
    shadeEye(whiteBall);iris.traverse(shadeEye);
    // Each ribbon follows the convex cornea. Its endpoints taper into the
    // canthi, so the outer flick remains continuous when the eyelids meet.
    const N=40,rows=2*(N+1),coords=new Float32Array(rows*2*3),index=[];
    const arcX=new Float32Array(N+1),arcY=new Float32Array(N+1);
    for(let i=0;i<=N;i++){
      arcX[i]=-Math.cos(PI*i/N);arcY[i]=Math.sin(PI*i/N);
      if(!i)continue;
      for(let j=0;j<=rows;j+=rows){
        const v=j+2*i;
        index.push(v-2,v-1,v,v,v-1,v+1)
      }
    }
    const edgeGeo=new T.BufferGeometry(),pos=new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage);
    edgeGeo.setIndex(index);edgeGeo.setAttribute('position',pos);
    const lineMat=new T.MeshBasicMaterial({side:T.DoubleSide,color:kind==='panda'?0x0d0a16:kind==='rabbit'?0x381a26:0x22131c});
    const lashes=add(edgeGeo,lineMat,0,0,0,root);lashes.name=kind+'-lashes-'+side;lashes.frustumCulled=false;
    const update=(aperture,smile,closure,effort)=>{
      const shut=closure>=.967,open=shut?0:1-closure;
      whiteBall.visible=iris.visible=!shut;
      whiteBall.castShadow=false;
      const squeeze=smile*smile,near=1-open;
      const arc=unit*((-.031+.085*smile+.013*effort)*near+(.022*squeeze+.008*effort)*open);
      const tilt=unit*(.003+.015*effort-.009*smile);
      const up=unit*open*(.118*aperture-.035*squeeze-.036*effort);
      const low=unit*open*(-.120*aperture+.070*squeeze+.025*effort);
      const radius=.113*unit;
      profile.set(side/radius,up,low,tilt);bend.value=arc;
      for(let i=0;i<=N;i++){
        const u=arcX[i],r=arcY[i],h=r*r,base=arc*h+tilt*u;
        const outer=Math.max(0,(u-.82)/.18),flick=outer*outer;
        const x=u*side*radius;
        for(let row=0;row<2;row++){
          const y=base+(row?low:up)*r;
          const thick=unit*(row?.005*open:(.0115+.003*effort+.002*near))*(.20+.80*Math.sqrt(r));
          const z=unit*(.018+.048*Math.sqrt(Math.max(0,h-(y/(.131*unit))**2)));
          const v=2*i+rows*row;
          const tail=row?0:flick*unit*(wing?.021:.010)*(.43+.57*open);
          pos.setXYZ(v,x,y-thick,z);
          pos.setXYZ(v+1,x+side*tail,y+thick+tail*(wing?.96:.7),z+.0008)
        }
      }
      pos.needsUpdate=true
    };
    update(1,0,0,0);return update
  }
  // Blender cages with authored relative shape keys. Morph normals follow each key;
  // only immutable buffers are shared between the sets.
  const sculptCache=new Map();
  function addSculpt(name,parent,mat){
    let geo=sculptCache.get(name);
    if(!geo){
      const read=(str,Type=Int16Array)=>{
        const binary=atob(str),buf=new Uint8Array(binary.length);
        for(let j=0;j<binary.length;j++)buf[j]=binary.charCodeAt(j);
        return new Type(buf.buffer)
      };
      const src=SCULPT[name];
      const points=Float32Array.from(read(src.p),x=>x*.00005);
      const pigment=Float32Array.from(read(src.c,Uint8Array),x=>x<10.314?x/3294.6:((x/255+.055)/1.055)**2.4);
      const uv=new Float32Array(points.length/3*2);
      for(let i=0;i<points.length/3;i++){
        uv[i*2]=.5+points[i*3]*.63;uv[i*2+1]=.45+points[i*3+1]*.67
      }
      geo=new T.BufferGeometry();geo.name=name;
      geo.setIndex(new T.BufferAttribute(read(src.i,Uint16Array),1));
      geo.setAttribute('position',new T.BufferAttribute(points,3));
      geo.setAttribute('color',new T.BufferAttribute(pigment,3));
      geo.setAttribute('uv',new T.BufferAttribute(uv,2));
      geo.computeVertexNormals();
      if(src.coat)geo.setAttribute('coatWeight',new T.BufferAttribute(read(src.coat,Uint8Array),1,true));
      if(src.d){
        const baseNormals=geo.attributes.normal.array;
        geo.morphTargetsRelative=true;
        const mp=geo.morphAttributes.position=[],mn=geo.morphAttributes.normal=[];
        const tmp=new T.BufferGeometry();tmp.setIndex(geo.index);
        const pos=new T.BufferAttribute(new Float32Array(points.length),3);
        tmp.setAttribute('position',pos);
        for(const [key,raw] of Object.entries(src.d)){
          const pack=read(raw),delta=new Float32Array(points.length),dn=new Float32Array(points.length);
          for(let j=0;j<pack.length;j+=4){
            const v=3*pack[j];
            for(let c=0;c<3;c++)delta[v+c]=pack[j+1+c]/45000
          }
          for(let j=0;j<points.length;j++)pos.array[j]=points[j]+delta[j];
          tmp.computeVertexNormals();
          const adjusted=tmp.attributes.normal.array;
          for(let j=0;j<points.length;j++)dn[j]=adjusted[j]-baseNormals[j];
          const p=new T.BufferAttribute(delta,3),n=new T.BufferAttribute(dn,3);
          p.name=n.name=key;mp.push(p);mn.push(n)
        }
        tmp.dispose()
      }
      sculptCache.set(name,geo)
    }
    if(SCULPT[name].atlas){
      const map=loader.load('data:image/png;base64,'+SCULPT[name].atlas);
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      mat.map=map;mat.bumpScale=.00018;
      mat.customProgramCacheKey=()=> 'br-velvet-uv5';
      mat.onBeforeCompile=shader=>{
        shader.vertexShader='attribute float coatWeight; varying float pigmentMix;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npigmentMix=coatWeight;');
        shader.fragmentShader='varying float pigmentMix;\n'+shader.fragmentShader.replace('#include <map_fragment>','').replace('#include <color_fragment>','diffuseColor.rgb*=mix(vColor.rgb,texture2D(map,vMapUv).rgb,pigmentMix);');
      }
    }
    const mesh=add(geo,mat,0,0,0,parent);
    mesh.name=name;mesh.userData.sourceMesh=name;
    return mesh
  }
  function makeVoiceFace(actor,kind){
    const mesh=actor.head.getObjectByName(kind+'.Face');
    const targets=mesh.morphTargetInfluences,keys=mesh.morphTargetDictionary;
    const billJaw=actor.head.getObjectByName(kind+'.MaskJaw');
    const clamp=x=>Math.max(0,Math.min(1,x));
    return ({open,round,curve,asym,effort,smile,listen,spread=0,vocal=null})=>{
      const seal=vocal?.seal||0;
      const lipTuck=(vocal?.dental||0)*.73;
      targets[keys.JawOpen]=clamp(open+.02*smile*(1-seal));
      targets[keys.Pucker]=clamp(round*.94)*(1-.73*seal);
      targets[keys.Spread]=clamp(spread+.15*smile);
      targets[keys.CheekRaise]=clamp(smile+.045*listen);
      targets[keys.BrowPress]=clamp(.69*effort+Math.max(0,-curve)*6);
      targets[keys.Asymmetry]=Math.min(1,Math.max(-1,asym*.76));
      targets[keys.LipSeal]=seal;
      targets[keys.Fricative]=Math.min(open*1.48,lipTuck+.27*(vocal?.tongue||0));
      billJaw.rotation.x=.014+clamp(open*(1-.9*seal))*(.337+.064*round)+.022*smile*(1-seal);
      billJaw.rotation.z=.014*asym*open;
      actor.articulation={jaw:open,round,seal,spread,smile,effort}
    }
  }

  // BEGIN STRINGS AND KEYS
  // Poses are a pure function of the transport. The audio can be paused, sought or scrubbed.
  function setupStringsKeys(actors,piano,keyMeshes,room){
    const T3=T, cat=actors[1],panda=actors[3];
    const instrument=cat.torso.getObjectByName('cat-five-string');
    const limits=TRACKS[room];
    const perf=typeof BAND_SCORE==='undefined'?{keys:[],bass:[]}:BAND_SCORE;
    const V=(...x)=>new T3.Vector3(...x), clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
    const ease=x=>{x=clamp(x);return x*x*(3-2*x)}, mix=(a,b,t)=>a+(b-a)*t;
    const finiteEvents=(a,lo,hi)=>(a||[]).filter(e=>e.length>=4&&e.slice(0,4).every(Number.isFinite)&&e[0]>=limits.start&&e[0]<limits.end)
      .map(([t,n,v,duration])=>{
        n=Math.round(n);
        if(n<lo)n+=12*Math.ceil((lo-n)/12);
        if(n>hi)n-=12*Math.ceil((n-hi)/12);
        return {t,n,v:clamp(v,.025,1),end:Math.min(limits.end,t+clamp(duration,.048,4.6))}
      }).sort((a,b)=>a.t-b.t);
    function at(events,t){
      let a=0,b=events.length;
      while(a<b){let m=(a+b)>>1;if(events[m].t<=t)a=m+1;else b=m}
      return a-1
    }
    const times=(a,b,t)=>ease((t-a)/Math.max(.0001,b-a));
    const posOrHold=(events,t,rest)=>{
      const k=at(events,t),a=events[k]||rest,b=events[k+1];
      if(!b)return {a,b:a,w:0,index:k};
      return {a,b,w:times(b.prepare,b.settle,t),index:k}
    };

    // Four fretting fingers, with a low B, E, A, D and G tuning. Consecutive notes are
    // optimised together so that changing strings is preferable to an impossible wrist jump.
    const saddle=-.552,nut=1.13,scale=nut-saddle;
    const fretX=n=>saddle+scale*2**(-n/12);
    const stringY=(s,x)=>(.5-s/4)*mix(.136,.092,clamp((x-saddle)/scale));
    const gauge=s=>.0047-s*.00056;
    const bridgeX=s=>saddle+(s%3)*.006-.023;
    const zString=(s,x)=>mix(.14,.134,clamp((x-bridgeX(s))/(nut-bridgeX(s))));
    const bassBase=room===2?[22,28,33,38,43]:[23,28,33,38,43],fretOffsets=[.088,.031,-.028,-.086];
    function assignBass(){
      const events=[];
      for(const e of finiteEvents(perf.bass,bassBase[0],63)){
        const a=events[events.length-1];
        if(a&&e.t-a.t<.041){if(e.v>a.v)events[events.length-1]=e}
        else events.push(e)
      }
      let prev=[];
      for(const [k,e] of events.entries()){
        const row=[];
        for(let s=0;s<5;s++){
          const fret=e.n-bassBase[s];
          if(fret<0||fret>20)continue;
          const fretPos=fretX(fret),x=fretPos+Math.min(.022,(fretX(Math.max(0,fret-1))-fretPos)*.29);
          for(let f=0;f<4;f++){
            if(fret===0&&f>0)continue;
            const cx=fret===0?.65:clamp(x-fretOffsets[f],.091,.976);
            let base= .081*Math.abs(fret-7)+1.19*Math.max(0,fret-14)+.122*Math.abs(f-1.4);
            if(fret===0)base=.78;
            if(fret>0)base+=28*Math.abs(x-cx-fretOffsets[f]);
            let best=Infinity,back=null;
            for(const b of prev){
              const dt=Math.max(.065,e.t-events[k-1].t);
              const travel=Math.abs(cx-b.cx);
              const cost=b.cost+(.76+Math.min(2,.36/dt))*(1.88*travel+4.5*travel*travel)
                +.17*Math.abs(s-b.s)+.08*Math.abs(f-b.f)
                +(fret===b.fret&&f!==b.f?.33:0)
                +(e.n!==events[k-1].n&&f===b.f&&s===b.s?.265:0);
              if(cost<best){best=cost;back=b}
            }
            row.push({s,f,fret,x,cx,fretPos,cost:base+(back?best:0),back})
          }
        }
        prev=row
      }
      let best=prev.sort((a,b)=>a.cost-b.cost)[0];
      for(let i=events.length-1;i>=0;i--){
        const {s,f,fret,x,cx,fretPos}=best;
        Object.assign(events[i],{s,f,fret,x,cx,fretPos,pluck:i%2});
        best=best.back
      }
      for(const [i,e] of events.entries()){
        const prev=events[i-1],next=events[i+1];
        if(e.fret===0)e.cx=prev?prev.cx:next?.cx??.62;
        const dt=prev?e.t-prev.t:.34;
        const reach=clamp(.125+Math.abs(e.cx-(prev?.cx??.58))*.48,.105,.325);
        const same=prev&&prev.f===e.f&&prev.s===e.s&&prev.fret===e.fret&&prev.end>e.t-.12;
        e.prepare=e.t-Math.min(.85*dt,reach);
        e.settle=e.t-Math.min(.024,dt*.14);
        e.arrive=e.t-Math.min(.064,dt*.46);
        e.touch=e.t-Math.min(.022,dt*.12);
        e.release=Math.max(e.t+.026,e.end-.024);
        e.off=e.release+.044;
        e.strikeTail=Math.min(e.end+.025,next?next.t-.013:Infinity);
        if(prev){
          const swivel=Math.abs(e.cx-prev.cx);
          const clear=Math.min(e.arrive,e.prepare+.052*Math.max(0,1-swivel/.27));
          prev.off=Math.min(prev.off,Math.max(prev.t+.022,clear));
          prev.release=Math.min(prev.release,Math.max(prev.t+.014,prev.off-.042));
          if(same){prev.off=e.t+.01;prev.release=e.t+.003;e.arrive=e.t-.08;e.touch=e.t-.075}
        }
      }
      return events
    }
    const bassEvents=assignBass();
    const restingBass={t:-1000,s:1,pluck:0,fret:0,cx:.584,x:.527,f:1,v:0,release:-100,arrive:-100,touch:-99,end:-100};
    const guitarTones=Array.from({length:5},(_,s)=>bassEvents.filter(n=>n.s===s));
    const pickingRuns=[0,1].map(f=>bassEvents.filter(n=>n.pluck===f));

    // The 36 ivory keys and 25 accidentals are in chromatic order, C2 through C7.
    // The audience sees the performer's left hand on screen right.
    if(keyMeshes.length!==61)throw Error('Expected a 61-key instrument, got '+keyMeshes.length);
    const keys=keyMeshes.map((m,index)=>{
      const accidental=m.scale.z<.25;
      m.name='stage-key-'+(index+36);
      return {m,accidental,n:index+36,x:m.position.x,y:m.position.y,z:m.position.z,r:m.scale.y*.5,
        hinge:.015,omega:0,press:0}
    });
    // Notched ivory keys turn on their original hinge axes. The cutouts leave physical
    // clearance for the accidentals as the two independently swing through their travel.
    for(const [j,k] of keys.entries()){
      const width=k.m.scale.x,depth=k.m.scale.z,h=k.m.scale.y;
      const low=k.x-width*.5,high=k.x+width*.5;
      const left=keys[j+1],right=keys[j-1],gap=.0014;
      const notchL=left?.accidental?Math.max(0,left.x+left.m.scale.x*.5+gap-low):0;
      const notchR=right?.accidental?Math.max(0,high-right.x+right.m.scale.x*.5+gap):0;
      const id=k.accidental?'ebony-key':'ivory-key-'+notchL.toFixed(4)+'-'+notchR.toFixed(4);
      k.m.geometry=shape(id,()=>{
        const outline=new T3.Shape(),bevel=k.accidental?.0017:.0011;
        const x0=-width*.5+bevel,x1=-x0,z0=-depth*.5+bevel,z1=-z0;
        const shoulder=-.1788-k.z;
        // Extrude in XY, then rotate local extrusion into the key's thickness.
        const vertex=(x,z)=>outline.lineTo(x,-z);
        outline.moveTo(x0,-z0);vertex(x1,z0);
        if(!k.accidental&&notchR>0){vertex(x1,shoulder);vertex(x1-notchR,shoulder)}
        vertex(x1-(k.accidental?0:notchR),z1);vertex(x0+(k.accidental?0:notchL),z1);
        if(!k.accidental&&notchL>0){vertex(x0+notchL,shoulder);vertex(x0,shoulder)}
        outline.closePath();
        const g=new T3.ExtrudeGeometry(outline,{depth:h-2*bevel,bevelEnabled:true,
          bevelThickness:bevel,bevelSize:bevel*.85,bevelSegments:2,curveSegments:2});
        g.translate(0,0,-h*.5+bevel);g.rotateX(-PI*.5);
        g.scale(1/width,1/h,1/depth);
        return g
      })
    }
    const offsets=[-.134,-.055,.011,.068,.124], masks=[[],[],[],[],[],[]];
    for(let mask=0;mask<32;mask++){
      const fingers=[0,1,2,3,4].filter(f=>mask&(1<<f));masks[fingers.length].push(fingers)
    }
    function handFit(notes,side,prior){
      if(!notes.length)return [{x:prior,notes:[],cost:0}];
      if(notes.length>5||notes[0].key.x-notes[notes.length-1].key.x>.502)return [];
      const variants=[];
      for(const mask of masks[notes.length]){
        const fingers=side===1?[...mask].reverse():mask;
        const candidate=notes.map((e,j)=>e.key.x-side*offsets[fingers[j]]);
        const mean=candidate.reduce((s,x)=>s+x,0)/candidate.length;
        const x=clamp(mean,-1.004,1.004);
        let cost=Math.abs(x-.315*side)*.26+Math.max(0,-x*side-.139)*2.7;
        for(let j=0;j<notes.length;j++){
          const f=fingers[j],stretch=Math.abs(x-candidate[j]),b=notes[j].key.accidental;
          cost+=47*stretch*stretch+Math.max(0,stretch-.111)*49;
          if(b&&(f===0||f===4))cost+=.226;
          if(notes.length===1)cost+=.065*Math.abs(f-1.72);
          if(j>0){
            const separation=notes[j-1].key.x-notes[j].key.x;
            cost+=.029*Math.abs(Math.abs(fingers[j]-fingers[j-1])-separation/.061)
          }
        }
        variants.push({cost,x,notes:notes.map((e,j)=>({...e,f:fingers[j]}))})
      }
      return variants.sort((a,b)=>a.cost-b.cost).slice(0,5)
    }
    function arrangeKeys(){
      const groups=[];
      for(const e of finiteEvents(perf.keys,36,96)){
        e.key=keys[e.n-36];
        let chord=groups[groups.length-1];
        if(!chord||e.t-chord.t>.042){chord={t:e.t,notes:[]};groups.push(chord)}
        const other=chord.notes.find(n=>n.n===e.n);
        if(other){other.v=Math.max(e.v,other.v);other.end=Math.max(e.end,other.end)}
        else chord.notes.push(e)
      }
      const left=[],right=[];
      // Explore several continuous fingerings over the full phrase. A sparse lead-in can be
      // taken with the other hand, leaving time for a long jump in the following chord.
      const rest=(x,t=-10)=>({t,x,notes:[],cost:0});
      let beam=[{l:rest(.391),r:rest(-.216),value:0,back:null}];
      const transition=(prev,now,t)=>{
        if(!now.notes.length&&prev.x===now.x)return 0;
        const dx=Math.abs(now.x-prev.x),dt=Math.max(.057,t-prev.t);
        const speed=dx/Math.min(.48,dt+.016);
        let score=dx*.77+dx*dx*3.1+.09*speed+.89*Math.max(0,speed-.94)**2;
        if(dt<.407){
          for(const a of prev.notes)for(const b of now.notes){
            if(a.n===b.n)score+=a.f===b.f?-.081:.038;
            if(a.f===b.f){
              const v=Math.abs(a.key.x-b.key.x)/(dt+.011);
              score+=.28*Math.max(0,v-1.21)**2
            }
          }
        }
        return score
      };
      for(const c of groups){
        const notes=c.notes.sort((a,b)=>b.v-a.v).slice(0,10).sort((a,b)=>a.n-b.n);
        const choices=[];
        while(notes.length&&!choices.length){
          for(let k=Math.max(0,notes.length-5);k<=Math.min(5,notes.length);k++){
            const L=handFit(notes.slice(0,k),1,0),R=handFit(notes.slice(k),-1,0);
            for(const l of L)for(const r of R){
              let cost=l.cost+r.cost;
              if(l.notes.length&&r.notes.length){
                const gap=l.x-r.x;
                if(gap<.194)continue;
                cost+=Math.max(0,.347-gap)**2*41;
                if(notes.length<=2&&notes[0].key.x-notes[notes.length-1].key.x<.236)cost+=.42
              }else if(notes.length>2)cost+=.06;
              choices.push({l,r,cost})
            }
          }
          if(!choices.length)notes.splice(notes.indexOf(notes.reduce((a,b)=>a.v<b.v?a:b)),1)
        }
        if(!choices.length)continue;
        const candidates=[];
        for(const option of choices){
          let best=Infinity,take;
          for(const last of beam){
            const a=option.l.notes.length?option.l:last.l,b=option.r.notes.length?option.r:last.r;
            let lx=a.x,rx=b.x;
            if(lx-rx<.307){
              if(!option.l.notes.length)lx=clamp(rx+.349,-.71,1.11);
              else if(!option.r.notes.length)rx=clamp(lx-.349,-1.11,.71);
              else {const d=(.307-lx+rx)*.5;lx+=d;rx-=d}
            }
            const l=option.l.notes.length?{t:c.t,x:lx,notes:a.notes}:lx!==last.l.x?rest(lx,c.t):last.l;
            const r=option.r.notes.length?{t:c.t,x:rx,notes:b.notes}:rx!==last.r.x?rest(rx,c.t):last.r;
            let value=last.value+option.cost+transition(last.l,l,c.t)+transition(last.r,r,c.t);
            if(last.l!==l&&c.t-last.r.t<.34&&l.notes.some(a=>last.r.notes.some(b=>a.n===b.n)))value+=.156;
            if(last.r!==r&&c.t-last.l.t<.34&&r.notes.some(a=>last.l.notes.some(b=>a.n===b.n)))value+=.156;
            if(value<best){best=value;take={l,r,value,back:last}}
          }
          if(take)candidates.push(take)
        }
        candidates.sort((a,b)=>a.value-b.value);
        beam=candidates.slice(0,13)
      }
      for(let state=beam[0];state?.back;state=state.back){
        if(state.l!==state.back.l)left.push(state.l);
        if(state.r!==state.back.r)right.push(state.r)
      }
      left.reverse();right.reverse();
      const byKey=keys.map(()=>[]);
      function shapeHand(grips,init){
        const byFinger=Array.from({length:5},()=>[]);
        for(const [k,g] of grips.entries()){
          const prev=grips[k-1],gap=prev?g.t-prev.t:1;
          const shift=Math.abs(g.x-(prev?.x??init)),jump=times(.11,.33,shift);
          g.prepare=g.t-Math.min(gap*(.876+.083*jump),.166+.48*shift);
          g.settle=g.t-Math.min(gap*(.125-.074*jump),.015);
          for(const n of g.notes){
            const chain=byFinger[n.f];
            n.touchZ=n.key.accidental?-.143:(n.f===0?-.248:n.f===4?-.24:-.223);
            n.release=Math.min(n.end,n.t+1.64);
            chain.push(n);byKey[n.n-36].push(n)
          }
        }
        for(const chain of byFinger){
          for(const [i,n] of chain.entries()){
            const next=chain[i+1],prev=chain[i-1];
            const gap=prev?n.t-prev.t:1;
            n.downtime=n.t-Math.min(.025,gap*.15);
            n.off=n.release+.048;
            if(next){
              const interval=next.t-n.t;
              const jump=Math.abs(next.key.x-n.key.x)+Math.abs(next.touchZ-n.touchZ);
              const releaseSpace=clamp(.044+.47*jump,.045,.16);
              n.off=Math.min(n.off,next.t-Math.min(releaseSpace,interval*(.56+.24*times(.027,.145,jump))));
              n.release=Math.min(n.release,n.off-Math.min(.044,interval*.23,.56*(n.off-n.t)))
            }
          }
        }
        for(const [j,g] of grips.entries())for(const n of g.notes){
          for(let k=j+1;k<grips.length;k++){
            const b=grips[k];
            if(b.prepare>=n.off)break;
            const collision=b.notes.some(e=>e.n===n.n||e.f===n.f||
              (e.f-n.f)*(e.n-n.n)*(init>0?1:-1)>0||
              Math.abs(e.key.x-n.key.x)<Math.abs(e.f-n.f)*.038-.005);
            const offset=n.key.x-b.x-(init>0?1:-1)*offsets[n.f];
            if(Math.abs(n.key.x-b.x)>.201||Math.abs(offset)>.096||collision){
              const d=Math.abs(b.x-g.x);
              const cut=Math.max(n.t+.015,b.prepare+Math.min(.031,.0021/(d+.018)));
              n.off=Math.min(n.off,cut);
              n.release=Math.min(n.release,n.off-Math.min(.039,(n.off-n.t)*.53));break
            }
          }
        }
        return {grips,byFinger,init}
      }
      const shapes=[shapeHand(left,.391),shapeHand(right,-.216)];
      for(const chain of byKey){
        chain.sort((a,b)=>a.t-b.t);
        for(let k=1;k<chain.length;k++){
          const prev=chain[k-1],n=chain[k];
          n.downtime=Math.max(n.downtime,n.t-(n.t-prev.t)*.25);
          prev.off=Math.min(prev.off,n.downtime-.004);
          prev.release=Math.min(prev.release,prev.off-Math.min(.04,(prev.off-prev.t)*.45))
        }
      }
      for(const s of shapes){
        for(const g of s.grips)for(const n of g.notes)n.downtime=Math.max(n.downtime,g.settle-.006);
        // Carpus moves on a broader interval than finger contacts. Adjacent
        // arcs overlap at a fast run to preserve velocity through the handoff.
        s.wristAt=t=>{
          const k=at(s.grips,t-.066);
          let x=s.grips[k]?.x??s.init,last=x;
          for(let j=k+1;j<s.grips.length;j++){
            const g=s.grips[j];if(t<g.prepare-.074)break;
            x+=(g.x-last)*times(g.prepare-.074,g.settle+.061,t);last=g.x
          }
          return x
        };
        const xAt=s.wristAt;
        for(const chain of s.byFinger)for(const n of chain){
          n.arriveOffset=n.key.x-xAt(n.downtime);
          n.leaveOffset=n.key.x-xAt(n.off)
        }
      }
      return shapes
    }
    const assignments=arrangeKeys();
    // A single soft contact patch follows each finger on the instrument itself.
    // It fades out above the keys. The player remains lit independently of the patch.
    const contacts=typeof glowMap==='undefined'?null:(()=>{
      const g=new T3.BufferGeometry(),p=new T3.BufferAttribute(new Float32Array(10*12),3);
      const uv=[],idx=[],opacity=new T3.BufferAttribute(new Float32Array(40),1);
      for(let i=0;i<10;i++){
        const j=i*4;idx.push(j,j+2,j+1,j,j+3,j+2);uv.push(0,0,1,0,1,1,0,1)
      }
      g.setIndex(idx);g.setAttribute('position',p);g.setAttribute('uv',new T3.Float32BufferAttribute(uv,2));g.setAttribute('amount',opacity);
      const shader=new T3.ShaderMaterial({transparent:true,depthWrite:false,side:T3.DoubleSide,uniforms:{soft:{value:glowMap}},
        vertexShader:'attribute float amount; varying float fade; varying vec2 coords; void main(){fade=amount; coords=uv; gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);}',
        fragmentShader:'varying float fade; varying vec2 coords; uniform sampler2D soft; void main(){gl_FragColor=vec4(.08,.04,.065,fade*texture2D(soft,coords).a);}'});
      shader.forceSinglePass=true;
      const mesh=add(g,shader,0,0,0,piano);mesh.name='piano-contact-shadows';mesh.frustumCulled=false;
      return {p,opacity}
    })();

    // A glance leads a difficult change. All weights are evaluated at absolute audio time
    // and taper smoothly, so seeks and the reverse turn of a camera need no look history.
    function glanceTrack(events,restX,baseY,amount){
      const samples=[];
      let prev=null;
      for(const e of events){
        const x=e.x,dt=prev?e.t-prev.t:1,travel=Math.abs(x-(prev?.x??restX));
        const intensity=clamp(.14+amount*travel+.28*Math.min(1,dt/1.48)+.15*e.v);
        samples.push({t:e.t,x,peak:intensity,hold:clamp(e.hold??0,.1,.46)});
        prev=e
      }
      const idle={x:0,y:0,weight:0};
      return t=>{
        if(!Number.isFinite(t)||t<limits.start-.4||t>limits.end||!samples.length)return idle;
        const k=at(samples,t+.51);
        let total=0,peak=0,gx=0,gy=0;
        for(let j=k;j>=0&&samples[j].t>=t-1.18;j--){
          const e=samples[j],d=t-e.t;
          const w=e.peak*times(-.5,-.16,d)*(1-times(e.hold,e.hold+.64,d));
          total+=w;peak=Math.max(peak,w);gx+=w*e.x;gy+=w*(baseY+.082*Math.abs(e.x))
        }
        return total<.0001?idle:{x:clamp(gx/total,-.94,.94),y:clamp(gy/total,-.94,.04),weight:clamp(peak*.78+.084*total,0,.855)}
      }
    }
    cat.instrumentLook=glanceTrack(bassEvents.map(e=>({t:e.t,x:.05+e.cx*.91,hold:e.end-e.t,v:e.v})),.51,-.81,1.35);
    panda.instrumentLook=glanceTrack(assignments.flatMap(a=>a.grips.filter(g=>g.notes.length)
      .map(g=>({t:g.t,x:g.x*.91,hold:.195,v:Math.max(...g.notes.map(n=>n.v))})))
      .sort((a,b)=>a.t-b.t),0,-.89,.84);


    // Each hand is a single deforming mesh for the five digits, with a rounded dorsal
    // surface. The last hemisphere is centred exactly one fingertip radius from the key.
    const STRANDS=5,RINGS=15,SIDES=10,INK=paint(0x252737,.22);
    const knuckleSkin=paint(0xe9b783,.02),pandaSkin=paint(0x25242e,.03);
    const fur=new T3.MeshStandardMaterial({vertexColors:true,roughness:.71,envMapIntensity:.42});
    const commonX=V(1,0,0),commonY=V(0,1,0),commonZ=V(0,0,1),negY=V(0,-1,0);
    const digitColor=new T3.Color();
    function tubes(owner,name,count,rings,sides,material,tint){
      const g=new T3.BufferGeometry(),size=count*rings*sides,index=[];
      const coord=new T3.BufferAttribute(new Float32Array(size*3),3).setUsage(T3.DynamicDrawUsage);
      const normal=new T3.BufferAttribute(new Float32Array(size*3),3).setUsage(T3.DynamicDrawUsage);
      const color=tint?new T3.BufferAttribute(new Float32Array(size*3),3):null;
      const angles=Array.from({length:sides},(_,i)=>[Math.cos(tau*i/sides),Math.sin(tau*i/sides)]);
      for(let i=0;i<count;i++)for(let j=0;j<rings;j++)for(let k=0;k<sides;k++){
        const a=(i*rings+j)*sides+k,b=(i*rings+j)*sides+(k+1)%sides;
        if(j<rings-1)index.push(a,b,a+sides,b,b+sides,a+sides);
        if(tint){
          const c=tint(i,j,k);
          color.setXYZ(a,c.r,c.g,c.b)
        }
      }
      g.setAttribute('position',coord);g.setAttribute('normal',normal);g.setIndex(index);
      if(tint)g.setAttribute('color',color);
      const mesh=add(g,material,0,0,0,owner);mesh.frustumCulled=false;mesh.name=name;
      const nx=V(),ny=V(),tangent=V(),radial=V(),rest=V(0,-.60,.80),q0=new T3.Quaternion();
      function ring(i,j,p,forward,r,cosSlope=1,sinSlope=0,vertical=1){
        tangent.copy(forward).normalize();
        if(!j){
          if(name.startsWith('piano-'))nx.copy(commonX).applyQuaternion(q0.setFromUnitVectors(rest,tangent));
          else nx.copy(Math.abs(tangent.x)>.91?commonY:commonX)
        }
        nx.addScaledVector(tangent,-nx.dot(tangent));
        if(nx.lengthSq()<.00001){
          nx.copy(Math.abs(tangent.y)<.8?commonY:commonZ);nx.addScaledVector(tangent,-nx.dot(tangent))
        }
        nx.normalize();ny.crossVectors(tangent,nx).normalize();
        for(let k=0;k<sides;k++){
          const [co,si]=angles[k],pt=(i*rings+j)*sides+k;
          radial.copy(nx).multiplyScalar(co).addScaledVector(ny,si*vertical);
          coord.setXYZ(pt,p.x+r*radial.x,p.y+r*radial.y,p.z+r*radial.z);
          radial.normalize().multiplyScalar(cosSlope).addScaledVector(tangent,sinSlope);
          normal.setXYZ(pt,radial.x,radial.y,radial.z)
        }
      }
      return {mesh,ring,done(){coord.needsUpdate=normal.needsUpdate=true}}
    }
    function newPaw(owner,name,isCat){
      const base=group(0,0,0,owner);base.name=name;
      const mainColor=new T3.Color(isCat?0xe4ae7b:0x252431);
      const fingertip=new T3.Color(isCat?0xffe4bc:0x42404d);
      const fingerMesh=tubes(base,name+'-digits',STRANDS,RINGS,SIDES,fur,(_,j)=>{
        const rim=[.79,.91,.98,1.03,1,.91,1.02,1.025,.95,.95,1,1,1,1,1][j];
        return digitColor.copy(mainColor).lerp(fingertip,.66*ease((j-2)/9)).multiplyScalar(rim)
      });
      // A tapered carpus under the cuff, a curved metacarpal fan, and four
      // soft knuckle ridges. Their orientation follows the instrument's plane.
      const neck=name.endsWith('-fret'),keys=name.startsWith('piano-');
      const left=name==='piano-left';
      const palm=add(shape('player-dorsum-'+name,()=>{
        const g=new T3.SphereGeometry(1,48,30),p=g.attributes.position;
        const sq=(v,n)=>Math.sign(v)*Math.pow(Math.abs(v),n);
        for(let i=0;i<p.count;i++){
          const a=p.getX(i),b=p.getY(i),c=p.getZ(i);
          const u=sq(a,.81),v=sq(keys?c:neck?b:-b,.89),w=sq(keys?b:c,.82);
          const towardThumb=keys?(left?-u:u):u;
          const flap=Math.exp(-((v-.48)**2)/.235);
          const lobe=(1-Math.cos(u*13.4))*.5*flap;
          const arch=.086*(1-u*u)-.023*Math.cos(u*8.2);
          const width=1+.104*v+.034*flap-.126*(1-times(-.91,-.12,v));
          const X=u*width+.054*(1-v*v)*(keys?(left?-1:1):1);
          const Y=v*(.98+.045*lobe)+.046*towardThumb+.056*flap;
          const Z=w*(.872+.056*lobe+.08*flap+.135*(1-ease(1-towardThumb)))+
            arch+.112*v+.031*lobe+(neck?.115*v:0);
          if(keys)p.setXYZ(i,X,Z,Y);
          else p.setXYZ(i,X,neck?Y:-Y,Z)
        }
        g.computeVertexNormals();return g
      }),isCat?knuckleSkin:pandaSkin,0,0,0,base);
      palm.name=name+'-palm';
      const splines=Array.from({length:5},()=>({p:V(),axis:V(),dir:V(),
        path:keys?Array.from({length:12},()=>V()):null}));
      const fMeta=[];
      for(let i=0;i<5;i++){
        const ref=group(0,0,0,base);ref.name=name+'-tip-'+i;
        fMeta.push(ref)
      }
      // Three phalanges with unequal lengths in a moving flexion plane. The
      // measured pad stays on the key/string. Flexion takes up unused reach, so
      // a resting finger folds toward the palm rather than contracting like a spring.
      const e1=V(),e2=V(),kn=V(),dip=V(),L=V(),R=V(),T0=V(),T1=V(),T2=V();
      const template=keys?[.115,.134,.142,.132,.115]:neck?[.191,.192,.183,.166,.197]:[.135,.143,.132,.117,.134];
      const profile=[1.45,1.42,1.235,1.184,1.203,1.149,1.11,1.082,1.107,1.023,1.015,1];
      const slices=[0,.132,.253,.331,.409,.496,.587,.661,.741,.821,.91,1];
      function finger(i,start,midA,midB,end,r){
        const {p,axis}=splines[i];
        e1.subVectors(end,start);
        const d=Math.max(.0001,e1.length());e1.multiplyScalar(1/d);
        // The back of a keyboard hand faces upwards; fretting fingers must
        // clear the front of the neck and the thumb wraps around its back.
        // Keep the keyboard hinge axis transverse to the palm. Sideways
        // travel is distributed through the joints of each finger.
        if(keys)e2.set(0,e1.z,-e1.y);
        else if(neck)e2.set((1.48-i)*.088-.11,i===4?-.31:-.11,i===4?-1:1);
        else if(i===4)e2.subVectors(midA,start).add(T0.subVectors(midB,end));
        else e2.set(.065,-.29,1);
        e2.addScaledVector(e1,-e1.dot(e2));
        if(e2.lengthSq()<.0001)e2.copy(commonX).addScaledVector(e1,-e1.x);
        e2.normalize();
        const l0=template[i],length=clamp(l0+.12*(d-.74*l0),d*1.025,d*1.78);
        const f=d/length;
        // Solve cos(theta) for the three successive segment directions
        // theta / 0 / -theta. The first bone is longer than the last.
        const cosA=clamp((Math.sqrt(Math.max(0,.4352*.4352-4*.43*(.1348-f*f)))-.4352)/.86,0,1);
        const A=Math.acos(cosA),tilt=Math.atan2(.18*Math.sin(A),.32+.68*cosA);
        const d1=.43*length,d3=.25*length;
        kn.copy(start).addScaledVector(e1,d1*Math.cos(A-tilt)).addScaledVector(e2,d1*Math.sin(A-tilt));
        dip.copy(end).addScaledVector(e1,-d3*Math.cos(A+tilt)).addScaledVector(e2,d3*Math.sin(A+tilt));
        if(keys){
          // Curl white-note fingers over the ivory's front half, even when a
          // neighbouring accidental moves the hand further into the keybed.
          const limit=-.201+.098*times(-.211,-.144,end.z);
          const bound=z=>.5*(z+limit-Math.hypot(z-limit,.003));
          kn.z=bound(kn.z);dip.z=bound(dip.z);
          kn.x=mix(start.x,end.x,.406);dip.x=mix(start.x,end.x,.742)
        }
        T0.subVectors(kn,start);T1.subVectors(dip,kn);T2.subVectors(end,dip);
        for(let j=0;j<=11;j++){
          const u=slices[j];
          if(u<.30){p.copy(start).addScaledVector(T0,u/.43);axis.copy(T0)}
          else if(u<=.56){
            const a=(u-.30)/.26,b=1-a;
            L.copy(kn).addScaledVector(T0,-.13/.43);R.copy(kn).addScaledVector(T1,.13/.32);
            p.copy(L).multiplyScalar(b*b).addScaledVector(kn,2*b*a).addScaledVector(R,a*a);
            axis.copy(T0).multiplyScalar(b/.43).addScaledVector(T1,a/.32)
          }else if(u<.64){p.copy(kn).addScaledVector(T1,(u-.43)/.32);axis.copy(T1)}
          else if(u<=.86){
            const a=(u-.64)/.22,b=1-a;
            L.copy(dip).addScaledVector(T1,-.11/.32);R.copy(dip).addScaledVector(T2,.11/.25);
            p.copy(L).multiplyScalar(b*b).addScaledVector(dip,2*b*a).addScaledVector(R,a*a);
            axis.copy(T1).multiplyScalar(b/.32).addScaledVector(T2,a/.25)
          }else{p.copy(end).addScaledVector(T2,(u-1)/.25);axis.copy(T2)}
          if(j<3){
            // Blend the heel of the first phalanx below the dorsal surface.
            const u=j===0?1:j===1?.47:.114;
            p.lerp(palm.position,u*.245)
          }
          if(keys)splines[i].path[j].copy(p);
          else fingerMesh.ring(i,j,p,axis,profile[j]*r)
        }
        fMeta[i].position.copy(end);fMeta[i].userData.radius=r;
        if(!keys)finishDigit(i,T2,end,r)
      }
      function finishDigit(i,endAxis,end,r){
        const {p,dir}=splines[i];dir.copy(endAxis).normalize();
        for(let j=12;j<RINGS;j++){
          const theta=(j-11)*PI/6;
          p.copy(end).addScaledVector(dir,r*Math.sin(theta));
          fingerMesh.ring(i,j,p,dir,Math.max(.00012,r*Math.cos(theta)),Math.cos(theta),Math.sin(theta))
        }
      }
      // A small sideways bend clears neighbouring phalanges during chord
      // changes. The end points are fixed, including fingers holding a note.
      const weights=[0,.19,.48,.74,.91,1,.98,.90,.77,.59,.34,0];
      function finishKeys(){
        for(let pass=0;pass<9;pass++){
          let clear=true;
          for(let i=1;i<5;i++){
            const a=splines[i-1].path,b=splines[i].path;
            let best=0,da=0,db=0;
            for(let j=3;j<=11;j++)for(let k=Math.max(3,j-4);k<=Math.min(11,j+4);k++){
              if(j===11&&k===11)continue;
              const d=fMeta[i-1].userData.radius*profile[j]+fMeta[i].userData.radius*profile[k]+.0012;
              const y=a[j].y-b[k].y,z=a[j].z-b[k].z,r=d*d-y*y-z*z;
              if(r<=0)continue;
              const sign=left?1:-1;
              const overlap=Math.sqrt(r)-sign*(b[k].x-a[j].x);
              if(overlap<=best+.0001)continue;
              best=overlap;
              const u=weights[j],v=weights[k],step=sign*Math.min(.016,overlap/(u*u+v*v));
              da=u*step;db=v*step
            }
            if(best>0){
              clear=false;
              for(let j=1;j<11;j++){a[j].x-=da*weights[j];b[j].x+=db*weights[j]}
            }
          }
          if(clear)break
        }
        for(let i=0;i<5;i++){
          const {path:a,axis}=splines[i],r=fMeta[i].userData.radius;
          for(let j=0;j<=11;j++){
            axis.subVectors(a[Math.min(11,j+1)],a[Math.max(0,j-1)]);
            fingerMesh.ring(i,j,a[j],axis,profile[j]*r)
          }
          finishDigit(i,axis,a[11],r)
        }
        fingerMesh.done()
      }
      return {root:base,palm,finger,tips:fMeta,done:keys?finishKeys:fingerMesh.done}
    }
    // A smooth path from shoulder to elbow and sleeve to wrist, independent of body sway.
    function sleeve(actor,base,side,name,isCat){
      const jacket=isCat?bandCotton.cat:bandCotton.panda,hem=paint(0xd5d3cc,.03);
      const fabric=group(0,0,0,actor.torso);fabric.name=name+'-arm';
      const shoulder=isCat?V(side*.38,.385,.031):V(side*.442,.383,.116),pole=V(...(isCat?(side<0?[-.93,-.16,-.23]:[.4,-1,-.15]):[side*.68,-1,-.24]));
      const sleeveGeo=shape('player-sleeve',()=>new T3.CylinderGeometry(.142,.121,1,18));
      const elbowGeo=shape('player-forearm',()=>new T3.CylinderGeometry(.12,.09,1,18));
      // One continuous knit surface replaces the shoulder and elbow balls.
      // The closed lathe removes the serrated seams between coincident meshes.
      const padded=isCat?null:shape('keyboard-padded-sleeve',()=>{
        const arc=[],point=(r,y)=>arc.push(new T3.Vector2(r,y));
        for(let j=0;j<=8;j++)point(.121*Math.sin(j*PI/16),-.5-.334*Math.cos(j*PI/16));
        point(.123,-.36);point(.128,-.26);point(.127,-.201);point(.129,-.17);
        point(.138,.24);point(.141,.395);point(.142,.5);
        for(let j=1;j<=10;j++)point(.142*Math.cos(j*PI/20),.5+.406*Math.sin(j*PI/20));
        return new T3.LatheGeometry(arc,36)
      });
      const upper=add(isCat?sleeveGeo:padded,jacket,0,0,0,fabric);
      const lower=add(elbowGeo,jacket,0,0,0,fabric);
      const shoulderHead=oval(fabric,shoulder.x,shoulder.y,shoulder.z,.141,.142,.144,jacket);
      const elbowCap=oval(fabric,0,0,0,.122,.122,.122,jacket);
      const cuff=group(0,0,0,fabric);
      cyl(.105,.066,hem,0,.039,0,cuff,24);
      cyl(.108,.011,paint(0xbcbab5,.02),0,.07,0,cuff,24);
      cyl(.094,.031,paint(0xe8e6df),0,.001,0,cuff,24);
      oval(cuff,side*.081,.035,.068,.017,.017,.011,gold);
      const wristLink=oval(fabric,0,0,0,.075,.082,.075,isCat?knuckleSkin:pandaSkin);
      const elbow=V(),armAxis=V(),wrist=V(),perp=V(),pose=new T3.Matrix4();
      const radius=isCat?.369:.325;
      if(!isCat){
        upper.scale.x=upper.scale.z=.93;lower.scale.x=lower.scale.z=.875;
        elbowCap.visible=shoulderHead.visible=false;cuff.scale.set(.835,.81,.835);
        wristLink.scale.set(.061,.077,.056);
        upper.name=name+'-upper';lower.name=name+'-forearm';cuff.name=name+'-cuff'
      }
      const orient=(mesh,a,b)=>{
        armAxis.subVectors(b,a);mesh.scale.y=armAxis.length()+.006;
        mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(negY,armAxis.normalize())
      };
      return function move(localWrist,palmCentre){
        actor.torso.updateWorldMatrix(true,false);base.updateWorldMatrix(true,false);
        pose.copy(actor.torso.matrixWorld).invert().multiply(base.matrixWorld);
        wrist.copy(localWrist).applyMatrix4(pose);
        armAxis.subVectors(wrist,shoulder);
        const length=armAxis.length();armAxis.normalize();
        perp.copy(pole).addScaledVector(armAxis,-pole.dot(armAxis)).normalize();
        elbow.copy(shoulder).lerp(wrist,.5).addScaledVector(perp,Math.sqrt(Math.max(.007,radius*radius-length*length*.25)));
        if(!isCat){
          // The elbow follows an arc outside the rib cage. When playing across
          // the body, lead with the shoulder and send the forearm forward.
          const x=side*wrist.x,inward=1-times(-.16,.30,x),reach=times(.37,.72,x);
          shoulder.set(side*(.454-.005*inward+.012*reach),.383,.121+.091*inward);
          elbow.set(side*(.532+.103*reach-.155*inward+.109*(x-.29)),
            .098+.103*inward+.046*reach+.32*(wrist.y-.216),
            .274+.172*inward-.064*reach+.24*(wrist.z-.45))
        }
        if(isCat&&side<0){
          // Route the picking-arm sleeve above the upper bout, avoiding the painted face.
          elbow.set(-.548+.14*(localWrist.x+.43),.405+.12*localWrist.y,.162+.1*localWrist.y).applyMatrix4(pose)
        }
        orient(upper,shoulder,elbow);orient(lower,elbow,wrist);
        elbowCap.position.copy(elbow);cuff.position.copy(wrist);cuff.quaternion.copy(lower.quaternion);
        wristLink.position.copy(wrist).lerp(elbow,.061);
        wristLink.quaternion.copy(lower.quaternion);
        if(!isCat){
          armAxis.copy(palmCentre).applyMatrix4(pose).sub(wrist);
          wristLink.position.copy(wrist).addScaledVector(armAxis,.225);
          wristLink.quaternion.setFromUnitVectors(negY,armAxis.normalize())
        }
        shoulderHead.position.copy(shoulder)
      }
    }
    const plucking=newPaw(instrument,'bass-pluck',true),fretting=newPaw(instrument,'bass-fret',true);
    const pickArm=sleeve(cat,instrument,-1,'bass-picking',true),neckArm=sleeve(cat,instrument,1,'bass-fretting',true);
    const keyboardHands=assignments.map((score,i)=>{
      const name=i?'piano-right':'piano-left';
      return {score,side:i?-1:1,paw:newPaw(piano,name,false),arm:sleeve(panda,piano,i?-1:1,name,false)}
    });
    const wire=paint(0xe8ddc4,.53);
    const stringCount=50,wireMesh=tubes(instrument,'five-speaking-strings',5,stringCount,7,wire);
    const pluckPosition=[-.315,-.362],pluckRadius=[.023,.022];
    // Bass contact and release are set in the guitar's own coordinate frame, not world Y.
    function bassPose(t){
      const {a,b,w,index}=posOrHold(bassEvents,t,restingBass);
      const cx=mix(a.cx,b.cx,w),sY=mix(stringY(a.s,a.cx),stringY(b.s,b.cx),w);
      const turn=clamp((b.cx-a.cx)*2.4,-.31,.31)*Math.sin(Math.PI*w);
      const arch=Math.sin(Math.PI*w)*clamp(3.1*Math.abs(b.cx-a.cx)+.15*Math.abs(b.s-a.s));
      const pressureFor=(e,time)=>{
        if(!e||!e.fret)return 0;
        return times(e.arrive,e.touch,time)*(1-times(e.release,e.off,time))
      };
      const contactA=pressureFor(a,t),contactB=a===b?0:pressureFor(b,t);
      const fretY=-.137+.174*sY-.005*arch;
      const active=contactB>contactA?b:a,force=Math.max(contactA,contactB);
      // The wire touches the crown of the fret and bends a little further behind it.
      function stringHeight(s,x){
        const initial=zString(s,x);
        if(active.s!==s||force===0)return initial;
        const top=.121+gauge(s),pressed=.117+gauge(s);
        let z;
        if(x<=active.fretPos)z=mix(.14,top,clamp((x-bridgeX(s))/(active.fretPos-bridgeX(s))));
        else if(x<=active.x)z=mix(top,pressed,(x-active.fretPos)/(active.x-active.fretPos));
        else z=mix(pressed,.134,clamp((x-active.x)/(nut-active.x)));
        return mix(initial,z,force)
      }
      const palm=fretting.palm;
      palm.position.set(cx+.012,fretY,.105+.008*arch);palm.scale.set(.118,.075,.074);
      palm.rotation.set(.198+.67*sY,-.132+turn*.65,.158+.17*turn);
      neckArm(V(cx+.038-.04*turn,fretY-.051,.042));
      // The thumb braces the back of the neck, while only the playing digit presses a fret.
      fretting.finger(4,V(cx+.032,fretY,.074),V(cx+.006,-.128,-.045),V(cx+.027,-.014,-.012),V(cx+.045+.015*turn,.052+.18*sY,.002),.026);
      for(let f=0;f<4;f++){
        const away=cx+fretOffsets[f]*.964-.006,x0=cx+.783*fretOffsets[f]+.013;
        const ca=a.f===f?contactA:0,cb=b.f===f?contactB:0,weight=clamp(ca+cb);
        const contact=cb>ca?b:a;
        const x=mix(away,contact.x,weight);
        const z=mix(.174+.011*arch+.003*f,.117+2*gauge(contact.s)+.0204,weight);
        const y=mix([-.013,-.007,-.02,-.037][f]+sY*.61,stringY(contact.s,contact.x),weight);
        const end=V(x,y,z);
        fretting.finger(f,V(x0,fretY+.026+.14*fretOffsets[f]+.006*weight,.146+.001*f),V(x0,fretY+.032,.203+.014*arch),V(x,y-.008,.233+.011*arch),end,.021);
        fretting.tips[f].userData.contact=weight;
        fretting.tips[f].userData.midi=weight>.7?contact.n:-1
      }
      fretting.done();
      const next=bassEvents[index+1],prev=bassEvents[index];
      const pickReady=next?times(next.t-Math.min(.218,prev?(next.t-prev.t)*.79:.218),next.t-.013,t):0;
      const pickS=mix(a.s,next?.s??a.s,pickReady);
      const rhythm=prev&&t<prev.t+.16?Math.sin(PI*clamp((t-prev.t)/.16))*prev.v:0;
      const aimY=stringY(pickS,-.334);
      const follow=prev?.pluck===1?1:-1;
      const handX=-.373+.005*rhythm*follow,handY=.155+.63*aimY+.008*rhythm;
      plucking.palm.position.set(handX,handY,.222+.005*rhythm);
      plucking.palm.scale.set(.102,.072,.062);
      plucking.palm.rotation.set(.26-.91*aimY,-.091+.096*rhythm*follow,.251+.84*aimY+.048*rhythm);
      pickArm(V(handX-.069,handY+.043-.23*aimY,.216));
      // Thumb rests on the front pickup, not in empty space.
      plucking.finger(4,V(handX+.055,handY+.017,.207),V(-.302,handY+.025,.195),V(-.26,.117,.188),V(-.254,.083,.146),.025);
      for(let f=0;f<4;f++){
        const x=handX+.065-f*.046;
        let y=handY-.138-.003*f,z=.186+.005*f,contact=0;
        if(f<2){
          const run=pickingRuns[f],k=at(run,t),last=run[k],future=run[k+1];
          const prepare=future?future.t-Math.min(.096,last?(future.t-last.t)*.52:.096):Infinity;
          const hit=t>=prepare?future:last;
          if(hit){
            const d=t-hit.t,pick=pluckPosition[f],r=pluckRadius[f],s=hit.s;
            const prior=run[t>=prepare?k:k-1],after=run[t>=prepare?k+2:k+1];
            const start=-Math.min(.096,prior?(hit.t-prior.t)*.52:.096);
            const tail=Math.min(.128,after?(after.t-hit.t)*.48:.128);
            const reach=times(start,-.012,d)*(1-times(.009,tail,d));
            const drag=times(-.029,0,d)*(1-times(0,.019,d));
            const away=times(0,Math.min(.063,tail),d);
            const yAim=stringY(s,pick)+.012*drag-.019*(1-times(start,-.029,d))+.064*away;
            const zAim=stringHeight(s,pick)+gauge(s)+r-.00065-.0035*drag+.047*away;
            y=mix(y,yAim,reach);z=mix(z,zAim,reach);
            contact=reach*(1-times(0,.02,d));
            plucking.tips[f].userData.string=s
          }
        }else{
          y+=.028+.019*(f-2)+.015*rhythm;z+=.032+.008*rhythm
        }
        const destX=f<2?pluckPosition[f]:x-.006;
        plucking.finger(f,V(x,handY-.03-.008*f,.229),V(x+.013,handY-.072,.265),V(destX,y+.024,z+.05),V(destX,y,z),f<2?pluckRadius[f]:.019);
        plucking.tips[f].userData.contact=contact
      }
      plucking.done();
      const P=V(),axis=V();
      for(let s=0;s<5;s++){
        const run=guitarTones[s],k=at(run,t),event=run[k],upcoming=run[k+1];
        const bridge=bridgeX(s),attack=upcoming&&t>=upcoming.t-.029?upcoming:event;
        const age=attack?t-attack.t:9;
        const pull=times(-.029,0,age)*(1-times(0,.019,age));
        const pickX=pluckPosition[attack?.pluck??0];
        const noteAge=event?t-event.t:9;
        const stop=active.s===s&&force>0?active.fretPos:nut;
        const wave=event&&t<event.strikeTail?.0047*event.v*Math.exp(-noteAge*8)*
          Math.sin(noteAge*2*PI*9.6)*(1-times(event.strikeTail-.045,event.strikeTail,t))*(1-pull):0;
        axis.set(1,-(.5-s/4)*.044/scale,-.006/scale);
        // Ring vertices at both picking positions and the fret contact prevent a polygonal
        // approximation of the string from drifting away from the fingertip.
        const frettingThis=active.s===s&&force>0;
        const knots=[bridge,...pluckPosition,nut];
        if(frettingThis)knots.push(active.fretPos,active.x);
        const spans=stringCount-knots.length+1;
        for(let j=1;j<spans;j++)knots.push(mix(bridge,nut,j/spans));
        knots.sort((x,y)=>x-y);
        for(let j=0;j<stringCount;j++){
          const x=knots[j];
          const distance=clamp((x-bridge)/(stop-bridge));
          const tension=clamp(x<=pickX?(x-bridge)/(pickX-bridge):(stop-x)/(stop-pickX));
          const y=stringY(s,x)+.012*pull*tension+wave*Math.sin(Math.PI*distance);
          const z=stringHeight(s,x)-.0035*pull*tension;
          P.set(x,y,z);wireMesh.ring(s,j,P,axis,gauge(s))
        }
      }
      wireMesh.done()
    }


    function keyTravel(n,t){
      return times(n.downtime,n.t,t)*(1-times(n.release,n.off,t))
    }
    function fingersOnKeys(t){
      for(const k of keys)k.press=0;
      // Sound and contact share the same attack. A released key follows its finger upward.
      for(const {score} of keyboardHands)for(const notes of score.byFinger){
        const k=at(notes,t);
        for(let i=Math.max(0,k);i<=Math.min(notes.length-1,k+1);i++){
          const n=notes[i],v=keyTravel(n,t);
          n.key.press=Math.max(n.key.press,v*(.77+.23*n.v))
        }
      }
      for(const k of keys){
        k.omega=-(k.accidental?.111:.082)*k.press;
        k.m.rotation.x=k.omega;
        k.m.position.y=k.y-(k.z-k.hinge)*Math.sin(k.omega);
        k.m.position.z=k.hinge+(k.z-k.hinge)*Math.cos(k.omega)
      }
      function cap(k,originalZ,h){
        const z=originalZ-k.hinge,co=Math.cos(k.omega),si=Math.sin(k.omega);
        return V(k.x,k.y+(k.r+h)*co-z*si,k.hinge+z*co+(k.r+h)*si)
      }
      // Lead long register changes with the chest. Centre the fixed feet
      // underneath it and compute from the score so a seek is deterministic.
      const centreAt=u=>(assignments[0].wristAt(u)+assignments[1].wristAt(u))*.5;
      const centre=(centreAt(t-.19)+2*centreAt(t-.075)+3*centreAt(t+.039)+2*centreAt(t+.154)+centreAt(t+.268))/9;
      const lean=.178*Math.tanh(centre*2.2);
      panda.torso.position.x=lean;panda.torso.position.z=-.049;
      const digits=[];
      for(const {score,side,paw,arm} of keyboardHands){
        const cx=score.wristAt(t),travel=score.wristAt(t+.055)-score.wristAt(t-.055);
        const cross=times(.029,.256,Math.abs(travel));
        
        const cues=score.byFinger.map(chain=>{
          const k=at(chain,t),a=chain[k],b=chain[k+1];
          const previous=a&&t<=a.off?a:null;
          const next=b&&t>=b.downtime?b:null;
          const contact=previous||next;
          const from=a?Math.max(a.off,b?b.downtime-.148:a.off):-Infinity;
          const until=a?Math.min(b?.downtime??Infinity,a.off+.156):Infinity;
          const depart=!contact&&a?1-times(a.off,until,t):0;
          const enter=!contact&&b?times(a?from:b.downtime-.132,b.downtime,t):0;
          const old=depart*(1-enter);
          let glide=null;
          if(!contact&&a&&b&&b.downtime-a.off<.172){
            // On a fast leap let the pad travel once from key to key. A
            // trapezoidal velocity curve leaves both endpoints at rest.
            const u=clamp((t-a.off)/(b.downtime-a.off)),ramp=.205;
            const s=u<ramp?u*u/(2*ramp):u>1-ramp?1-ramp-(1-u)**2/(2*ramp):u-.5*ramp;
            glide=mix(a.key.x,b.key.x,s/(1-ramp))
          }
          return {a,b,contact,old,enter,glide}
        });
        let depthAim=0,articulation=0,roll=0,rollWeight=0;
        for(const chain of score.byFinger){
          const u=at(chain,t+.197);
          for(let j=u;j>=0&&chain[j].t>t-2;j--){
            const n=chain[j];if(n.off<t-.163)break;
            const w=times(n.downtime-.19,n.downtime,t)*(1-times(n.off,n.off+.16,t));
            if(n.key.accidental)depthAim=Math.max(depthAim,w);
            const drive=w*n.v*(1-times(n.t,n.t+.207,t));
            articulation=Math.max(articulation,drive);roll+=drive*(n.f-2)*.044;rollWeight+=drive
          }
        }
        roll/=Math.max(1,rollWeight);
        // Distribute a wide chord between both sides of the palm. The
        // allowance grows continuously through the preparation and release.
        let lo=-.132,hi=.132;
        for(const [f,c] of cues.entries()){
          const offset=c.contact?c.contact.key.x-cx:c.glide!=null?c.glide-cx:side*offsets[f]*(1-c.old-c.enter)
            +(c.a?.leaveOffset??0)*c.old+(c.b?.arriveOffset??0)*c.enter;
          lo=Math.min(lo,offset);hi=Math.max(hi,offset)
        }
        const reach=times(.31,.462,hi-lo);
        const bridge=cx+.435*(hi+lo);
        const wristY=.209+.017*cross-.009*articulation+.008*depthAim,wristZ=-.349+.023*depthAim;
        const lateral=clamp((bridge-lean-side*.35)*.66+.30*travel,-.38,.38)*(1-.56*reach);
        const wristX=bridge-.17*lateral;
        const palm=paw.palm;
        palm.position.set(bridge-.028*lateral,wristY-.016,wristZ+.054);
        palm.scale.set(.121+.011*reach,.046,.09);palm.rotation.set(.175+.086*articulation,lateral,-.056*side-side*roll);
        arm(V(wristX,wristY,wristZ),palm.position);
        for(let f=0;f<5;f++){
          const c=cues[f],o=side*offsets[f];
          const r=f===0?.0215:f===4?.0168:.0188;
          const freeX=mix(cx,bridge,.55)+o*(1+.15*reach);
          const idle=V(freeX,.123+[.001,.007,.008,.004,0][f]+.016*cross+.014*depthAim,
            [-.256,-.224,-.21,-.219,-.234][f]+.011*depthAim);
          const tip=idle.clone();
          let depth=0,button=-1;
          if(c.contact){
            tip.copy(cap(c.contact.key,c.contact.touchZ,r-.0004));
            depth=1;button=c.contact.n
          }else{
            const {old,enter,a,b}=c;
            // Lift the pad before changing notes. Both endpoints are in the key's
            // rotated frame, so a slow or paused key return never leaves an air gap.
            const total=old+enter;
            if(total>0){
              tip.multiplyScalar(1-total);
              if(old>0)tip.addScaledVector(cap(a.key,a.touchZ,r-.0004),old);
              if(enter>0)tip.addScaledVector(cap(b.key,b.touchZ,r-.0004),enter);
              const gap=b&&a?b.downtime-a.off:1;
              const repeated=a&&b&&a.n===b.n;
              const lift=(repeated?.009:.023)*times(.023,.128,gap);
              tip.y+=lift*4*total*(1-total);
              tip.x=c.glide??cx+(freeX-cx)*(1-total)+(a?.leaveOffset??o)*old+(b?.arriveOffset??o)*enter
            }
          }
          // Anchor the knuckle fan in the rotated palm. The thumb leaves the
          // palm on the inside edge. A spread chord opens the whole fan.
          const knuckle=V(o*(.787+.097*reach),(f===0?-.017:f===4?-.006:.004),[.007,.048,.056,.048,.032][f])
            .applyQuaternion(palm.quaternion).add(palm.position);
          const dOff=c.a?t-c.a.off:1,dOn=c.b?c.b.downtime-t:1;
          const reserve=c.contact?1:1-times(0,.056,Math.min(dOff,dOn));
          digits.push({paw,side,f,knuckle,tip,r,depth,button,reserve})
        }
      }
      // Only unoccupied fingers move aside. A held key is never pulled up by
      // the other hand changing position. Reserve space before touch-down.
      for(let pass=0;pass<5;pass++){
        let finished=true;
        for(let i=0;i<digits.length;i++)for(let j=i+1;j<digits.length;j++){
          const a=digits[i],b=digits[j];if(a.depth&&b.depth)continue;
          const dx=a.tip.x-b.tip.x,dy=a.tip.y-b.tip.y,dz=a.tip.z-b.tip.z;
          const clearance=a.r+b.r+.0014;
          const sign=a.side!==b.side?a.side:Math.sign(a.f-b.f)*a.side;
          if(dx*sign>=clearance)continue;
          const safety=a.side===b.side?.036:clearance;
          const required=Math.sqrt(Math.max(safety*safety,clearance*clearance-dy*dy-dz*dz));
          if(dx*sign>=required||required<.00003)continue;
          const left=a.depth?0:Math.max(.0001,(1-a.reserve)**2),right=b.depth?0:Math.max(.0001,(1-b.reserve)**2);
          const push=(required-dx*sign)*sign/(left+right);
          a.tip.x+=push*left;b.tip.x-=push*right;finished=false
        }
        if(finished)break
      }
      for(const {paw,f,knuckle,tip,r,depth,button} of digits){
        if(!depth){
          // Lift the whole pad before a lateral move across the black keys.
          const h=times(-.212,-.178,tip.z)*(.113+r-.0004);
          tip.y=Math.max(h,tip.y)
        }
        paw.finger(f,knuckle,null,null,tip,r);
        paw.tips[f].userData.key=button;paw.tips[f].userData.contact=depth
      }
      if(contacts){
        const {p,opacity}=contacts;
        for(const [i,d] of digits.entries()){
          let k=d.button>=36?keys[d.button-36]:null;
          if(!k){
            let min=.055;
            for(const q of keys){
              if(q.accidental!== (d.tip.z>-.175))continue;
              const diff=Math.abs(q.x-d.tip.x);if(diff<min){k=q;min=diff}
            }
          }
          const u=i*4;
          if(!k){for(let j=u;j<u+4;j++)opacity.setX(j,0);continue}
          const sz=k.accidental?.038:.074,sx=k.accidental?.023:.051;
          const lift=d.tip.y-d.r-cap(k,d.tip.z,0).y;
          const alpha=(k.accidental?.63:.81)*(1-times(.003,.082,lift));
          for(let j=0;j<4;j++){
            const x=d.tip.x+((j===1||j===2)?sx:-sx),z=d.tip.z+(j>1?sz:-sz);
            const a=cap(k,z,.00155);
            p.setXYZ(u+j,x,a.y,a.z);opacity.setX(u+j,alpha)
          }
        }
        p.needsUpdate=opacity.needsUpdate=true
      }
      for(const h of keyboardHands)h.paw.done()
    }
    return playhead=>{
      const clock=playhead==null?-10:playhead;
      bassPose(clock);fingersOnKeys(clock)
    }
  }
  // END STRINGS AND KEYS
  // BEGIN DRUM PERFORMANCE
  // Stage-local drum performance. All positions are in the kit's own coordinates.
  // The stick bead is constrained to the playing surface at an onset. During recovery
  // the stick rotates in the grip. The elbows then solve towards the resulting wrists.
  function setupDrumAct(actor,kit,discs,bassDrum,room){
    const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
    const smooth=x=>{x=clamp(x);return x*x*(3-2*x)},mix=(a,b,w)=>a+(b-a)*w;
    const L=.803, bead=.0275,Y=V(0,1,0);
    const silky=bandCotton.rabbit,thread=paint(0xc0bbb1,.02),ribbon=knit(0xe2e0db);
    const skin=paint(0xd89d78,.015),nail=paint(0xf4c3a6,.04),pants=knit(0x24212e,.003);
    const brass=paint(0xcfaa6b,.53),shale=paint(0x272330,.36),ash=paint(0xb87542,.1);
    const maple=paint(0xf0ce97,.12),felt=paint(0xd7c8ae),rubber=paint(0x17171d);
    const rig=group(0,0,0,kit);rig.name='drums-actions';
    const cache=new Map();
    function curve(parent,pts,r,mat){
      const path=new T.CatmullRomCurve3(pts.map(p=>V(...p)));
      return add(new T.TubeGeometry(path,12,r,8,false),mat,0,0,0,parent)
    }
    function conic(parent,ra,rb,length,mat,x,y,z){
      const key=ra+':'+rb+':'+length;
      if(!cache.has(key))cache.set(key,new T.CylinderGeometry(ra,rb,length,20));
      return add(cache.get(key),mat,x,y,z,parent)
    }
    function jointSegment(name,start,end,mat,cuff){
      const g=group(0,0,0,rig);g.name=name;
      // Separate fabric, band and skin along the axis. Never nest near-coplanar
      // cones: their facets used to break through the cuffs and socks in motion.
      const arm=name.startsWith('drum-elbow'),hem=arm?.717:.771,finish=arm?.845:.908;
      const outline=shape('drum-tailored-'+start,()=>new T.LatheGeometry(
        (cuff?[[0,-.26],[start*.56,-.206],[start*.91,-.109],[start,.01],
          [start*.994,.115],[start*1.032,.16],[start*.958,.198],[start*1.014,.24],
          [start*.979,.29],[end*1.089,hem-.066],[end*1.127,hem-.022],[end*1.087,hem],[0,hem]]:
          [[0,-.296],[start*.57,-.247],[start*.893,-.142],[start,.018],[start*.997,.21],
          [end*1.064,.68],[end,.946],[end*.957,1.012],[end*.78,1.117],[0,1.174]])
          .map(v=>new T.Vector2(...v)),24));
      add(outline,mat,0,0,0,g);
      if(cuff){
        conic(g,end*1.013,end*1.092,finish-hem+.008,cuff,0,(hem+finish)/2,0);
        cyl(end*1.093,.012,thread,0,hem+.024,0,g,24);
        cyl(end*1.048,.014,thread,0,finish-.022,0,g,24);
        if(arm){
          const wristShape=shape('drum-wrist',()=>new T.LatheGeometry(
            [[0,finish-.014],[.067,finish-.014],[.057,.949],[.056,1.013],
              [.041,1.082],[.025,1.113],[0,1.126]].map(v=>new T.Vector2(...v)),24));
          add(wristShape,skin,0,0,0,g)
        }else{
          conic(g,end*.868,end*.915,1.012-finish,ivory,0,(finish+1.006)/2,0)
        }
      }
      return g
    }
    // Closed rings share vertices around the seam. Rounded finger ends and
    // knuckles are part of the same skin, without loose spheres at each joint.
    function skinSurface(parent,id,rows,sides,point){
      const geo=shape('drum-skin-'+id,()=>{
        const p=[],uv=[],indices=[];
        for(let j=0;j<=rows;j++)for(let i=0;i<sides;i++){
          p.push(...point(j,i*tau/sides));uv.push(i/sides,j/rows);
          if(j===rows)continue;
          const a=j*sides+i,b=j*sides+(i+1)%sides;
          indices.push(a,b,a+sides,b,b+sides,a+sides)
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(p,3));
        g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        g.setIndex(indices);g.computeVertexNormals();return g
      });
      add(geo,skin,0,0,0,parent)
    }
    function digit(parent,id,pts,r){
      const path=new T.CatmullRomCurve3(pts.map(p=>V(...p))),N=14;
      const frames=path.computeFrenetFrames(N,false);
      skinSurface(parent,id,N+5,12,(j,t)=>{
        const i=Math.min(j,N),a=Math.max(0,j-N)*PI/10;
        const w=r*(1.065-.128*i/N+.045*Math.sin(3*PI*i/N))*Math.cos(a);
        return path.getPointAt(i/N).addScaledVector(frames.tangents[i],r*.936*Math.sin(a))
          .addScaledVector(frames.normals[i],w*Math.cos(t))
          .addScaledVector(frames.binormals[i],w*Math.sin(t)).toArray()
      })
    }
    function buildArm(k){
      const upper=jointSegment('drum-shoulder-'+k,.135,.118,silky);
      const lower=jointSegment('drum-elbow-'+k,.117,.092,silky,ribbon);
      const grip=group(0,0,0,rig);grip.name='drum-grip-'+k;
      const stick=group(0,0,0,grip);stick.name='drum-stick-'+k;
      const butt=-.147;
      const profile=[[.001,butt],[.015,butt+.004],[.021,butt+.012],[.022,.30],[.021,.475],[.016,.622],[.012,.699],[.010,.752],[.013,.773],[.019,.78]];
      const stickShape=shape('maple-shaft-live',()=>new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),16));
      add(stickShape,maple,0,0,0,stick).rotation.x=PI/2;
      for(const [z,len,col] of [[-.124,.011,shale],[-.111,.005,brass],[.16,.032,ash],[.202,.013,wine],[.233,.01,wine]]){
        cyl(.0229,len,col,0,0,z,stick,16).rotation.x=PI/2
      }
      const tip=oval(stick,0,0,L,bead,bead,bead,maple);tip.name='drum-bead-'+k;
      // The shaft is the fulcrum. Model the heel of the palm to one side
      // of it, leaving the butt exposed in the channel next to the wrist.
      const palm=[[-.209,0,-.103,0,0],[-.191,.002,-.099,.043,.041],
        [-.162,.007,-.091,.059,.058],[-.126,.015,-.071,.062,.074],
        [-.098,.022,-.045,.065,.092],[-.076,.029,-.022,.065,.107],
        [-.049,.042,-.008,.059,.111],[-.029,.053,-.002,.049,.108],
        [-.009,.063,.001,.041,.105],[.018,.066,.001,.036,.103],
        [.036,.064,.001,.029,.095],[.049,.061,.002,.019,.077],[.054,.06,.002,0,0]];
      skinSurface(grip,'palm-'+k,palm.length-1,24,(j,t)=>{
        const [y,x,z,rx,rz]=palm[j];return [k*x+rx*Math.sin(t),y,z+rz*Math.cos(t)]
      });
      const fingers=[];
      for(let j=0;j<4;j++){
        const z=[.073,.024,-.024,-.067][j],r=[.023,.024,.022,.0195][j];
        const f=group(k*.063,.012,z,grip);f.name='drum-finger-'+k+'-'+j;
        const curl=.004*j,pts=[[.002,-.027,-.005],[.001,.009,-.002],[-.014,.033,0],
          [-.042,.042,.003],[-.067,.034,.005],[-.085+curl,.017,.006]];
        for(const p of pts)p[0]*=k;
        digit(f,'digit-'+k+'-'+j,pts,r);fingers.push(f)
      }
      // Thumb opposes the index. Its pad stays on the wood through rebound.
      digit(grip,'thumb-'+k,[[k*.003,-.102,-.067],[-k*.023,-.069,-.019],
        [-k*.039,-.043,.027],[-k*.045,-.013,.075]],.031);
      oval(grip,-k*.072,-.012,.075,.0048,.016,.02,nail).rotation.x=-.49;
      return {k,grip,stick,tip,upper,lower,fingers}
    }
    const arms=[buildArm(-1),buildArm(1)];
    const stool=group(-.128,0,-1.55,rig);stool.name='drummer-throne';
    cyl(.045,1.378,steel,0,.762,0,stool);
    for(const h of [.32,.84,1.41])cyl(.071,.049,shale,0,h,0,stool,16);
    for(let n=0;n<3;n++){
      const a=n*tau/3+.374,x=Math.cos(a)*.414,z=Math.sin(a)*.414;
      rod([0,.562,0],[x,.067,z],.023,steel,stool);
      oval(stool,x,.062,z,.069,.042,.062,rubber)
    }
    cyl(.384,.105,rubber,0,1.443,0,stool,40);
    oval(stool,0,1.506,0,.401,.093,.401,pants);
    hoop(.382,.012,thread,0,1.491,0,stool).rotation.x=PI/2;
    const kickPivot=group(0,.385,-.486,rig);kickPivot.name='kick-beater';
    rod([0,0,0],[0,.514,0],.013,steel,kickPivot);
    cyl(.061,.079,felt,0,.514,0,kickPivot).rotation.x=PI/2;
    cyl(.056,.014,shale,0,.514,-.043,kickPivot).rotation.x=PI/2;
    const legs=[-1,1].map(k=>{
      const hat=k<0,unit=group(hat?-.807:0,.058,hat?-1.054:-.486,rig);
      if(hat){
        unit.rotation.y=-1.102;
        box(.189,.026,.531,shale,0,.019,-.233,unit);
        for(const d of [-1,1])rod([d*.081,.018,.008],[d*.081,.244,.008],.014,steel,unit);
        rod([-.101,.237,.008],[.101,.237,.008],.018,shale,unit);
        curve(rig,[[-.807,.303,-1.054],[-.985,.118,-.993],[-1.338,.09,-1.203],[-1.617,.128,-1.363],[-1.656,.388,-1.36]],.016,shale)
      }
      const heel=group(0,.048,-.461,unit);heel.name=hat?'hi-hat-pedal':'kick-pedal';
      box(.164,.03,.431,steel,0,0,.217,heel);
      for(let j=0;j<8;j++)box(.131,.014,.018,shale,0,.019,.049+j*.047,heel);
      rod([-.114,.052,-.461],[.114,.052,-.461],.019,shale,unit);
      const shoe=group(0,.122,.167,heel);
      oval(shoe,0,-.051,.049,.123,.046,.233,rubber);
      oval(shoe,0,-.031,.049,.126,.043,.229,ivory);
      oval(shoe,0,.028,.056,.119,.083,.203,ribbon);
      oval(shoe,0,.03,.168,.11,.054,.104,ivory);
      for(let n=0;n<3;n++)rod([-.066,.091,.023+n*.036],[.064,.089,.025+n*.036],.008,ivory,shoe);
      const linkage=group(0,0,0,unit);
      cyl(.012,1,steel,0,.5,0,linkage,12);
      for(let n=1;n<8;n++)cyl(.017,.052,shale,0,n/8,0,linkage,8);
      return {k,unit,heel,shoe,linkage,upper:jointSegment('drum-thigh-'+k,.158,.137,pants),lower:jointSegment('drum-shin-'+k,.14,.108,pants,ribbon)}
    });
    // Merge only rigid siblings belonging to the same articulated part.
    const groups=[];rig.traverse(g=>{if(g.isGroup)groups.push(g)});
    for(const g of groups){
      const bins=new Map();
      for(const m of g.children){
        if(!m.isMesh||m.name.startsWith('drum-bead'))continue;
        if(!bins.has(m.material))bins.set(m.material,[]);
        bins.get(m.material).push(m)
      }
      for(const [mat,list] of bins){
        if(list.length<2)continue;
        const p=[],n=[],uv=[],idx=[];
        for(const mesh of list){
          mesh.updateMatrix();
          const geo=mesh.geometry.clone().applyMatrix4(mesh.matrix),base=p.length/3;
          for(const [dest,src] of [[p,geo.attributes.position],[n,geo.attributes.normal],[uv,geo.attributes.uv]])for(const val of src.array)dest.push(val);
          for(let q=0;q<(geo.index?geo.index.count:geo.attributes.position.count);q++)idx.push(base+(geo.index?geo.index.getX(q):q));
          geo.dispose();mesh.removeFromParent()
        }
        const geo=new T.BufferGeometry();
        for(const [name,arr,d] of [['position',p,3],['normal',n,3],['uv',uv,2]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,d));
        geo.setIndex(idx);add(geo,mat,0,0,0,g)
      }
    }
    rig.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
    // Resting instrument transforms are immutable. Angular impulses can therefore be
    // sampled in either direction without a simulation reset when a song is scrubbed.
    const basis=discs.map((g,index)=>({g,index,origin:g.position.clone(),rz:g.rotation.z,hits:[],r:[.677,.737,.484,.453][index]}));
    const clock=TRACKS[room],score=typeof BAND_SCORE==='undefined'?[]:(BAND_SCORE.drums||[]);
    const events=score.filter(n=>n[0]>=clock.start-.001&&n[0]<clock.end).sort((a,b)=>a[0]-b[0]);
    const kickTrack=[],hatTrack=[],strokes=[];
    for(const [at,kind,volume] of events){
      const v=clamp(Number(volume??.4),.05,1),e={t:at,kind,v};
      if(kind==='kick')kickTrack.push(e);
      else {
        if(kind==='hat')hatTrack.push(e);
        strokes.push(e)
      }
    }
    function findAfter(a,t){
      let l=0,r=a.length;
      while(l<r){const m=(l+r)>>>1;if(a[m].t<=t)l=m+1;else r=m}
      return l
    }
    function wobble(d,t,rotation){
      const closure=d.index===2?pedal(t,hatTrack):0;
      let rx=0,rz=d.rz;
      for(let n=findAfter(d.hits,t)-1;n>=0;n--){
        const e=d.hits[n],dt=t-e.t;
        if(dt>1.25)break;
        const hat=d.index===2;
        const amp=hat?.026*(1-closure):e.kind==='ride'?.057:.135;
        const angle=amp*e.v*Math.sin(dt*(hat?72:34+d.index*3))*Math.exp(-dt*(hat?17:7.6));
        rx+=angle*e.uz;rz-=angle*e.ux
      }
      rotation.set(rx,0,rz);
      // Account for the thickness of both lips when the clutch closes.
      return d.origin.y-closure*(.036-.016*d.r)
    }
    function discHeight(r,u){
      const profile=[[0,.121],[.067,.121],[.126,.107],[.171,.073],[.217,.048],[.4,.036],[.66,.019],[.922,.003],[1,0]];
      for(let i=1;i<profile.length;i++){
        if(u<=profile[i][0]){
          const [x,y]=profile[i-1],[z,w]=profile[i];return r*mix(y,w,(u-x)/(z-x))
        }
      }
      return 0
    }
    const rotation=new T.Euler();
    function mark(e,hand,key,surface,target,preferred,cost){
      const dir=target.clone().sub(preferred).normalize(),wrist=target.clone().addScaledVector(dir,-L);
      return {t:e.t,v:e.v,kind:e.kind,hand,key,surface,target,wrist,cost,az:Math.atan2(dir.x,dir.z),el:Math.asin(dir.y)}
    }
    function options(e,n){
      const list=[],jitter=.026*Math.sin(12.728*n);
      function drumHead(hand,key,origin,rotX,rotZ,height,dx,dz,grip,cost){
        const p=V(dx+jitter,height+bead,dz+jitter*.7).applyEuler(rotation.set(rotX,0,rotZ)).add(origin);
        list.push(mark(e,hand,key,{origin,rotX,rotZ,height},p,grip,cost))
      }
      function cym(hand,index,dx,dz,grip,cost){
        const d=basis[index],r=Math.hypot(dx,dz),p=V(dx,discHeight(d.r,r/d.r)+bead,dz);
        const target=p.clone().applyEuler(rotation.set(0,0,d.rz)).add(d.origin);
        const m=mark(e,hand,'disc-'+index,{d,p},target,grip,cost);
        m.ux=dx/r;m.uz=dz/r;list.push(m)
      }
      if(e.kind==='snare'){
        drumHead(1,'snare',V(-1.127,1.35,-.801),0,-.058,.1595,.193,.083,V(-.237,1.905,-.886),.037);
        drumHead(0,'snare',V(-1.127,1.35,-.801),0,-.058,.1595,-.022,.217,V(-.843,1.865,-1.028),.106)
      }else if(e.kind==='hat'){
        cym(0,2,.215+jitter,.226,V(-.673,2.04,-1.079),0)
      }else if(e.kind==='ride'){
        cym(1,1,-.323+jitter,-.515,V(.671,2.438,-1.097),0)
      }else if(e.kind==='crash'){
        cym(0,0,.167+jitter,-.544,V(-1.051,2.469,-.925),n%2?.072:.025);
        cym(1,1,-.196+jitter,-.614,V(.712,2.451,-1.061),n%2?.043:.083);
        cym(1,3,-.006+jitter,.348,V(.698,2.663,-1.127),n%4?.378:0)
      }else{
        const roll=n%3;
        drumHead(0,'high-tom',V(-.469,1.951,-.213),-.235,-.088,.245,-.028,-.13,V(-.704,2.216,-1.174),roll===0?0:.082);
        drumHead(1,'mid-tom',V(.497,1.908,-.213),-.235,.088,.265,-.018,-.161,V(.626,2.226,-1.233),roll===1?0:.088);
        drumHead(1,'floor-tom',V(1.309,1.11,-.718),0,0,.4245,-.047,-.092,V(.688,1.904,-1.196),roll===2?0:.206)
      }
      return list
    }
    // Beam search over either hand. A dense fill has to be playable, and a hi-hat
    // may coincide with the snare but can never occupy the same stick at impact.
    let states=[{cost:0,last:[null,null],step:null}];
    for(let n=0;n<strokes.length;n++){
      const e=strokes[n],choices=options(e,n),next=new Map();
      const keep=(cost,last,step)=>{
        const id=last.map(h=>h?h.t+'@'+h.key:'_').join('|');
        if(!next.has(id)||next.get(id).cost>cost)next.set(id,{cost,last,step})
      };
      for(const s of states){
        keep(s.cost+(e.kind==='hat'?1.5:3.8)+e.v*2.7,s.last,s.step);
        for(const hit of choices){
          const prev=s.last[hit.hand],dt=prev?hit.t-prev.t:99;
          if(dt<.071)continue;
          const speed=prev?prev.wrist.distanceTo(hit.wrist)/dt:0;
          const angle=prev?Math.abs(hit.az-prev.az):0;
          const rebound=Math.max(0,.171-dt)*6.5;
          const travel=.075*speed*speed+.025*angle*angle/Math.max(.065,dt);
          const last=s.last.slice();last[hit.hand]=hit;
          keep(s.cost+hit.cost+travel+rebound,last,{hit,prev:s.step})
        }
      }
      states=Array.from(next.values()).sort((a,b)=>a.cost-b.cost).slice(0,12)
    }
    const picked=[];
    for(let b=states[0].step;b;b=b.prev)picked.push(b.hit);
    picked.reverse();
    const streams=[[],[]],idle=[{wrist:V(-.714,2.033,-1.177),az:-.633,el:.191},{wrist:V(-.041,1.927,-.983),az:-1.218,el:-.146}];
    for(const h of picked){
      const {d,p}=h.surface;
      if(d){
        // Earlier strokes may still have this cymbal rocking. Reproject the target on
        // the moving bronze instead of always striking a horizontal plane.
        const cy=wobble(d,h.t,rotation),mark=p.clone().applyEuler(rotation).add(d.origin);
        mark.y+=cy-d.origin.y;
        h.wrist.add(mark).sub(h.target);h.target.copy(mark);d.hits.push(h)
      }
      streams[h.hand].push(h)
    }
    // Let the eyes lead a fill before the head follows. A steady hi-hat pattern
    // stays peripheral so the drummer can still look at the other performers.
    const sights=[],lastOn=[null,null];
    for(const e of picked){
      const prev=lastOn[e.hand],first=!prev||e.t-prev.t>.815;
      const shifted=prev&&prev.key!==e.key;
      lastOn[e.hand]=e;
      if(!first&&!shifted&&e.kind!=='crash')continue;
      const high=e.kind==='crash'||e.kind==='ride';
      const x=clamp((e.target.x+.135)*.633-.091,-.88,.88);
      const y=high?-.257:e.kind==='tom'?-.584:-.793;
      const effort=(high?.81:e.kind==='tom'?.72:first?.47:.245)*(.74+.26*e.v);
      sights.push({t:e.t,x,y,effort})
    }
    const gaze={x:0,y:0,weight:0};
    actor.instrumentLook=t=>{
      let total=0,gx=0,gy=0,strongest=0;
      for(let j=findAfter(sights,t+.45)-1;j>=0&&sights[j].t>t-.73;j--){
        const s=sights[j],d=t-s.t;
        const w=s.effort*smooth((d+.45)/.282)*(1-smooth((d-.087)/.643));
        total+=w;gx+=s.x*w;gy+=s.y*w;strongest=Math.max(strongest,w)
      }
      gaze.x=gx/Math.max(.00001,total);gaze.y=gy/Math.max(.00001,total);
      gaze.weight=Math.min(.858,strongest*.83+.112*total);return gaze
    };
    // Reset over the drum just played, then traverse the gap to the next ready
    // position. Both ends share velocity zero, including when seeking into a rest.
    const tracks=streams.map((seq,h)=>{
      const out=[],ready={wrist:V(.512,2.025,-1.124),az:-.292,el:.411};
      const rest=(t,near)=>{
        const wide=h===1&&near.key!=='snare';
        return {...(wide?ready:idle[h]),t,idle:true,wide,v:0,kind:'rest'}
      };
      for(const strike of seq){
        const prev=out[out.length-1],space=prev?strike.t-prev.t:99;
        if(space>.893){
          if(prev)out.push(rest(prev.t+.392,prev));
          out.push(rest(strike.t-.364,strike))
        }
        out.push(strike)
      }
      if(out.length)out.push(rest(out[out.length-1].t+.395,out[out.length-1]));
      return out
    });
    // If both hands transfer to the rack from a hat/snare figure, clear the
    // right stick first. Repeated high-tom hits keep their existing lane.
    for(let i=1;i<tracks[1].length;i++){
      const a=tracks[1][i-1],b=tracks[1][i],span=b.t-a.t;
      if(a.key!=='snare'||b.key!=='mid-tom'||span<=.415)continue;
      const j=findAfter(streams[0],a.t+.41*span);
      b.clearLane=streams[0][j]?.key==='high-tom'&&streams[0][j-1]?.key==='disc-2'
    }
    function pedal(time,seq){
      const q=findAfter(seq,time);
      let v=0;
      for(let i=Math.max(0,q-2);i<Math.min(seq.length,q+1);i++){
        const e=seq[i],u=time-e.t;
        if(u<-.11||u>.21)continue;
        const a=smooth((u+.095)/.089)*(1-smooth((u-.006)/(.087+.045*e.v)));
        v=Math.max(v,a)
      }
      return v
    }
    const mat=new T.Matrix4(),base=new T.Matrix4();
    const axis=V(),pole=V(),dir=V(),elbow=V(),A=V(),B=V(),right=V(),vertical=V(),wrist=V();
    function connect(mesh,a,b){
      axis.subVectors(b,a);mesh.position.copy(a);mesh.scale.y=axis.length();
      mesh.quaternion.setFromUnitVectors(Y,axis.normalize())
    }
    function solve(chain,shoulder,palm,length){
      dir.subVectors(palm,shoulder);
      const d=dir.length();dir.normalize();
      pole.addScaledVector(dir,-pole.dot(dir)).normalize();
      elbow.copy(shoulder).lerp(palm,.5).addScaledVector(pole,Math.sqrt(Math.max(.0013,length*length-d*d*.25)));
      connect(chain.upper,shoulder,elbow);connect(chain.lower,elbow,palm)
    }
    function poseArm(n,time){
      const hand=arms[n],k=hand.k,a=tracks[n],i=findAfter(a,time);
      const prev=a[i-1],next=a[i];
      const ready=prev?.idle?prev:next?.idle?next:idle[n];
      let yaw=ready.az,angle=ready.el,pop=0;
      wrist.copy(ready.wrist);
      if(prev&&next&&(!prev.idle||!next.idle||prev.wide!==next.wide)){
        const span=next.t-prev.t,since=time-prev.t,until=next.t-time;
        const u=clamp(since/span),blend=smooth((u-.043)/(next.clearLane?.754:.914));
        const attack=Math.min(.101+.035*next.v,.416*span),release=Math.min(.083+.024*prev.v,.37*span);
        const up=prev.idle?1:smooth((since-(prev.surface.d?0:.0025))/release);
        const down=next.idle?1:smooth((until-(next.surface.d?0:.0025))/attack);
        const bounce=prev.idle?0:(.22+.32*prev.v)*(1-smooth((since-.088)/.223));
        const wind=next.idle?0:(.268+.467*next.v)*(1-smooth((until-.091)/.253));
        const hover=prev.idle||next.idle?0:.154+.055*Math.sin(PI*u);
        const peak=Math.max(wind,bounce,hover)*up*down*clamp(.24+span*2.7,.4,1);
        const reach=prev.key!==next.key||prev.wide!==next.wide?Math.sin(PI*blend):0;
        const low=h=>h.key==='snare'||h.key==='floor-tom'||(k>0&&h.idle&&!h.wide);
        // Curl the wrist back and clear the high rack-tom rims before changing drums.
        const over=low(prev)!==low(next)?reach:0;
        yaw=mix(prev.az,next.az,blend)+k*.055*peak;
        angle=mix(prev.el,next.el,blend)+peak+.236*over;
        wrist.lerpVectors(prev.wrist,next.wrist,blend);
        wrist.x+=k*.078*peak;
        wrist.y+=.108*peak+.045*reach+.03*over;
        wrist.z+=.008*reach-(k>0?.134:(prev.key==='disc-2'||next.key==='disc-2')?.071:.194)*over;
        if(k<0&&(prev.key==='snare'||next.key==='snare')&&(prev.idle||next.idle))wrist.z+=.181*over;
        if(k<0&&(prev.key==='disc-0'||next.key==='disc-0')){
          wrist.x-=.092*over;
          wrist.z-=.070*reach;
          if(prev.key==='snare'||next.key==='snare')wrist.z+=.117*over
        }
        if(k>0&&over>0){
          if(prev.key==='mid-tom'||next.key==='mid-tom')wrist.z+=.113*over;
          if(prev.key==='disc-1'||next.key==='disc-1')wrist.z+=.021*over;
          const fromLow=low(prev)?blend:1-blend;
          const rack=prev.key==='snare'||next.key==='snare'||(prev.idle&&!prev.wide)||(next.idle&&!next.wide);
          if(rack){
            const pass=over*(1-smooth((fromLow-.24)/.38));
            yaw-=.418*pass;
            wrist.z-=.06*pass;
            angle+=.221*pass
          }
        }
      }
      // Anticipation starts before impact. Sum the neighbouring strokes so a new
      // event never jumps the torso to a different height at its exact timestamp.
      for(let j=Math.max(0,i-3);j<Math.min(a.length,i+2);j++){
        const e=a[j],dt=time-e.t;
        if(e.idle||dt<-.093||dt>.188)continue;
        const pressure=e.v*smooth((dt+.093)/.105)*(1-smooth((dt-.012)/.176));
        pop+=pressure*(1-pop)
      }
      const sa=Math.sin(yaw),ca=Math.cos(yaw),cp=Math.cos(angle),sp=Math.sin(angle);
      dir.set(sa*cp,sp,ca*cp);right.set(ca,0,-sa);vertical.crossVectors(dir,right);
      hand.grip.quaternion.setFromRotationMatrix(mat.makeBasis(right,vertical,dir));
      hand.grip.position.copy(wrist);
      // The index and thumb stay closed. The other digits let the stick lift
      // and draw it back into the palm just before impact.
      for(let j=1;j<4;j++)hand.fingers[j].rotation.z=-k*(.025+j*.033)*(1-pop);
      hand.grip.userData.strike=prev&&!prev.idle&&time-prev.t<.038?prev.key:'';
      return pop
    }
    const gripInv=new T.Quaternion(),offset=V(),rollAxis=V(0,0,1),shoulder=V();
    const kickAngle=Math.asin(.0305/Math.hypot(.453,.0395))-Math.atan2(.0395,.453);
    const update=(absolute,moment,accent=0)=>{
      const live=absolute>=clock.start-.001&&absolute<clock.end+.015;
      const t=live?absolute:clock.start-3;
      const left=poseArm(0,t),right=poseArm(1,t);
      const pedalDown=pedal(t,kickTrack),hatDown=pedal(t,hatTrack);
      const accentNow=Math.max(left,right,pedalDown*.32);
      // A seated downbeat follows the struck side and the kick, independent of the room carousel.
      actor.torso.position.y=.823+.008*Math.sin(moment*2.61)-.038*accentNow;
      actor.torso.position.z=-.138;
      actor.head.position.z=-.117;
      actor.torso.rotation.x=-.007+.025*accentNow+.016*pedalDown+.008*accent;
      actor.torso.rotation.z=.041*(left-right)+.016*Math.cos(moment*2.08);
      actor.torso.rotation.y=clamp((arms[0].grip.position.x+arms[1].grip.position.x+.11)*.16,-.185,.159);
      kit.updateMatrix();actor.a.updateMatrix();actor.a.parent.updateMatrix();actor.torso.updateMatrix();
      base.copy(kit.matrix).invert().multiply(actor.a.parent.matrix).multiply(actor.a.matrix).multiply(actor.torso.matrix);
      for(const arm of arms){
        const cross=arm.k>0?smooth((.396-arm.grip.position.x)/.575):0;
        shoulder.set(arm.k*(.422+.018*cross),.391,.032+.101*cross).applyMatrix4(base);
        const g=arm.grip,k=arm.k;
        // First solve the natural elbow. Project it in the stick frame, then
        // roll the grip around the stationary shaft. Use a continuous lower
        // bound on the denominator to avoid flipping past a vertical stroke.
        pole.set((.97+.33*cross)*k,-1,-.32+.848*cross);solve(arm,shoulder,g.position,.416);
        offset.subVectors(arm.lower.position,g.position).applyQuaternion(gripInv.copy(g.quaternion).invert());
        const roll=Math.atan2(k*offset.x,.076+.5*(Math.sqrt(offset.y*offset.y+.0036)-offset.y));
        g.rotateOnAxis(rollAxis,k*roll);
        B.set(0,-.153,-.102).applyQuaternion(g.quaternion).add(g.position);
        A.copy(shoulder);
        const reach=A.distanceTo(B),lift=Math.max(.079*smooth((reach-.742)/.19),reach-.834);
        A.addScaledVector(dir.subVectors(B,A).normalize(),lift);
        pole.set((.97+.33*cross)*k,-1,-.32+.848*cross);solve(arm,A,B,.419)
      }
      for(const d of basis)d.g.position.y=wobble(d,t,d.g.rotation);
      kickPivot.rotation.x=mix(-.589,kickAngle,pedalDown);
      bassDrum.scale.set(1,1,1);
      for(const leg of legs){
        const press=leg.k<0?hatDown:pedalDown;
        leg.heel.rotation.x=mix(-.289,-.047,press);
        leg.unit.updateMatrix();leg.heel.updateMatrix();leg.shoe.updateMatrix();
        A.set(0,leg.k<0?.237:.327,leg.k<0?.008:0);
        B.set(0,0,.43).applyMatrix4(leg.heel.matrix);
        connect(leg.linkage,A,B);
        A.set(leg.k*.173,-.086,-.045).applyMatrix4(base);
        B.set(0,.061,-.033).applyMatrix4(leg.shoe.matrix).applyMatrix4(leg.heel.matrix).applyMatrix4(leg.unit.matrix);
        pole.set(.36*leg.k,.43,1);solve(leg,A,B,.827)
      }
    };
    update(-1,0,0);
    return update
  }
  // END DRUM PERFORMANCE
  // Guitar: the sounding lengths, frets, hands and six deformable strings share one coordinate system.
  function setupGuitarLive(actor,song){
    const T3=T,limits=TRACKS[song],acoustic=song===2,hollow=song===1;
    const V=(...x)=>new T3.Vector3(...x), clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
    const ease=x=>{x=clamp(x);return x*x*(3-2*x)},mix=(a,b,u)=>a+(b-a)*u;
    const times=(a,b,t)=>ease((t-a)/Math.max(.0001,b-a));
    const at=(events,t)=>{let l=0,h=events.length;while(l<h){let m=(l+h)>>1;if(events[m].t<=t)l=m+1;else h=m}return l-1};
    const instrument=group(-.008,song?.132:.035,acoustic?.512:hollow?.482:.435,actor.torso);
    instrument.name='raccoon-guitar';instrument.rotation.set(song?-.084:-.057,.014,acoustic?.174:hollow?.211:.259,'YXZ');
    const body=group(0,0,0,instrument);body.name='guitar-luthier';
    const ebony=paint(0x21181c,.13),brass=paint(0xdcb979,.63),nickel=paint(0xf3e9d8,.58),
      bound=paint(0xffeac8,.13),chocolate=paint(0x743b28,.18),back=paint([0x122e35,0x4a161e,0x582918][song],.31),
      rose=paint(0x3a2421,.12),darkPlate=paint(0x301d21,.26),bridgeMetal=hollow?brass:nickel;
    const saddle=-.525,nut=.897,scale=nut-saddle,fretX=n=>saddle+scale*2**(-n/12);
    const strY=(s,x)=>(.5-s/5)*mix(.147,.095,clamp((x-saddle)/scale));
    const strZ=x=>mix(.144,.134,clamp((x-saddle)/scale));
    const gauge=s=>.00366-.00040*s;
    function pathOf(points){
      const sh=new T.Shape();sh.moveTo(...points[0]);
      for(const p of points.slice(1)){if(p.length===6)sh.bezierCurveTo(...p);else if(p.length===4)sh.quadraticCurveTo(...p);else sh.lineTo(...p)}
      sh.closePath();return sh
    }
    function plate(points,material,z,d,b=0,owner=body){
      const shape=points.isShape||points instanceof T.Shape?points:pathOf(points);
      const g=new T.ExtrudeGeometry(shape,{depth:d,curveSegments:12,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:3});
      return add(g,material,0,0,z,owner)
    }
    function disc(x,y,z,r,m,d=.008){const p=cyl(r,d,m,x,y,z,body,20);p.rotation.x=PI/2;return p}
    function cord(owner,pts,r,mat,closed=false){
      return add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>V(...v)),closed),Math.max(13,pts.length*3),r,7,closed),mat,0,0,0,owner)
    }
    const outline=acoustic?[
      [-.832,0],[-.838,.249,-.704,.365,-.535,.367],[-.388,.372,-.344,.219,-.239,.22],
      [-.135,.213,-.107,.288,-.009,.273],[.109,.256,.144,.134,.145,0],
      [.144,-.134,.109,-.256,-.009,-.273],[-.107,-.288,-.135,-.213,-.239,-.22],
      [-.344,-.219,-.388,-.372,-.535,-.367],[-.704,-.365,-.838,-.249,-.832,0]
    ]:hollow?[
      [-.824,0],[-.82,.255,-.654,.364,-.498,.351],[-.364,.34,-.308,.224,-.232,.224],
      [-.138,.224,-.074,.351,.059,.289],[.197,.224,.154,.126,.088,.147],
      [.004,.174,-.062,.125,-.035,.061],[-.035,-.061],[-.062,-.125,.004,-.174,.088,-.147],
      [.154,-.126,.197,-.224,.059,-.289],[-.074,-.351,-.138,-.224,-.232,-.224],
      [-.308,-.224,-.364,-.34,-.498,-.351],[-.654,-.364,-.82,-.255,-.824,0]
    ]:[
      [-.793,.016],[-.789,.218,-.659,.318,-.504,.315],[-.391,.314,-.296,.21,-.205,.244],
      [-.083,.29,.001,.348,.144,.271],[.264,.201,.193,.151,.101,.171],
      [.013,.194,-.046,.11,-.02,.062],[-.014,-.064],[-.085,-.157,-.044,-.214,.045,-.195],
      [.14,-.168,.142,-.248,.031,-.272],[-.115,-.3,-.231,-.178,-.36,-.253],
      [-.59,-.386,-.79,-.251,-.793,.016]];
    const rimShape=pathOf(outline),depth=acoustic?.187:hollow?.135:.109;
    if(acoustic){
      const aperture=new T.Path();aperture.absarc(-.278,0,.109,0,tau,true);
      rimShape.holes.push(aperture)
    }
    if(hollow)for(const k of [-1,1]){
      const hole=new T.Path();
      hole.moveTo(-.572,.218*k);
      hole.bezierCurveTo(-.562,.241*k,-.536,.221*k,-.539,.209*k);
      hole.bezierCurveTo(-.391,.125*k,-.273,.276*k,-.185,.187*k);
      hole.bezierCurveTo(-.156,.198*k,-.143,.156*k,-.181,.154*k);
      hole.bezierCurveTo(-.195,.154*k,-.202,.167*k,-.198,.173*k);
      hole.bezierCurveTo(-.286,.246*k,-.419,.098*k,-.553,.202*k);
      hole.bezierCurveTo(-.561,.2*k,-.579,.205*k,-.572,.218*k);hole.closePath();
      rimShape.holes.push(hole)
    }
    const tableMap=texture(896,640,(c,w,h)=>{
      const grad=c.createRadialGradient(w*.44,h*.52,0,w*.44,h*.52,w*.565);
      for(const [at,col] of [[0,['#629992','#e36040','#ffc77e'][song]],[.56,['#337e7b','#b12c26','#e8a962'][song]],[1,['#143543','#4e1420','#a95a2d'][song]]])grad.addColorStop(at,col);
      c.fillStyle=grad;c.fillRect(0,0,w,h);
      for(let j=0;j<475;j++){
        c.beginPath();let y=(j*1.387)%h;
        for(let x=0;x<=w;x+=21){
          const yy=y+(acoustic?.82:1.8)*Math.sin(x*.014+j*.13)+1.15*Math.sin(x*.003+j*.152);
          if(!x)c.moveTo(0,yy);else c.lineTo(x,yy)
        }
        c.lineWidth=.4+.5*Math.abs(Math.sin(j*7.465));
        c.strokeStyle=j%5===0?'rgba(64,26,17,.135)':'rgba(255,242,198,.09)';c.stroke()
      }
      if(hollow)for(let j=0;j<39;j++){
        const x=j*25;c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x+12,190,x-19,260,x+21,640);
        c.strokeStyle='rgba(69,22,8,.085)';c.lineWidth=8;c.stroke()
      }
    });
    const table=new T.MeshStandardMaterial({map:tableMap,roughness:acoustic?.48:.31,metalness:acoustic?.015:.075});
    if(acoustic||hollow)plate(outline,paint(0x160e13),.037-depth,.015,.003);
    plate(rimShape,back,.054-depth,depth,acoustic?.007:hollow?.003:.013);
    plate(rimShape,bound,.059,.014,hollow?.0017:.004);
    const top=plate(rimShape,table,.071,.012,hollow?.0018:.0035);
    {const uv=top.geometry.attributes.uv,pos=top.geometry.attributes.position;
      for(let i=0;i<pos.count;i++)uv.setXY(i,(pos.getX(i)+.855)/1.09,(pos.getY(i)+.4)/.8)}
    const edge=rimShape.getSpacedPoints(118).slice(0,-1);
    cord(body,edge.map(v=>[v.x,v.y,.0795]),.006,acoustic?rose:bound,true);
    const h0=-.15,hHeel=.092,hTip=.062;
    const neck=[[h0,-hHeel],[nut,-hTip],[nut,hTip],[h0,hHeel]];
    plate(neck,chocolate,.008,.083,.006);
    plate(neck,bound,.09,.008,.003);
    plate(neck,rose,.098,.016,.0018);
    const stock=song===0?[[nut,-hTip],[nut+.081,-.065,nut+.192,-.099,nut+.311,-.092],
      [nut+.383,-.083,nut+.40,-.003,nut+.342,.027],[nut+.243,.036,nut+.12,.088,nut+.022,.072],[nut,hTip]]:
      [[nut,-hTip],[nut+.074,-.071,nut+.089,-.096,nut+.144,-.091],[nut+.300,-.085],[nut+.315,-.037,nut+.297,0],[nut+.315,.037,nut+.300,.085],[nut+.144,.091],[nut+.089,.096,nut+.074,.071,nut,hTip]];
    plate(stock,song===0?paint(0xc9894c):chocolate,.018,.067,.006);
    if(song)plate(stock,back,.08,.012,.002);
    for(let i=1;i<=22;i++){
      const x=fretX(i),wide=mix(hTip,hHeel,(nut-x)/(nut-h0));
      box(.0053,2*wide,.0068,nickel,x,0,.118,body);
      if(![3,5,7,9,12,15,17,19,21].includes(i))continue;
      for(const y of i===12?[-.033,.033]:[0]){
        const x0=(x+fretX(i-1))*.5;
        if(hollow){const block=box(.014,i===12?.043:.083,.002,bound,x0,y,.115,body);block.rotation.z=.064}
        else disc(x0,y,.1156,i===12?.009:.011,bound,.002)
      }
    }
    box(.018,.135,.022,bound,nut,0,.121,body);
    if(acoustic){
      const hole=-.278;
      // Recessed air cavity with a back strip, braces and the builder's cream paper label.
      disc(hole,0,.066-depth,.108,paint(0x1f1012),.005);
      box(.205,.012,.009,paint(0x41211d),hole,0,.073-depth,body);
      for(const s of [-1,1])box(.008,.161,.013,paint(0x39201d),hole+.062*s,0,.076-depth,body);
      const tag=disc(hole,.007,.081-depth,.037,paint(0x956338),.004);tag.scale.x*=1.31;
      for(let j=-1;j<=1;j++)box(.044-.009*Math.abs(j),.003,.0015,ebony,hole,.006+j*.009,.084-depth,body);
      for(const [r,s,m] of [[.106,.004,back],[.113,.004,bound],[.120,.002,rose],[.13,.006,ebony],[.13,.002,brass],[.139,.002,rose]])hoop(r,s,m,hole,0,.09,body);
      plate([[-.451,-.103],[-.412,-.063,-.401,-.109,-.363,-.134],[-.25,-.208,-.202,-.096,-.141,-.086],[-.123,-.113,-.154,-.197,-.26,-.203],[-.36,-.21,-.481,-.189,-.451,-.103]],darkPlate,.0868,.005,.0015);
      plate([[-.591,-.161],[-.565,-.15,-.531,-.146,-.516,-.157],[-.496,-.133,-.503,-.101,-.495,-.09],[-.484,-.062,-.484,.062,-.495,.09],[-.503,.101,-.496,.133,-.516,.157],[-.531,.146,-.565,.15,-.591,.161],[-.579,.102,-.617,-.098,-.591,-.161]],ebony,.087,.025,.004);
      box(.011,.18,.031,bound,saddle,0,.125,body).rotation.z=.045
    }else{
      if(hollow){
        for(const k of [-1,1]){
          for(const i of [-1,1])box(.029,.0046,.0039,ebony,-.377,k*(.198+i*.011),.088,body).rotation.z=-.93*k;
          // Sound comes through a true opening, with a dark baffle behind the carved edges.
          box(.415,.123,.006,paint(0x130d13),-.375,k*.19,.036,body)
        }
      }else{
        plate([[-.535,.115],[-.426,.213,-.314,.164,-.211,.195],[-.131,.219,.009,.27,.083,.219],
          [.019,.205,-.124,.162,-.139,.101],[-.139,-.075],[-.172,-.119,-.275,-.222,-.407,-.221],
          [-.501,-.216,-.512,-.125,-.523,-.093]],bound,.087,.006,.002)
      }
      for(const x of hollow?[-.427,-.201]:[-.452,-.318,-.19]){
        const angled=!hollow&&x<-.43?.142:0;
        box(hollow?.096:.061,.189,.012,hollow?ebony:darkPlate,x,0,.10,body).rotation.z=angled;
        box(hollow?.077:.045,.165,.016,hollow?bridgeMetal:bound,x,0,.113,body).rotation.z=angled;
        for(let j=0;j<6;j++)disc(x+(hollow?.021:0)-angled*strY(j,x),strY(j,x),.123,.006,steel,.004)
      }
      box(.067,.20,.026,bridgeMetal,saddle-.016,0,.102,body);
      if(hollow)box(.028,.183,.025,brass,-.624,0,.103,body);
      else cord(body,[[-.543,.077,.13],[-.497,.02,.159],[-.419,-.121,.163],[-.326,-.148,.166]],.0055,nickel);
      const knobs=hollow?[[-.664,-.115],[-.58,-.135],[-.622,-.195],[-.536,-.219]]:[[-.483,-.158],[-.391,-.173],[-.30,-.142]];
      for(const [x,y] of knobs){disc(x,y,.108,.026,ebony,.023);disc(x,y,.123,.022,hollow?brass:bound);box(.014,.004,.003,ebony,x+.006,y,.128,body)}
    }
    for(let i=0;i<6;i++){
      const y=strY(i,saddle),ny=strY(i,nut);
      if(acoustic){disc(-.56,y,.118,.008,bound,.012);rod([-.56,y,.124],[saddle,y,.144],gauge(i),nickel,body)}
      else {box(.038,.021,.021,nickel,saddle,y,.13,body);if(hollow)rod([-.624,y,.119],[saddle,y,.144],gauge(i),nickel,body)}
      const k=song?(i<3?1:-1):1,x=nut+(song?.074+.076*(i<3?i:5-i):.053+i*.052),z=song?.046*k:.049-.0144*i;
      rod([nut,ny,.134],[x,z,.119],gauge(i),nickel,body);
      disc(x,z,.097,.015,bridgeMetal,.016);disc(x,z,.114,.009,nickel,.017);
      rod([x,z,.044],[x,song?k*.119:.091-.009*i,.044],.008,steel,body);
      oval(body,x,song?k*.123:.094-.009*i,.044,.022,.016,.027,hollow?brass:bound)
    }
    if(song)for(let i=0;i<3;i++)box(.008,.039-i*.007,.004,bound,nut+.253-i*.015,0,.095,body).rotation.z=-.27;
    // Saddle-stitched strap wraps around the shoulder and enters the upper horn.
    const anchor=V(acoustic?.079:.102,acoustic?.169:.208,.011).applyQuaternion(instrument.quaternion).add(instrument.position);
    const strapPath=[V(-.777,.001,.001).applyQuaternion(instrument.quaternion).add(instrument.position).toArray(),[-.534,.059,-.034],[-.266,.401,-.249],[.217,.573,-.131],[.328,.512,.211],[.277,.431,.366],anchor.toArray()];
    cord(actor.torso,strapPath,.039,darkPlate);
    cord(actor.torso,strapPath.slice(3).map(([x,y,z])=>[x+.012,y+.014,z+.031]),.0045,brass);
    oval(actor.torso,anchor.x,anchor.y,anchor.z,.048,.054,.027,rose);
    oval(actor.torso,anchor.x,anchor.y,anchor.z+.023,.019,.021,.012,nickel);
    // The decorative pieces are rigid. Combine them once, keeping each live string independent.
    body.updateWorldMatrix(true,true);
    const inv=body.matrixWorld.clone().invert(),batches=new Map();
    for(const mesh of body.children){
      if(!mesh.isMesh)continue;
      if(!batches.has(mesh.material))batches.set(mesh.material,[]);
      batches.get(mesh.material).push(mesh)
    }
    for(const [mat,meshes] of batches){
      if(meshes.length<2)continue;
      const pos=[],norm=[],uv=[],tri=[];
      for(const mesh of meshes){
        const xf=new T.Matrix4().multiplyMatrices(inv,mesh.matrixWorld),g=mesh.geometry.clone().applyMatrix4(xf);
        const offset=pos.length/3;
        for(const [out,key] of [[pos,'position'],[norm,'normal'],[uv,'uv']])for(const n of g.attributes[key].array)out.push(n);
        for(let i=0;i<(g.index?.count??g.attributes.position.count);i++)tri.push(offset+(g.index?g.index.getX(i):i));
        mesh.removeFromParent();g.dispose()
      }
      const g=new T.BufferGeometry();
      for(const [src,key,n] of [[pos,'position',3],[norm,'normal',3],[uv,'uv',2]])g.setAttribute(key,new T.Float32BufferAttribute(src,n));
      g.setIndex(tri);add(g,mat,0,0,0,body)
    }
    // Each hand is a single deforming mesh for the five digits, with a rounded dorsal
    // surface. The last hemisphere is centred exactly one fingertip radius from the key.
    const STRANDS=5,RINGS=15,SIDES=10,INK=paint(0x252737,.22);
    const knuckleSkin=paint(actor.pawColor??0x42404b,.025),pandaSkin=paint(0x25242e,.03);
    const fur=new T3.MeshStandardMaterial({vertexColors:true,roughness:.71,envMapIntensity:.42});
    const commonX=V(1,0,0),commonY=V(0,1,0),commonZ=V(0,0,1),negY=V(0,-1,0);
    const digitColor=new T3.Color();
    function tubes(owner,name,count,rings,sides,material,tint){
      const g=new T3.BufferGeometry(),size=count*rings*sides,index=[];
      const coord=new T3.BufferAttribute(new Float32Array(size*3),3).setUsage(T3.DynamicDrawUsage);
      const normal=new T3.BufferAttribute(new Float32Array(size*3),3).setUsage(T3.DynamicDrawUsage);
      const color=tint?new T3.BufferAttribute(new Float32Array(size*3),3):null;
      const angles=Array.from({length:sides},(_,i)=>[Math.cos(tau*i/sides),Math.sin(tau*i/sides)]);
      for(let i=0;i<count;i++)for(let j=0;j<rings;j++)for(let k=0;k<sides;k++){
        const a=(i*rings+j)*sides+k,b=(i*rings+j)*sides+(k+1)%sides;
        if(j<rings-1)index.push(a,b,a+sides,b,b+sides,a+sides);
        if(tint){
          const c=tint(i,j,k);
          color.setXYZ(a,c.r,c.g,c.b)
        }
      }
      g.setAttribute('position',coord);g.setAttribute('normal',normal);g.setIndex(index);
      if(tint)g.setAttribute('color',color);
      const mesh=add(g,material,0,0,0,owner);mesh.frustumCulled=false;mesh.name=name;
      const nx=V(),ny=V(),tangent=V(),radial=V();
      function ring(i,j,p,forward,r,cosSlope=1,sinSlope=0,vertical=1){
        tangent.copy(forward).normalize();
        if(!j)nx.copy(Math.abs(tangent.x)>.91?commonY:commonX);
        nx.addScaledVector(tangent,-nx.dot(tangent));
        if(nx.lengthSq()<.00001){
          nx.copy(Math.abs(tangent.y)<.8?commonY:commonZ);nx.addScaledVector(tangent,-nx.dot(tangent))
        }
        nx.normalize();ny.crossVectors(tangent,nx).normalize();
        for(let k=0;k<sides;k++){
          const [co,si]=angles[k],pt=(i*rings+j)*sides+k;
          radial.copy(nx).multiplyScalar(co).addScaledVector(ny,si*vertical);
          coord.setXYZ(pt,p.x+r*radial.x,p.y+r*radial.y,p.z+r*radial.z);
          radial.normalize().multiplyScalar(cosSlope).addScaledVector(tangent,sinSlope);
          normal.setXYZ(pt,radial.x,radial.y,radial.z)
        }
      }
      return {mesh,ring,done(){coord.needsUpdate=normal.needsUpdate=true}}
    }
    function newPaw(owner,name,isCat){
      const base=group(0,0,0,owner);base.name=name;
      const mainColor=new T3.Color(actor.pawColor??0x42404b);
      const fingertip=new T3.Color(0x8d7e7a);
      const fingerMesh=tubes(base,name+'-digits',STRANDS,RINGS,SIDES,fur,(_,j)=>{
        const rim=[.79,.91,.98,1.03,1,.91,1.02,1.025,.95,.95,1,1,1,1,1][j];
        return digitColor.copy(mainColor).lerp(fingertip,.66*ease((j-2)/9)).multiplyScalar(rim)
      });
      // A tapered carpus under the cuff, a curved metacarpal fan, and four
      // soft knuckle ridges. Their orientation follows the instrument's plane.
      const neck=name.endsWith('-fret'),keys=name.startsWith('piano-');
      const left=name==='piano-left';
      const palm=add(shape('player-dorsum-'+name,()=>{
        const g=new T3.SphereGeometry(1,48,30),p=g.attributes.position;
        const sq=(v,n)=>Math.sign(v)*Math.pow(Math.abs(v),n);
        for(let i=0;i<p.count;i++){
          const a=p.getX(i),b=p.getY(i),c=p.getZ(i);
          const u=sq(a,.81),v=sq(keys?c:neck?b:-b,.89),w=sq(keys?b:c,.82);
          const towardThumb=keys?(left?-u:u):u;
          const flap=Math.exp(-((v-.48)**2)/.235);
          const lobe=(1-Math.cos(u*13.4))*.5*flap;
          const arch=.086*(1-u*u)-.023*Math.cos(u*8.2);
          const width=1+.104*v+.034*flap-.126*(1-times(-.91,-.12,v));
          const X=u*width+.054*(1-v*v)*(keys?(left?-1:1):1);
          const Y=v*(.98+.045*lobe)+.046*towardThumb+.056*flap;
          const Z=w*(.872+.056*lobe+.08*flap+.135*(1-ease(1-towardThumb)))+
            arch+.112*v+.031*lobe+(neck?.115*v:0);
          if(keys)p.setXYZ(i,X,Z,Y);
          else p.setXYZ(i,X,neck?Y:-Y,Z)
        }
        g.computeVertexNormals();return g
      }),isCat?knuckleSkin:pandaSkin,0,0,0,base);
      palm.name=name+'-palm';
      const splines=Array.from({length:5},()=>({p:V(),axis:V(),dir:V()}));
      const fMeta=[];
      for(let i=0;i<5;i++){
        const ref=group(0,0,0,base);ref.name=name+'-tip-'+i;
        fMeta.push(ref)
      }
      // Three phalanges with unequal lengths in a moving flexion plane. The
      // measured pad stays on the key/string. Flexion takes up unused reach, so
      // a resting finger folds toward the palm rather than contracting like a spring.
      const e1=V(),e2=V(),kn=V(),dip=V(),L=V(),R=V(),T0=V(),T1=V(),T2=V();
      const template=keys?[.128,.158,.165,.156,.135]:neck?[.191,.192,.183,.166,.197]:[.135,.143,.132,.117,.134];
      const profile=[1.45,1.42,1.235,1.184,1.203,1.149,1.11,1.082,1.107,1.023,1.015,1];
      const slices=[0,.132,.253,.331,.409,.496,.587,.661,.741,.821,.91,1];
      function finger(i,start,midA,midB,end,r){
        const {p,axis,dir}=splines[i];
        e1.subVectors(end,start);
        const d=Math.max(.0001,e1.length());e1.multiplyScalar(1/d);
        // The back of a keyboard hand faces upwards; fretting fingers must
        // clear the front of the neck and the thumb wraps around its back.
        if(keys)e2.set(i===0?(left?.23:-.23):.013,1,i===0?.14:.54);
        else if(neck)e2.set((1.48-i)*.088-.11,i===4?-.31:-.11,i===4?-1:1);
        else if(i===4)e2.subVectors(midA,start).add(T0.subVectors(midB,end));
        else e2.set(.065,-.29,1);
        e2.addScaledVector(e1,-e1.dot(e2));
        if(e2.lengthSq()<.0001)e2.copy(commonX).addScaledVector(e1,-e1.x);
        e2.normalize();
        const l0=template[i],length=clamp(l0+.12*(d-.74*l0),d*1.025,d*1.78);
        const f=d/length;
        // Solve cos(theta) for the three successive segment directions
        // theta / 0 / -theta. The first bone is longer than the last.
        const cosA=clamp((Math.sqrt(Math.max(0,.4352*.4352-4*.43*(.1348-f*f)))-.4352)/.86,0,1);
        const A=Math.acos(cosA),tilt=Math.atan2(.18*Math.sin(A),.32+.68*cosA);
        const d1=.43*length,d3=.25*length;
        kn.copy(start).addScaledVector(e1,d1*Math.cos(A-tilt)).addScaledVector(e2,d1*Math.sin(A-tilt));
        dip.copy(end).addScaledVector(e1,-d3*Math.cos(A+tilt)).addScaledVector(e2,d3*Math.sin(A+tilt));
        T0.subVectors(kn,start);T1.subVectors(dip,kn);T2.subVectors(end,dip);
        for(let j=0;j<=11;j++){
          const u=slices[j];
          if(u<.30){p.copy(start).addScaledVector(T0,u/.43);axis.copy(T0)}
          else if(u<=.56){
            const a=(u-.30)/.26,b=1-a;
            L.copy(kn).addScaledVector(T0,-.13/.43);R.copy(kn).addScaledVector(T1,.13/.32);
            p.copy(L).multiplyScalar(b*b).addScaledVector(kn,2*b*a).addScaledVector(R,a*a);
            axis.copy(T0).multiplyScalar(b/.43).addScaledVector(T1,a/.32)
          }else if(u<.64){p.copy(kn).addScaledVector(T1,(u-.43)/.32);axis.copy(T1)}
          else if(u<=.86){
            const a=(u-.64)/.22,b=1-a;
            L.copy(dip).addScaledVector(T1,-.11/.32);R.copy(dip).addScaledVector(T2,.11/.25);
            p.copy(L).multiplyScalar(b*b).addScaledVector(dip,2*b*a).addScaledVector(R,a*a);
            axis.copy(T1).multiplyScalar(b/.32).addScaledVector(T2,a/.25)
          }else{p.copy(end).addScaledVector(T2,(u-1)/.25);axis.copy(T2)}
          if(j<3){
            // Blend the heel of the first phalanx below the dorsal surface.
            const u=j===0?1:j===1?.47:.114;
            p.lerp(palm.position,u*.245)
          }
          fingerMesh.ring(i,j,p,axis,profile[j]*r)
        }
        dir.copy(T2).normalize();
        for(let j=12;j<RINGS;j++){
          const theta=(j-11)*PI/6;
          p.copy(end).addScaledVector(dir,r*Math.sin(theta));
          fingerMesh.ring(i,j,p,dir,Math.max(.00012,r*Math.cos(theta)),Math.cos(theta),Math.sin(theta))
        }
        fMeta[i].position.copy(end);fMeta[i].userData.radius=r
      }
      return {root:base,palm,finger,tips:fMeta,done:fingerMesh.done}
    }
    // A smooth path from shoulder to elbow and sleeve to wrist, independent of body sway.
    function sleeve(actor,base,side,name,isCat){
      const jacket=actor.sleeveMaterial??knit(0x435656),hem=paint(0xd8d5ce,.02);
      const fabric=group(0,0,0,actor.torso);fabric.name=name+'-arm';
      const shoulder=V(side*.38,.385,.031),pole=V(...(isCat?(side<0?[-.93,-.16,-.23]:[.4,-1,-.15]):[side*.68,-1,-.24]));
      const sleeveGeo=shape('player-sleeve',()=>new T3.CylinderGeometry(.142,.121,1,18));
      const elbowGeo=shape('player-forearm',()=>new T3.CylinderGeometry(.12,.09,1,18));
      const upper=add(sleeveGeo,jacket,0,0,0,fabric);
      const lower=add(elbowGeo,jacket,0,0,0,fabric);
      const shoulderHead=oval(fabric,shoulder.x,shoulder.y,shoulder.z,.141,.142,.144,jacket);
      const elbowCap=oval(fabric,0,0,0,.122,.122,.122,jacket);
      const cuff=group(0,0,0,fabric);
      cyl(.105,.066,hem,0,.039,0,cuff,24);
      cyl(.108,.011,paint(0xbcbab5,.02),0,.07,0,cuff,24);
      cyl(.094,.031,paint(0xe8e6df),0,.001,0,cuff,24);
      oval(cuff,side*.081,.035,.068,.017,.017,.011,gold);
      const wristLink=oval(fabric,0,0,0,.075,.082,.075,isCat?knuckleSkin:pandaSkin);
      const elbow=V(),armAxis=V(),wrist=V(),perp=V(),pose=new T3.Matrix4();
      const radius=.377;
      const orient=(mesh,a,b)=>{
        armAxis.subVectors(b,a);mesh.scale.y=armAxis.length()+.006;
        mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(negY,armAxis.normalize())
      };
      return function move(localWrist){
        actor.torso.updateWorldMatrix(true,false);base.updateWorldMatrix(true,false);
        pose.copy(actor.torso.matrixWorld).invert().multiply(base.matrixWorld);
        wrist.copy(localWrist).applyMatrix4(pose);
        armAxis.subVectors(wrist,shoulder);
        const length=armAxis.length();armAxis.normalize();
        perp.copy(pole).addScaledVector(armAxis,-pole.dot(armAxis)).normalize();
        elbow.copy(shoulder).lerp(wrist,.5).addScaledVector(perp,Math.sqrt(Math.max(.007,radius*radius-length*length*.25)));
        if(side<0){
          // The strumming forearm rests over the upper edge instead of cutting through the bout.
          elbow.set(-.552+.29*(localWrist.x+.48),acoustic?.499:hollow?.478:.448,.161+.063*localWrist.y).applyMatrix4(pose)
        }
        orient(upper,shoulder,elbow);orient(lower,elbow,wrist);
        elbowCap.position.copy(elbow);cuff.position.copy(wrist);cuff.quaternion.copy(lower.quaternion);
        wristLink.position.copy(wrist).lerp(elbow,.061);
        wristLink.quaternion.copy(lower.quaternion);
        shoulderHead.position.copy(shoulder)
      }
    }
    const pluck=newPaw(instrument,'guitar-pick',true),fret=newPaw(instrument,'guitar-fret',true);
    const pluckArm=sleeve(actor,instrument,-1,'guitar-strum',true),fretArm=sleeve(actor,instrument,1,'guitar-neck',true);
    actor.hands.push(pluck.root,fret.root);
    const wires=tubes(instrument,'six-speaking-strings',6,46,7,paint(acoustic?0xdfbd8c:0xe0ddd2,.48));
    const opens=[song?40:38,45,50,55,59,64],offsets=[.093,.031,-.031,-.093];
    const src=(typeof BAND_SCORE!=='undefined'?BAND_SCORE.guitar:[])||[];
    const groups=[],runs=Array.from({length:6},()=>[]),arpeggios=Array.from({length:5},()=>[]);
    for(const [t,note,velocity,length] of src){
      if(![t,note,velocity,length].every(Number.isFinite)||t<limits.start||t>=limits.end)continue;
      let n=Math.round(note);while(n<opens[0])n+=12;while(n>86)n-=12;
      let g=groups[groups.length-1];
      if(!g||t-g.t>.029){g={t,v:0,notes:[]};groups.push(g)}
      g.v=Math.max(g.v,velocity);
      if(g.notes.some(e=>e.n===n))continue;
      g.notes.push({t:g.t,n,v:clamp(velocity,.075,1),end:Math.min(limits.end,t+clamp(length,.048,3.15))})
    }
    // Assign a chord to distinct strings, preserving the same position where the actual
    // voicing allows it. The lower voice and the highest melody take precedence.
    const initial={t:-8,cx:.556,stops:[],voicing:[],v:0,first:2,last:2,dir:1,spread:0,end:-8};
    let before=initial;
    for(let k=0;k<groups.length;k++){
      const g=groups[k],loud=[...g.notes].sort((a,b)=>b.v-a.v).slice(0,6).sort((a,b)=>a.n-b.n);
      const gap=g.t-before.t;
      let bestCost=1e5,voicing=[],cx=before.cx;
      function fit(i,last,res,cost,lo,hi,held){
        if(cost>=bestCost)return;
        if(i>=loud.length){
          if(!res.length)return;
          const pressed=res.filter(n=>n.fret>0);
          const mid=pressed.length?(Math.max(...pressed.map(n=>n.x))+Math.min(...pressed.map(n=>n.x)))*.5:before.cx;
          const center=clamp(mid,.016,.801),dist=Math.abs(before.cx-center);
          const shift=gap>.7?dist*.75:dist*2.4+dist*dist*2.5;
          const value=cost+shift+.14*Math.max(0,hi-lo-2)**2;
          if(value<bestCost){bestCost=value;voicing=res.slice();cx=center}
          return
        }
        const e=loud[i];
        for(let s=last+1;s<6;s++){
          const f=e.n-opens[s];
          if(f<0||f>22)continue;
          const l=f?Math.min(lo,f):lo,h=f?Math.max(hi,f):hi;
          if(h-l>5||f&&held>=4)continue;
          const x=f?fretX(f)+Math.min(.021,(fretX(f-1)-fretX(f))*.31):nut;
          const stay=before.voicing.some(n=>n.s===s&&n.n===e.n);
          let local=f?.029*Math.abs(f-(acoustic?3:6))+.067*Math.max(0,f-12):acoustic?.025:.115;
          if(gap<.28&&before.voicing.some(n=>n.s===s&&n.end>g.t+.055&&!stay))local+=.21;
          res.push({...e,s,fret:f,x});
          fit(i+1,s,res,cost+local+(stay?0:.07),l,h,held+(f?1:0));res.pop()
        }
        fit(i+1,last,res,cost+1.74+2.5*e.v+(i===0||i===loud.length-1?.8:0),lo,hi,held)
      }
      fit(0,-1,[],0,24,0,0);
      const chord=voicing.slice();
      // A ringing, picked chord keeps the old left-hand stop until it conflicts with a new one.
      for(const e of before.stops){
        if(e.end<g.t+.016||chord.length>=6||chord.filter(n=>n.fret).length>=4)continue;
        if(chord.some(a=>a.s===e.s||a.n===e.n)||Math.abs(e.x-cx)>.134)continue;
        chord.push(e)
      }
      const stops=chord.filter(n=>n.fret).sort((a,b)=>a.fret-b.fret||a.s-b.s);
      // Stagger fingers that share one fret. Leave clearance between adjacent pads while
      // keeping each contact between the two wire crowns.
      for(let start=0;start<stops.length;){
        let end=start+1;
        while(end<stops.length&&stops[end].fret===stops[start].fret)end++;
        const n=end-start;
        if(n>1){
          const f=stops[start].fret,f0=fretX(f),length=fretX(f-1)-f0;
          const xstep=Math.min(.03,(length-.0045)/(n-1));
          for(let q=0;q<n;q++){
            const p=start+q;
            stops[p]={...stops[p],x:f0+.00225+(n-q-1)*xstep}
          }
        }
        start=end
      }
      const arrangements=[[[]],[[0],[1],[2],[3]],[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]],[[0,1,2],[0,1,3],[0,2,3],[1,2,3]],[[0,1,2,3]]];
      let penalty=1e8,chosen=[];
      for(const fingers of arrangements[stops.length]){
        let center=cx;
        if(fingers.length)center=clamp(stops.reduce((v,n,j)=>v+n.x-offsets[fingers[j]],0)/stops.length,.014,.822);
        let value=Math.abs(center-before.cx)*.66;
        for(let j=0;j<fingers.length;j++){
          const d=Math.abs(stops[j].x-center-offsets[fingers[j]]);
          value+=d*4.8+Math.max(0,d-.064)*16;
          const kept=before.stops.find(n=>n.s===stops[j].s&&n.fret===stops[j].fret);
          if(kept&&kept.finger!==fingers[j])value+=.4
        }
        if(value<penalty){penalty=value;chosen=fingers;g.cx=center}
      }
      g.stops=stops.map((e,i)=>({...e,finger:chosen[i]}));
      g.voicing=voicing;
      g.end=Math.max(g.t+.065,...chord.map(e=>e.end));
      g.dir=(k&&gap<.289&&before.dir>0)?-1:1;
      const sweep=voicing.slice().sort((a,b)=>(a.s-b.s)*g.dir);
      g.first=sweep[0]?.s??2;g.last=sweep[sweep.length-1]?.s??2;
      const dt=(groups[k+1]?.t??g.t+.4)-g.t;
      g.spread=clamp(.0095*Math.abs(g.last-g.first),0,Math.min(.042,dt*.36));
      const order=[4,0,1,2,3],fingerMap=new Map();
      if(acoustic){
        // Preserve thumb-to-ring order across the chord, even when two bass strings
        // are attacked together. A multi-string pinch needs distinct contact points.
        const chordOrder=voicing.slice().sort((a,b)=>a.s-b.s);
        let last=-1;
        for(const [j,note] of chordOrder.entries()){
          const wanted=Math.max(0,note.s-2);
          const digit=clamp(wanted,last+1,Math.max(last+1,order.length-chordOrder.length+j));
          fingerMap.set(note,order[Math.min(4,digit)]);last=digit
        }
      }
      for(const note of sweep){
        const digit=acoustic?fingerMap.get(note):0;
        note.digit=digit;note.dir=g.dir;
        note.t=g.t+(acoustic?.002*Math.abs(note.s-g.first):g.spread*Math.abs(note.s-g.first)/Math.max(1,Math.abs(g.last-g.first)));
        note.pluck=acoustic?(digit===4?-.228:-.274-.038*digit):-.326;
        runs[note.s].push(note);arpeggios[digit].push(note)
      }
      g.prepare=g.t-Math.min(.11+.27*Math.abs(g.cx-before.cx),gap*.76);
      g.settle=g.t-Math.min(.021,.13*gap);
      before=g
    }
    // A grace note recurring in the following chord can already use that chord's
    // string. Move during the preceding rest instead of leaping at its resolution.
    for(let i=groups.length-2;i>=1;i--){
      const p=groups[i-1],g=groups[i],n=groups[i+1],dt=n.t-g.t;
      if(g.voicing.length!==1||n.voicing.length<2||dt>.174||Math.abs(n.cx-g.cx)<.134||g.t-p.t<dt*1.64)continue;
      const note=g.voicing[0],nextStop=n.voicing.find(e=>e.n===note.n);
      if(!nextStop)continue;
      const nextPad=n.stops.find(e=>e.n===note.n),old=note.s;
      if(nextStop.fret&&!nextPad)continue;
      if(Math.abs(n.cx-p.cx)/(g.t-p.t)>Math.abs(n.cx-g.cx)/dt)continue;
      if(old!==nextStop.s){
        runs[old].splice(runs[old].indexOf(note),1);runs[nextStop.s].push(note);runs[nextStop.s].sort((a,b)=>a.t-b.t);
        const digit=nextStop.s<3?4:nextStop.s-3;
        arpeggios[note.digit].splice(arpeggios[note.digit].indexOf(note),1);
        note.digit=digit;note.pluck=acoustic?(digit===4?-.228:-.274-.038*digit):-.326;
        arpeggios[digit].push(note);arpeggios[digit].sort((a,b)=>a.t-b.t)
      }
      g.first=g.last=note.s=nextStop.s;note.x=nextPad?.x??nextStop.x;note.fret=nextStop.fret;
      g.cx=n.cx;g.stops=nextPad?[{...note,finger:nextPad.finger}]:[];
      g.prepare=g.t-Math.min(.123+.39*Math.abs(g.cx-p.cx),(g.t-p.t)*.83);
      n.prepare=n.t-Math.min(.112,dt*.76)
    }
    // Finish the last picked string of the previous chord before releasing its stops.
    // This also applies to upstrokes whose lowest string sounds last.
    for(let k=1;k<groups.length;k++){
      const g=groups[k];
      for(const note of groups[k-1].voicing)g.prepare=Math.max(g.prepare,note.t+.002)
    }
    // Low-pass only the carpus. A fretting finger can reach ahead while the
    // heavier hand is still moving; the sounding contacts remain exact.
    const wristAt=t=>{
      const k=at(groups,t-.045),a=groups[k]??initial;
      let x=a.cx,last=x;
      for(let i=k+1;i<groups.length;i++){
        const b=groups[i];if(b.prepare-.056>=t)break;
        x+=(b.cx-last)*times(b.prepare-.056,b.settle+.036,t);last=b.cx
      }
      return x
    };
    for(const [j,g] of groups.entries()){
      const p=groups[j-1]??initial;
      g.flex=clamp((Math.abs(g.cx-p.cx)+.016*g.stops.filter(n=>!p.stops.some(m=>n.s===m.s&&n.fret===m.fret)).length)*6.5);
      g.press=g.stops.length?g.stops.reduce((v,n)=>v+strY(n.s,n.x),0)/g.stops.length:0
    }
    actor.instrumentLook=t=>{
      if(!Number.isFinite(t)||t<0)return {x:0,y:0,weight:0};
      let total=0,goal=0,peak=0;
      for(let k=at(groups,t+.45);k>=0&&groups[k].t>=t-.93;k--){
        const e=groups[k],d=t-e.t,w=times(-.42,-.11,d)*(1-times(.18,.89,d))*(.47+.36*e.v);
        total+=w;goal+=w*e.cx;peak=Math.max(peak,w)
      }
      return {x:total>.005?.065+.91*goal/total:0,y:-.788,weight:Math.min(.87,peak+.067*total)}
    };
    const pickShape=[[-.036,.022],[-.044,.057,-.005,.068,.026,.051],[.057,.039,.012,-.002,0,-.007],[-.01,-.009,-.027,.002,-.036,.022]];
    const pick=plate(pickShape,paint(0xf49f52,.22),0,.006,.0014,instrument);pick.name='tortoise-pick';pick.visible=!acoustic;
    // For each note, set the fret crown, the contact point and the saddle in the same frame.
    function play(absoluteTime){
      const t=absoluteTime??-6,k=at(groups,t),prev=groups[k]??initial,next=groups[k+1];
      const w=next?times(next.prepare,next.settle,t):0,b=next??prev;
      const lift=Math.sin(Math.PI*w)*(b.flex??0);
      const cx=.25*wristAt(t-.024)+.5*wristAt(t)+.25*wristAt(t+.024);
      const turn=clamp((wristAt(t+.041)-wristAt(t-.041))*2.6,-.36,.36);
      const reach=mix(prev.press??0,b.press??0,w);
      const pressure=Array(6).fill(null),ends=[];
      for(let i=0;i<4;i++){
        const a=prev.stops.find(e=>e.finger===i),c=b.stops.find(e=>e.finger===i);
        const same=a&&c&&a.s===c.s&&a.fret===c.fret&&a.end+.087>=b.prepare;
        const hold=e=>e?1-times(e.end+.015,e.end+.089,t):0;
        const u=next?clamp((t-b.prepare)/Math.max(.001,b.settle-b.prepare)):0;
        const wa=hold(a)*(same?1:1-times(0,.5,u)),wb=hold(c)*(same?times(.01,.62,u):times(.5,1,u));
        const e=wb>wa?c:a,force=same?clamp(wa+wb):Math.max(wa,wb);
        const stayA=hold(a),stayB=hold(c),idleX=cx+offsets[i]*.92-.008+.022*turn;
        const idleY=[-.019,-.012,-.021,-.043][i]+.36*reach;
        const position=mix(prev.cx,b.cx,w);
        const off=idleX-cx;
        const lateral=mix(mix(off,a?a.x-prev.cx:off,stayA),mix(off,c?c.x-b.cx:off,stayB),w);
        const anchor=.69+.31*force;
        const x=lateral+mix(cx,position,anchor);
        const y=mix(mix(idleY,a?strY(a.s,a.x):idleY,stayA),mix(idleY,c?strY(c.s,c.x):idleY,stayB),w);
        if(e&&force>.0001)pressure[e.s]={e,force};
        ends.push({x,y,e,force})
      }
      function height(s,x){
        const q=pressure[s],rest=strZ(x);if(!q)return rest;
        const {e,force}=q,crown=fretX(e.fret),z=.1214+gauge(s),contact=.116+gauge(s);
        let held;
        if(x<=crown)held=mix(.144,z,clamp((x-saddle)/(crown-saddle)));
        else if(x<=e.x)held=mix(z,contact,(x-crown)/(e.x-crown));
        else held=mix(contact,.134,clamp((x-e.x)/(nut-e.x)));
        return mix(rest,held,force)
      }
      const palmY=-.141-.005*lift+.235*reach;
      fret.palm.position.set(cx+.01,palmY,.105+.007*lift);fret.palm.scale.set(.115,.074,.072);
      fret.palm.rotation.set(.22+.43*reach,-.13+turn*.47,.148+.19*turn);
      fretArm(V(cx+.04-.046*turn,palmY-.05,.044));
      fret.finger(4,V(cx+.046,palmY,.066),V(cx+.033,-.114,-.055),V(cx+.026,-.013,-.046),V(cx+.048+.013*turn,.047+.117*reach,-.017),.025);
      // Hold playing fingers fixed. Relaxed neighbours make room horizontally
      // or arch further out instead of crossing a finger on the next string.
      for(const [f,q] of ends.entries()){
        const adjacent=ends.some((u,j)=>j!==f&&u.e&&q.e&&u.e.fret===q.e.fret&&Math.abs(u.e.s-q.e.s)===1);
        const r=q.r=.0162-.00039*f-(adjacent?.00086*q.force:0);
        q.z=mix(.174+.01*lift+.003*f,.116+2*gauge(q.e?.s??2)+r,q.force)
      }
      for(let pass=0;pass<4;pass++)for(let f=0;f<3;f++){
        const p=ends[f],q=ends[f+1],dy=p.y-q.y,dz=p.z-q.z;
        const gap=Math.sqrt(Math.max(.010**2,(p.r+q.r+.001)**2-dy*dy-dz*dz));
        const delta=gap-(p.x-q.x);
        if(delta<=0||gap===0)continue;
        const a=(1-p.force)**2,b=(1-q.force)**2;
        if(a+b<.005)continue;
        p.x+=delta*a/(a+b);q.x-=delta*b/(a+b)
      }
      for(let f=0;f<4;f++){
        const {e,x,y,z,r,force}=ends[f],startX=cx+offsets[f]*.742+.013+.007*turn;
        fret.finger(f,V(startX,palmY+.028+.14*offsets[f]+.007*force,.145+.004*f/3),V(startX,palmY+.042,.218+.018*f),V(x+.23*(startX-x),y-.009,.226+.013*lift+.012*f),V(x,y,z),r);
        Object.assign(fret.tips[f].userData,{contact:force,midi:force>.76?e.n:-1,string:e?.s??-1,fret:e?.fret??-1})
      }
      fret.done();
      // Connect strokes with a Hermite recovery. On short alternations the pick travels
      // directly between the two sounding strings, with no snap back to a home pose.
      const d=t-prev.t,pWidth=prev.spread,u=mix(prev.first,prev.last,clamp(d/Math.max(.00001,pWidth)));
      const aTime=prev.t+pWidth,gap=(next?.t??t+2)-aTime;
      const short=next&&prev!==initial&&gap<.32;
      const enter=next?times(next.t-.151,next.t,t):0,leave=1-times(aTime,aTime+.165,t);
      let pickY=.06,pickZ=.197,dir=0,drag=0,active=0,s0=u;
      if(prev!==initial&&d<=pWidth){
        pickY=strY(u,-.326);pickZ=height(Math.round(u),-.326)+.002;
        dir=prev.dir;active=drag=1
      }else if(short){
        const blend=clamp((t-aTime)/gap),u1=1-blend,smooth=ease(blend);
        dir=mix(prev.dir,next.dir,smooth);
        const tangent=Math.min(.209,gap*2.31);
        pickY=mix(strY(prev.last,-.326),strY(next.first,-.326),smooth)
          +tangent*blend*u1*(next.dir*blend-prev.dir*u1);
        const arc=Math.sin(PI*blend);
        pickZ=mix(height(prev.last,-.326),height(next.first,-.326),smooth)+.002+Math.min(.043,.331*gap)*arc;
        active=1-.49*arc;drag=1-times(0,.026,Math.min(t-aTime,next.t-t));
        s0=mix(prev.last,next.first,smooth)
      }else if(next&&enter>0){
        const p=clamp((next.t-t)/.151);
        dir=next.dir;s0=next.first;active=enter;
        pickY=mix(.06,strY(s0,-.326),enter)+next.dir*.24*p*(1-p)**2;
        pickZ=mix(.197,height(s0,-.326)+.002,1-times(0,.063,next.t-t));
        drag=1-times(0,.026,next.t-t)
      }else if(prev!==initial&&leave>0){
        const p=clamp((t-aTime)/.165);
        dir=prev.dir;s0=prev.last;active=leave;
        pickY=mix(.06,strY(s0,-.326),leave)-prev.dir*.245*p*(1-p)**2;
        pickZ=mix(.197,height(s0,-.326)+.002,1-times(0,.064,t-aTime));
        drag=1-times(0,.026,t-aTime)
      }
      const ready=Math.max(prev!==initial?1-times(aTime+.058,aTime+.27,t):0,enter);
      const floating=acoustic?.116+.006*active+.144*pickY:.119+.589*pickY;
      const handX=(acoustic?-.353:-.413)+.023*pickY+.005*dir*active,handY=floating+.008*(1-ready);
      const liftZ=.221+.16*(pickZ-.149);
      pluck.palm.position.set(handX,handY,liftZ);pluck.palm.scale.set(.093,.07,.064);
      pluck.palm.rotation.set(.248-.62*pickY,-.13+.08*dir*active,.255+(acoustic?.04:.105)*active*dir+.61*pickY);
      pluckArm(V(handX-.067,handY+.048-.21*pickY,liftZ-.013));
      pick.position.set(-.326,pickY,pickZ+.0041);pick.rotation.set(.81+.105*active*dir,.038*dir*active,.135+.15*active*dir);
      for(let f=0;f<5;f++){
        const thumb=f===4,rad=thumb?.023:.019,baseX=handX+(thumb?.068:.056-f*.038),baseY=handY+(thumb?.017:-.021-.006*f);
        let x=baseX+.008,y=handY-.104+.005*f,z=.215-.004*f,amount=0,s=-1;
        if(acoustic){
          const row=arpeggios[f],n=at(row,t),prevN=row[n],future=row[n+1];
          const which=future&&t>=future.t-Math.min(.097,(future.t-(prevN?.t??future.t-.4))*.52)?n+1:n;
          const event=row[which];
          x=thumb?-.228:-.274-.038*f;
          if(thumb){y=.07;z=.189}else{y=[.006,-.015,-.036,-.014][f]+.11*pickY;z=.196+.008*f}
          if(event){
            const offset=t-event.t,lead=Math.min(.097,(event.t-(row[which-1]?.t??event.t-.4))*.52);
            const end=Math.min(.13,((row[which+1]?.t??event.t+.37)-event.t)*.47);
            const approach=times(-lead,-.002,offset)*(1-times(.002,end,offset));
            const recoil=times(0,Math.min(.05,end),offset);
            s=event.s;amount=approach*(1-times(0,.019,offset));
            y=mix(y,strY(s,x)+(thumb?-1:1)*(.031*recoil-.009*(1-times(-.05,0,offset))),approach);
            z=mix(z,height(s,x)+gauge(s)+rad+.042*recoil,approach)
          }
        }else if(thumb||f===0){
          x=pick.position.x+(thumb?.012:-.016);y=pickY+(thumb?.039:.036);z=pickZ+(thumb?.056:.023);
          amount=drag;s=Math.round(s0)
        }else {
          x=-.35-.042*f+.006*pickY;y-=.013-.005*active-.003*(f-2)-.007*dir*active;z+=.005+.007*f
        }
        pluck.finger(f,V(baseX,baseY,liftZ+.006),V(baseX+.012,baseY-.060,.274),V(x,y+.008,z+.049),V(x,y,z),rad);
        Object.assign(pluck.tips[f].userData,{contact:amount,string:s})
      }
      pluck.done();
      const p=V(),axis=V();
      for(let s=0;s<6;s++){
        const notes=runs[s],i=at(notes,t),event=notes[i],hold=pressure[s];
        const stop=hold?fretX(hold.e.fret):nut,age=event?t-event.t:10;
        const pickX=event?.pluck??-.326;
        const amplitude=event&&t<event.end?.0042*event.v*Math.exp(-age*8)*Math.sin(age*2*PI*10.7)*(1-times(event.end-.039,event.end,t)):0;
        const points=[saddle,pickX,stop,hold?.e.x??nut,nut];
        const divs=[0,8,35,38,45];
        axis.set(1,-(.5-s/5)*.052/scale,-.01/scale);
        for(let j=0,part=0;j<46;j++){
          if(j>divs[part+1])part++;
          const u=(j-divs[part])/(divs[part+1]-divs[part]);
          const x=mix(points[part],points[part+1],u),f=clamp((x-saddle)/(stop-saddle));
          p.set(x,strY(s,x)+amplitude*Math.sin(PI*f),height(s,x));
          wires.ring(s,j,p,axis,gauge(s))
        }
      }
      wires.done()
    }
    play(null);return play
  }
  // End guitar performance.

  // Hands in the singer's local frame. The glove-like silhouette comes from
  // a tapered palm and separate metacarpal, middle and distal finger pivots.
  // Bridge short breaths before smoothing. The microphone only returns to
  // the hip during instrumental rests, rather than pecking at every gap.
  const micLift=(()=>{
    const n=PHONES.length/12,hold=new Float32Array(n),y=new Float32Array(n);
    for(let i=0;i<n;i++){
      let v=0;
      for(let j=Math.max(0,i-27);j<=Math.min(n-1,i+10);j++)v=Math.max(v,PHONES[j*12+8]);
      hold[i]=v/255
    }
    const w=Array.from({length:55},(_,k)=>Math.exp(-((k-27)**2)/198));
    const sum=w.reduce((a,b)=>a+b,0);
    for(let i=0;i<n;i++){
      for(let j=0;j<w.length;j++)y[i]+=w[j]*hold[Math.max(0,Math.min(n-1,i+j-27))]/sum
    }
    return t=>{
      if(t==null||t<0)return 0;
      const q=Math.min(n-1.001,t*100),i=Math.floor(q);return Math.min(1,lerp(y[i],y[i+1],q-i))
    }
  })();
  function singerHands(hand,k,skin,brass){
    const V=(...a)=>new T.Vector3(...a);
    function loft(name,parent,sections,material){
      const p=[],uv=[],ii=[],n=24;
      for(let j=0;j<sections.length;j++){
        const [y,rx,rz,x=0,z=0]=sections[j];
        for(let i=0;i<n;i++){
          const a=i*tau/n,s=Math.sin(a),c=Math.cos(a),t=j/(sections.length-1);
          p.push(x+rx*s*(1+.065*c*c),y,z+rz*c*(1+.13*s*s));
          uv.push(i/n,t);
          if(j){
            const b=(j-1)*n+i,d=(j-1)*n+(i+1)%n;
            ii.push(b,d,b+n,d,d+n,b+n)
          }
        }
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(ii);geo.computeVertexNormals();
      const mesh=add(geo,material,0,0,0,parent);mesh.name=name;return mesh
    }
    const honey=paint(0xeca982,.02);
    function segment(parent,name,L,r,tip=false){
      const bone=group(0,0,0,parent);bone.name=name;
      const outline=[[-r*.82,.005],[-r*.6,.76],[-r*.2,.97],[0,1.015],[L*.28,1],[L*.63,.93],[L*.86,.94],[L,.9]];
      for(const [k,w] of [[.32,.82],[.62,.59],[.79,.33],[.86,.008]])outline.push([L+r*k,w]);
      loft(name+' · skin',bone,outline.map(([y,w])=>[y,w*r,w*r*.94,0,tip?.0025*Math.sin(y/L):0]),skin);
      if(tip){
        const nail=oval(bone,0,L*.80,-r*.835,r*.53,L*.345,r*.078,honey);
        nail.rotation.x=.053;nail.name=name+' · pad'
      }
      return bone
    }
    if(k<0){
      loft('Vocal · free palm',hand,[[-.042,.043,.044],[-.025,.074,.056],[.004,.078,.057],[.038,.09,.059],[.078,.106,.061,.002],[.116,.109,.051,.001],[.144,.103,.043,.003],[.157,.081,.029,.012],[.166,.047,.015,.012],[.17,.001,.001,.019]],skin);
      oval(hand,.05,.074,.032,.049,.061,.031,skin).rotation.z=-.51;
      for(let n=0;n<4;n++){
        const x=[-.077,-.028,.024,.076][n],y=[.124,.143,.151,.141][n];
        const r=[.0215,.024,.025,.024][n],L=[.112,.143,.156,.139][n];
        const a=segment(hand,'bear-free-'+n,L*.423,r*1.12);
        a.position.set(x,y,.002+.007*(n-1.5)**2);
        const b=segment(a,'bear-mid-'+n,L*.323,r*1.016);b.position.y=L*.423;
        const c=segment(b,'bear-tip-'+n,L*.254,r*.946,true);c.position.y=L*.323;
      }
      const thumb=segment(hand,'bear-free-4',.061,.035);thumb.position.set(.068,.054,.024);
      const end=segment(thumb,'bear-tip-4',.054,.029,true);end.position.y=.06;
    }else{
      // A cylindrical grasp, leaving the barrel's centre completely clear.
      // The thumb opposes the first two fingers. The wrist attaches behind the metacarpals.
      const pad=loft('Vocal · grip palm',hand,[[-.109,.008,.01,.085,-.022],[-.098,.043,.048,.091,-.025],[-.076,.052,.073,.098,-.028],[-.038,.055,.079,.102,-.025],[.012,.057,.08,.104,-.013],[.054,.057,.069,.102,-.004],[.09,.048,.057,.098,.002],[.105,.031,.035,.094,0],[.11,.001,.001,.092,0]],skin);
      oval(hand,.115,-.029,-.072,.071,.078,.072,skin).rotation.y=-.34;
      function wrap(points,r,name){
        const path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
        const geo=new T.TubeGeometry(path,27,r,14,false);
        const pos=geo.attributes.position;
        for(let j=0;j<28;j++){
          const u=j/27,base=path.getPointAt(u);
          const radius=1.17-.24*u+.037*Math.cos(u*PI*5.3)-.047*Math.exp(-((u-.39)**2)/.0015);
          for(let i=0;i<15;i++){
            const v=V().fromBufferAttribute(pos,j*15+i).sub(base).multiplyScalar(radius).add(base);
            pos.setXYZ(j*15+i,...v.toArray())
          }
        }
        geo.computeVertexNormals();
        const pivot=group(...points[0],hand);pivot.name=name+'-knuckle';
        const fold=group(...points[0].map(v=>-v),pivot);
        const mesh=add(geo,skin,0,0,0,fold);mesh.name=name;
        const p=points.at(-1);oval(fold,...p,r*.995,r*.99,r*.99,skin);
        return {path,fold}
      }
      for(let n=0;n<4;n++){
        const h=[.085,.025,-.030,-.081][n],r=[.028,.0285,.027,.024][n],a=[.085,.081,.077,.072][n];
        const {path,fold}=wrap([[.109,h-.017+.005*n,.022],[.084,h-.012+.003*n,.052],[.044,h+.005,a-.003],[-.006,h+.004,a],[-.049,h-.005,a*.763],[-a*.90,h-.007-.002*n,.026],[-a*.95,h-.011-.004*n,-.015+.003*n]],r,'bear-grip-'+n);
        if(n===2){
          const band=cyl(r*1.044,.018,brass,...path.getPoint(.46).toArray(),fold,30);
          band.quaternion.setFromUnitVectors(V(0,1,0),path.getTangent(.46));band.name='brushed-gold-band'
        }
      }
      wrap([[.117,.004,-.064],[.083,.032,-.081],[.032,.053,-.084],[-.007,.059,-.086],[-.047,.054,-.067]],.033,'bear-opposing-thumb');
      oval(hand,.076,.027,-.074,.064,.054,.039,skin).rotation.z=.39;
    }
  }
  function poseLeadHands(actor,mark,beat,rhythm,phrasing,stress,phonation,breath,speech,accent,moment){
    const {head,hands,arms}=actor,[left,right]=hands;
    const {step,sit,walk}=mark;
    const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
    const Q=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'));

    const handRig=actor.conductor??=(Array.from({length:5},(_,n)=>['free','mid','tip'].map(which=>left.getObjectByName('bear-'+which+'-'+n))));
    // Time-domain poses overlap at boundaries, with the wrist trailing the elbow.
    // Values: wrist, pitch/yaw/roll, little through index curls, thumb, splay.
    const poses={
      rest:[-.535,-.226,.219,2.48,-.96,.05,.48,.41,.34,.26,.48,.06],
      low:[-.498,-.293,.128,2.77,-1.17,.13,.63,.54,.47,.36,.54,.045],
      open:[-.997,.382,.323,.44,-.22,1.26,.29,.19,.14,.075,.19,.158],
      reach:[-.476,.373,.729,1.18,-.35,.33,.4,.29,.19,.12,.26,.138],
      chest:[-.193,.294,.388,.052,.18,-.98,.29,.22,.19,.145,.32,.068],
      cue:[-.826,.488,.487,.81,-.68,.71,.52,.41,.22,.105,.24,.114],
      point:[-.522,.543,.765,1.165,-.224,.135,.94,.92,.85,.035,.69,.048],
      punch:[-.818,.708,.396,.52,-.43,.32,.96,.97,.95,.94,.91,.01],
      bow:[-.385,.106,.426,1.85,.32,-.55,.36,.26,.19,.17,.27,.083],
      up:[-.76,.994,.257,.012,-.42,.21,.93,.92,.81,.026,.64,.062]
    };
    const rest=poses.rest.slice(),seated=[-.411,.078,.46,1.79,.295,-.39,.36,.29,.26,.18,.41,.066];
    for(let i=0;i<rest.length;i++)rest[i]=lerp(rest[i],seated[i],sit);
    rest[2]+=.105*step;rest[0]-=.029*walk;
    const out=rest.slice(),bias=Q(...rest.slice(3,6));
    let open=0,point=0,drive=0,chest=0,lift=0;
    const cues=mark.handCues||[];
    for(let z=0;z<cues.length;z++){
      const [start,stop,name]=cues[z],before=cues[z-1],after=cues[z+1];
      if(moment<start-.89||moment>stop+.92)continue;
      const p=poses[name],u=(moment-start)/(stop-start);
      // Passing directly to the next cue preserves momentum across a phrase.
      const incoming=before&&start-before[1]<.44,outgoing=after&&after[0]-stop<.44;
      const at=offset=>{
        const t=moment-offset;
        const rise=incoming?smooth((t-(start+before[1])*.5+.366)/.732):smooth((t-start+.27)/.79);
        const fall=outgoing?1-smooth((t-(stop+after[0])*.5+.366)/.732):smooth((stop+.31-t)/.815);
        return rise*fall
      };
      const w=at(0),wrist=at(.066),f=at(.103);
      const W=.905+.095*Math.sin(PI*clamp(u)),weight=w*W;
      for(let n=0;n<3;n++)out[n]+=(p[n]-rest[n])*weight;
      const linkNext=outgoing&&moment>stop-.44;
      for(let ax=3;ax<6;ax++)out[ax]+=(p[ax]-rest[ax])*wrist;
      for(let n=6;n<12;n++)out[n]+=(p[n]-rest[n])*f;
      if(name==='open'||name==='reach'||name==='cue')open+=w;
      if(name==='point'||name==='up')point+=w;
      if(name==='punch')drive+=w;
      if(name==='chest')chest+=w;
      if(name==='up')lift+=w;
      // Leading arc and gradual reversal keep the hand away from the ribcage.
      out[0]-=(incoming||outgoing?.024:.055)*w*(1-w)*4;
      out[2]+=(incoming||outgoing?.027:.117)*w*(1-w)*4;
      out[1]+=.047*Math.sin(PI*2*clamp(u))*w;
    }
    const active=clamp(point+open+drive+lift);
    const phrase=mark.handBeat??phrasing;
    out[0]+=-.015*phrase-.021*active*stress-.020*drive*phonation;
    out[1]+=(.023+.014*active)*phrase+.012*breath+.038*stress*active+.045*drive*(beat-.45);
    out[2]+=.015*rhythm+.024*active*stress+.017*phonation;
    // The supporting hand traces a small arc on a sung accent. No keypress teleports it.
    bias.copy(Q(...out.slice(3,6)));
    bias.multiply(Q(.047*phrase+.065*stress*active,.021*rhythm,.068*phrase-.057*stress));
    const measured=mark.observed;
    if(measured){
      const w=measured.wristOutWeight,front=clamp(measured.depth*1.61)*measured.depthWeight;
      const intent=clamp(point+lift+drive),liftY=.383+.545*measured.wristUp;
      const wx=Math.max(-1.16,Math.min(-.031,-.392-.55*measured.wristOut));
      const wy=Math.max(-.352,Math.min(1.095,liftY));
      const wz=Math.min(.79,.163+.58*front+.115*clamp(.6+measured.wristUp)+.17*clamp(.45-measured.wristOut));
      const apply=w*(.94-.39*intent);
      out[0]=lerp(out[0],wx,apply);
      out[1]=lerp(out[1],wy,apply);
      out[2]=lerp(out[2],wz,apply*.78);
      const chestClear=smooth((out[0]+.52)/.245),faceClear=smooth((out[1]-.38)/.29)*smooth((out[0]+.59)/.252);
      out[2]=lerp(out[2],Math.max(out[2],.434),chestClear);
      out[2]=lerp(out[2],Math.max(out[2],.615),faceClear)
    }
    // The leg targets are in actor space. Bring them into the mirrored shoulder
    // frame after knee IK so that a crouch and a seated pose have the same limits.
    const invBody=actor.torso.quaternion.clone().invert();
    const shoulderPoint=p=>{
      const q=p.clone().sub(actor.torso.position).applyQuaternion(invBody);
      q.x*=-1;return q
    };
    const knees=actor.legs.map(limb=>shoulderPoint(limb.lower.position));
    const softMax=(x,y,s=.025)=>.5*(x+y+Math.hypot(x-y,s));
    const low=smooth((.29-out[1])/.47);
    const high=smooth((out[1]-.29)/.39);
    const knee=knees[1];
    // Preserve the optical up/down accent. Low gestures pass outside a raised
    // knee, high gestures arc around the cheek rather than through the mask.
    const raised=smooth((knee.y+.35)/.29);
    const cross=smooth((out[0]+.63)/.40);
    const clearance=.594+.115*high+.074*raised;
    out[2]=softMax(out[2],.156+(clearance-.156)*smooth((out[0]+.76+.057*raised)/.365));
    const under=smooth((knee.y+.52-out[1])/.54);
    const edge=softMax(.548,-knee.x+.41);
    const lateral=softMax(.271+.416*high,softMax(.47*low+.15,.158+under*(edge-.158)));
    out[0]=-softMax(-out[0],lateral,.059);
    const shoulder=vec(-.392,.383,.028),delta=vec(out[0],out[1],out[2]).sub(shoulder);
    const distance=delta.length(),reach=.813;
    if(distance>.74)delta.setLength(.74+(reach-.74)*Math.tanh((distance-.74)/(reach-.74)));
    left.position.copy(shoulder).add(delta);
    // Keep a slight bend in the arm at full reach and point elbows out beside the torso.
    function chain(limb,base,end,pole,radius){
      const f=end.clone().sub(base),d=f.length();f.normalize();
      pole.addScaledVector(f,-pole.dot(f)).normalize();
      const spare=radius*radius-.25*d*d;
      const lift=Math.sqrt(.0035+.5*(spare+Math.hypot(spare,.011)));
      const elbow=base.clone().lerp(end,.5).addScaledVector(pole,lift);
      link(limb.upper,base,elbow,.414);link(limb.lower,elbow,end,.415);
      return elbow
    }
    const pole=vec(-.79,-.78,-.64);
    if(measured)pole.lerp(vec(-.39-.75*measured.elbowOut,measured.elbowUp-.32,-.54),.77*measured.elbowOutWeight);
    pole.x-=.37+.28*low;
    pole.z+=.36+.66*cross+.24*raised;
    pole.y+=.41*raised;
    const elbow=chain(arms[0],shoulder,left.position,pole,.419);
    const fore=left.position.clone().sub(elbow).normalize(),desired=vec(0,1,0).applyQuaternion(bias);
    const limit=.608+.09*chest+.048*active;
    const theta=Math.acos(Math.min(1,Math.max(-1,fore.dot(desired))));
    if(theta>.005){
      const corrective=new T.Quaternion().setFromUnitVectors(desired,fore);
      bias.premultiply(new T.Quaternion().slerp(corrective,1-limit*Math.tanh(theta/limit)/theta))
    }
    left.quaternion.copy(bias);
    for(let i=0;i<4;i++){
      const [root,middle,tip]=handRig[i],u=clamp(out[i+6]+.025*stress*(i===3?1-point:1)+.016*phrase);
      const spread=(1.52-i)*out[11]*(1-.6*u);
      root.rotation.set(.026+.981*u,(1.5-i)*.038*u,spread,'ZXY');
      middle.rotation.x=.042+1.37*u;
      tip.rotation.x=.03+.873*u;
    }
    const [thumb,,end]=handRig[4],opposition=out[10];
    thumb.rotation.set(.34+.732*opposition,-.62*opposition,-.96+1.04*opposition,'ZXY');
    end.rotation.x=.23+.74*opposition;
    // The capsule, the gripping fingers and the handle never slide against one another.
    const mirroredHead=head.quaternion.clone();mirroredHead.y*=-1;mirroredHead.z*=-1;
    const mouth=actor.mouth.position.clone().multiply(head.scale).applyQuaternion(mirroredHead).add(head.position);
    const transfer=mark.observed,atTime=transfer?.sec??-1;
    const early=atTime>=0&&atTime<13?1-smooth((atTime-11.82)/.77):0;
    const lower=1-Math.max(speech.mic,atTime>11.82&&atTime<14?1:0)*(1-early);
    const direction=vec(-.607-.037*phrase,.632+.036*phonation,-.493).normalize()
      .lerp(vec(-.22,.633,.741).normalize(),lower).normalize();
    const aim=vec(.19+.007*phrase,-.063-.023*phonation,.166+.018*phonation).applyQuaternion(mirroredHead).add(mouth);
    const hold=vec(.575+.013*rhythm,.049+.026*phrase+.206*sit,.382+.138*sit-.075*step);
    right.position.copy(aim).addScaledVector(direction,-.264).lerp(hold,lower);
    right.position.z+=.184*lower*(1-lower)*4;
    right.quaternion.setFromUnitVectors(upAxis,direction);
    right.rotateY(-.115-.21*lower+.04*phrase);
    // Resolve the cradle in character coordinates, including the reflected arm
    // space. Both transforms coincide at pickup, even after seeking backwards.
    if(atTime>11.14&&atTime<13.14){
      const u=smooth((atTime-11.14)/1.125)*(1-smooth((atTime-12.47)/.67));
      const invRoot=actor.a.quaternion.clone().invert();
      const dock=shoulderPoint(singerMicDock().sub(actor.a.position).applyQuaternion(invRoot).divide(actor.a.scale));
      const facing=singerMicTilt().applyQuaternion(invRoot).applyQuaternion(invBody);
      facing.x*=-1;
      const pickup=new T.Quaternion().setFromUnitVectors(upAxis,facing);
      right.position.lerp(dock,u);
      right.position.z+=.058*u*(1-u)*4;
      right.quaternion.slerp(pickup,u)
    }
    // Open the grip on approach, then close from little finger to index.
    // The ring and each fingertip move with their own knuckle.
    const curlPivots=actor.curlPivots??=Array.from({length:5},(_,n)=>right.getObjectByName((n===4?'bear-opposing-thumb':'bear-grip-'+n)+'-knuckle'));
    for(const [n,pivot] of curlPivots.entries()){
      const spread=atTime<0?0:(.59+.41*smooth((atTime-11.19)/.62))*(1-smooth((atTime-12.12+.025*n)/.266));
      pivot.rotation.y=spread*(n===4?-.59:1.04-.126*n);
      pivot.rotation.z=spread*(n===4?-.18:(n-1.5)*.053)
    }
    const gripRoot=vec(.116,-.041,-.124).applyQuaternion(right.quaternion).add(right.position);
    const base=vec(.392,.383,.028),axis=gripRoot.clone().sub(base);
    const extra=axis.length()-.826;
    // Protract the shoulder as the grip goes forward. The sleeve stays in the jacket.
    base.addScaledVector(axis.normalize(),.5*(extra+Math.hypot(extra,.041))*.76);
    const support=vec(.8,-.88,-.52);
    if(transfer)support.lerp(vec(.43+.64*transfer.micSide,transfer.micElbow-.58,-.49),.69*transfer.micSideWeight);
    const kneeRise=smooth((knees[0].y+.256)/.36);
    support.x+=.37+.51*kneeRise;support.z+=.29+.12*kneeRise;
    support.y+=.82*kneeRise+.49*smooth((knees[0].y+.026)/.14);
    chain(arms[1],base,gripRoot,support,.427);
  }

  const bandCotton={
    bear:knit(0xfffdf8,.003),cat:knit(0xf6f5ef,.003),rabbit:knit(0xfaf6ef,.003),
    panda:knit(0xf5f6f5,.003),raccoon:knit(0xf7f5ed,.003)
  };
  function animal(kind,x,y,z,size,skin,jacket,rot){
    jacket=bandCotton[kind];
    if(kind==='bear')skin=paint(0xd99a70,.015);
    const a=group(x,y,z,band);a.scale.setScalar(size);a.rotation.y=rot;
    const torso=group(0,.82,0,a),head=group(0,1.02,.012,torso);
    const bear=kind==='bear',cat=kind==='cat',rabbit=kind==='rabbit',panda=kind==='panda',coon=kind==='raccoon';
    const trim=paint(0x35343a,.07);
    const eyes=group(0,.085,0,head);
    const legs=[],arms=[],fingers=[];
    a.name='artist-'+kind;torso.name=kind+'-pelvis';head.name=kind+'-head';
    // The parent of a foot is the artist's floor origin, independently of chest sway.
    if(bear||cat||coon){
      const trousers=knit(bear?0x1a1920:0x1f2026,.005),crease=knit(bear?0x2b2a30:0x303239);
      const welt=paint(0x43382f,.22),sole=paint(0xede2cc,.09),leather=paint(bear?0x231e26:0x33313c,.26);
      const shapeLeg=(p,top,end,m)=>{
        add(shape('cloth'+top+end,()=>new T.CylinderGeometry(top,end,.424,20)),m,0,-.20,0,p);
        oval(p,0,-.382,0,end,.101,end,m)
      };
      for(const d of [-1,1]){
        const upper=group(0,0,0,a),lower=group(0,0,0,a),shoe=group(0,0,0,a),shade=group(0,.027,0,a);
        shoe.name=kind+'-shoe-'+d;upper.name=kind+'-thigh-'+d;lower.name=kind+'-knee-'+d;
        shapeLeg(upper,.189,.162,trousers);shapeLeg(lower,.163,.137,trousers);
        oval(upper,0,-.01,0,.184,.144,.168,trousers);
        oval(lower,0,0,0,.161,.123,.163,trousers);
        for(let j=0;j<2;j++)oval(lower,0,-.236-j*.052,.008,.157,.036,.152,j?trousers:crease).rotation.z=d*(j?.114:-.088);
        cyl(.151,.062,crease,0,-.301,0,lower,24);
        rod([d*.158,-.018,.012],[d*.15,-.249,.019],.006,crease,lower);
        // Layered vulcanised sole, padded quarter, contrasting toe, tongue and crossed laces.
        oval(shoe,0,-.057,.066,.187,.064,.307,welt);
        oval(shoe,0,-.03,.068,.19,.063,.306,sole);
        oval(shoe,0,.046,.056,.18,.123,.278,leather);
        oval(shoe,0,.049,.228,.17,.088,.145,sole);
        oval(shoe,0,.103,.064,.121,.087,.136,leather);
        oval(shoe,0,.113,-.041,.162,.053,.161,leather);
        for(let j=0;j<3;j++){
          const y=.181-.014*j,z=.091+j*.044;
          for(const side of [-1,1]){
            oval(shoe,side*.084,y-.014,z,.017,.013,.016,steel);
            rod([side*.081,y,z],[-side*.076,y-.011,z+.041],.009,sole,shoe)
          }
        }
        
        for(const side of [-1,1]){
          rod([side*.167,.088,-.085],[side*.176,.032,.096],.013,sole,shoe);
          rod([side*.171,.086,-.024],[side*.178,.039,.129],.008,sole,shoe)
        }
        box(.06,.074,.018,leather,0,.051,-.215,shoe);
        box(.054,.017,.02,sole,0,.058,-.219,shoe);
        const sm=new T.MeshBasicMaterial({map:glowMap,color:0x0a030c,transparent:true,depthWrite:false,opacity:.95});
        const contact=add(shape('shoe-contact',()=>new T.PlaneGeometry(1.07,1.42)),sm,0,0,.078,shade);contact.rotation.x=-PI/2;
        legs.push({upper,lower,shoe,shade})
      }
    }else if(!rabbit)for(const k of [-1,1]){
      rod([.18*k,.76,0],[.235*k,.23,.008],.157,inky,a);
      cyl(.161,.09,trim,.234*k,.314,.012,a,16);
      oval(a,.245*k,.166,.078,.202,.143,.29,cream);
      oval(a,.245*k,.116,.096,.208,.064,.302,inky);
      oval(a,.245*k,.168,.24,.184,.092,.152,trim);
      for(let l=0;l<2;l++)box(.176,.026,.035,ivory,.245*k,.276-l*.021,.163+l*.054,a).rotation.z=k*.11
    }
    {
      // Tailor panels to the same rings as the body. Y and Z are in the chest joint's local frame.
      const outfit=group(0,0,0,torso);
      const cut=bear?[
        [-.225,.412,.289],[-.211,.446,.313],[-.164,.448,.315],[-.077,.436,.310],
        [.045,.424,.315],[.165,.427,.326],[.312,.457,.331],[.422,.483,.313],
        [.464,.473,.291],[.502,.394,.26],[.553,.247,.216],[.593,.195,.169]
      ]:[
        [-.196,.361,.27],[-.176,.409,.282],[-.118,.409,.287],[-.086,.427,.304],
        [.03,.436,.312],[.18,.438,.32],[.309,.435,.313],[.42,.462,.30],
        [.47,.45,.271],[.515,.357,.251],[.558,.225,.194],[.588,.183,.163]
      ];
      const expo=bear?2.72:2.42;
      const rib=knit(0xecebe6,.002),thread=paint(0xcac8c1),shade=paint(0x302f34,.04);
      function radii(y){
        let i=1;
        while(i<cut.length-1&&y>cut[i][0])i++;
        const a=cut[i-1],b=cut[i],f=Math.min(1,Math.max(0,(y-a[0])/(b[0]-a[0])));
        return [a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f]
      }
      function fold(x,y){
        const a=Math.abs(x),v=.005*Math.sin(a*39+y*3.2)+.0035*Math.sin(58*x+y*11);
        return v*(.7+.3*Math.sin(y*12))+.012*Math.exp(-((y+.055-.07*Math.sin(11*x))**2)/.00165)*Math.min(1,a*4)
      }
      function spot(x,y,d=0){
        const [w,l]=radii(y);
        const z=l*Math.pow(Math.max(0,1-Math.pow(Math.abs(x)/w,expo)),1/expo);
        return new T.Vector3(x,y,z+fold(x,y)+d)
      }
      function sheet(mat,nx,ny,make){
        const v=[],uv=[],indices=[];
        for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
          const p=make(i/nx,j/ny);
          v.push(p.x,p.y,p.z);uv.push(i/nx,j/ny);
          if(i&&j){const d=j*(nx+1)+i,c=d-1,b=d-nx-1,a=b-1;indices.push(a,b,c,c,b,d)}
        }
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        geo.setIndex(indices);geo.computeVertexNormals();add(geo,mat,0,0,0,outfit)
      }
      function panel(mat,rows,depth=.01,ridge=0,mirror=1){
        sheet(mat,8,(rows.length-1)*3,(u,v)=>{
          const f=v*(rows.length-1),i=Math.min(rows.length-2,Math.floor(f)),p=rows[i],q=rows[i+1];
          const r=p.map((num,k)=>num+(q[k]-num)*(f-i));
          const s=mirror===1?u:1-u;
          return spot(mirror*(r[1]+(r[2]-r[1])*s),r[0],depth+Math.sin(s*PI)*ridge)
        })
      }
      function seam(mat,points,r,d=.02){
        const path=new T.CatmullRomCurve3(points.map(([x,y,dz])=>spot(x,y,dz??d)));
        add(new T.TubeGeometry(path,Math.max(6,points.length*3),r,5,false),mat,0,0,0,outfit)
      }
      function stud(x,y,r,mat,depth=.024){
        const p=spot(x,y,depth);
        const n=cyl(r,.009,mat,p.x,p.y,p.z,outfit,16);n.rotation.x=PI/2;
        n.rotation.z=x*1.2;
        return n
      }
      const bodyMat=jacket;
      const spow=v=>Math.sign(v)*Math.pow(Math.abs(v),2/expo);
      sheet(bodyMat,64,44,(u,v)=>{
        const theta=(u-.5)*tau,yy=cut[0][0]+v*(cut[cut.length-1][0]-cut[0][0]);
        const [w,l]=radii(yy),x=spow(Math.sin(theta))*w,side=spow(Math.cos(theta));
        return new T.Vector3(x,yy,l*side+fold(x,yy)*Math.sign(side))
      });
      for(const j of [0,cut.length-1]){
        const [y,w,d]=cut[j];
        const plug=cyl(1,.028,shade,0,y+(j?-.011:.012),0,outfit);
        plug.scale.x=w;plug.scale.z=d
      }
      // A close ribbed crew neck, drop shoulder and double-needle hem.
      const bottom=cut[0][0],row=y=>Array.from({length:23},(_,n)=>[(n-11)*.034,y+.011*Math.pow((n-11)/11,2)]);
      seam(rib,row(bottom+.031),.0085,.005);seam(thread,row(bottom+.044),.0019,.007);
      for(const k of [-1,1]){
        seam(rib,[[.361*k,.023],[.379*k,.164],[.379*k,.334],[.363*k,.455]],.005,.005);
        seam(rib,[[.363*k,.452],[.303*k,.485],[.216*k,.518]],.006,.006);
        // Short radiating compression folds from the underarm and waistband.
        for(const [y,rise,width] of [[.267,-.061,.098],[.22,-.069,.06],[-.093,.045,.121]]){
          const edge=(y>0?.372:.361)*k;
          const path=Array.from({length:6},(_,n)=>[edge-width*k*n/5,y+rise*n/5,.006*Math.sin(Math.PI*n/5)-.004]);
          seam(jacket,path,.006,.004)
        }
      }
      const collar=h=>Array.from({length:21},(_,n)=>{
        const t=(n-10)/10;return [.187*t,.433+.067*(1-Math.sqrt(1-t*t))+h]
      });
      seam(rib,collar(.018),.022,.014);seam(thread,collar(-.006),.002,.012);
      seam(jacket,collar(.027),.006,.034);
      // Small sewn-in tab carried at the side seam; front of the T-shirt left blank.
      const y=bottom+.071;
      panel(shade,[[y,.258,.332],[y+.043,.258,.332]],.011,.001);
      for(let n=0;n<3;n++)seam(rib,[[.268,y+.031-n*.009],[.32-n*.008,y+.031-n*.009]],.0019,.018);
      // Fuse the rigid panels by finish, leaving each joint independent.
      const piles=new Map();
      for(const mesh of outfit.children){
        if(!mesh.isMesh)continue;
        if(!piles.has(mesh.material))piles.set(mesh.material,[]);
        piles.get(mesh.material).push(mesh)
      }
      for(const [mat,parts] of piles){
        if(parts.length<2)continue;
        const pos=[],norm=[],tex=[],idx=[];
        for(const m of parts){
          m.updateMatrix();
          const g=m.geometry.clone().applyMatrix4(m.matrix),a=g.attributes,base=pos.length/3;
          for(const [out,attr] of [[pos,a.position],[norm,a.normal],[tex,a.uv]])for(const q of attr.array)out.push(q);
          for(let j=0;j<(g.index?g.index.count:a.position.count);j++)idx.push(base+(g.index?g.index.getX(j):j));
          g.dispose();m.removeFromParent()
        }
        const g=new T.BufferGeometry();
        for(const [name,arr,size] of [['position',pos,3],['normal',norm,3],['uv',tex,2]])g.setAttribute(name,new T.Float32BufferAttribute(arr,size));
        g.setIndex(idx);add(g,mat,0,0,0,outfit)
      }
    }
    // Continuous cheek and brow surface, with pigmented fur following the mesh.
    const faceTone=coon?0x938271:bear?0xb87448:cat?0xe1a960:rabbit?0xf2e5d3:0xeee6db;
    const charcoal=paint(0x171620,.08),smoke=paint(0x292437,.2),bronze=paint(0xc3854c,.65);
    const enamel=paint(0x11111b,.36),ebony=paint(0x1f151b,.17),gum=paint(0x933e42);
    const facemat=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,envMapIntensity:.35,bumpMap:fabric,bumpScale:.00033});
    function line3(parent,pts,r,mat,n=16){
      const path=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
      return add(new T.TubeGeometry(path,n,r,7,false),mat,0,0,0,parent)
    }
    function stroke(parent,pts,r,mat,flatness=.72,groove=0){
      const path=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),seg=17,sides=12,arr=[],uv=[],inds=[];
      const frames=path.computeFrenetFrames(seg,false);
      for(let j=0;j<=seg;j++){
        const u=j/seg,pt=path.getPointAt(u),rad=r*(.024+Math.pow(Math.sin(PI*u),.62)*(1.24-.48*u));
        for(let i=0;i<=sides;i++){
          const theta=tau*i/sides,rr=rad*(1+groove*Math.cos(4*theta));
          const point=pt.clone().addScaledVector(frames.normals[j],rr*Math.cos(theta)).addScaledVector(frames.binormals[j],rr*flatness*Math.sin(theta));
          arr.push(...point.toArray());uv.push(i/sides,u);
          if(i&&j){const q=j*(sides+1)+i;inds.push(q-sides-2,q-sides-1,q,q-sides-2,q,q-1)}
        }
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(arr,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(inds);geo.computeVertexNormals();
      return add(geo,mat,0,0,0,parent)
    }
    function softPlate(parent,outline,z,depth,bevel,mat,inset){
      const path=new T.Shape();path.moveTo(...outline[0]);
      for(const p of outline.slice(1)){
        if(p.length===6)path.bezierCurveTo(...p);else if(p.length===4)path.quadraticCurveTo(...p);else path.lineTo(...p)
      }
      path.closePath();
      if(inset){const cutout=new T.Path(path.getPoints(18).map(p=>new T.Vector2(p.x*inset[0]+inset[2],p.y*inset[1])));cutout.closePath();path.holes.push(cutout)}
      return add(new T.ExtrudeGeometry(path,{depth,bevelSegments:3,bevelSize:bevel,bevelThickness:bevel,curveSegments:11}),mat,0,0,z,parent)
    }
    const headMesh=addSculpt(kind+'.Face',head,facemat);
    headMesh.name=kind+'.Face';headMesh.scale.set(.73,.78,.715);head.scale.set(.79,.916,.86);
    const earMat=knit(faceTone,.001),innerMat=paint(bear?0x693421:panda?0x584149:0xda887b);
    // The iris is a shallow optical dome. A hand-painted radial pattern is baked once per artist.
    const irisMap=texture(256,256,(ctx,w,h)=>{
      const hues=coon?['#152729','#396450','#a7b864','#ffe6af']:cat?['#09242f','#115054','#2eb598','#c1ef99']:rabbit?['#2c152d','#65344b','#d07759','#ffd993']:bear?['#341b28','#824735','#ee9440','#ffe398']:['#191832','#40355a','#946cca','#f6bf93'];
      const grad=ctx.createLinearGradient(128,16,128,244);
      for(const [i,t] of [0,.38,.71,1].entries())grad.addColorStop(t,hues[i]);
      ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);ctx.translate(128,128);
      for(let i=0;i<156;i++){
        let t=tau*i/156,u=65+10*Math.cos(i*2.21),v=103+15*Math.cos(i*4.93);
        ctx.beginPath();ctx.moveTo(u*Math.cos(t),u*Math.sin(t));ctx.lineTo(v*Math.cos(t+.04),v*Math.sin(t+.04));
        ctx.lineWidth=1.2+.9*Math.sin(i*7.3);ctx.strokeStyle=i%3?'#ffeca538':'#0f153858';ctx.stroke()
      }
      const edge=ctx.createRadialGradient(0,0,0,0,0,128);
      for(const [u,c] of [[0,'#0d0c1b'],[.53,'#0b0a19'],[.608,'#100e20'],[.66,'#14101f33'],[.81,'#14132000'],[.91,'#17142573'],[.965,'#100e21'],[1,'#16111e']])edge.addColorStop(u,c);
      ctx.fillStyle=edge;ctx.fillRect(-128,-128,256,256);
      const rim=ctx.createRadialGradient(-31,-56,0,-31,-56,79);rim.addColorStop(0,'#b6e7ff76');rim.addColorStop(1,'#7685cb00');
      ctx.fillStyle=rim;ctx.fillRect(-128,-128,256,256)
    });
    const irisMaterial=new T.MeshStandardMaterial({map:irisMap,emissiveMap:irisMap,emissive:0xffffff,emissiveIntensity:.56,roughness:.42,metalness:0,envMapIntensity:.23});
    const sclera=new T.MeshStandardMaterial({color:0xb29d86,emissive:0xfed0a1,emissiveIntensity:.086,roughness:.44,envMapIntensity:.24});
    const mainCatch=flat(0xfffdf6),sideCatch=flat(0xbfe7ff),lowerCatch=flat(cat?0xa4ffd6:rabbit?0xffd394:0xffdfab);
    const irisDome=shape('irisDome',()=>{
      const g=new T.SphereGeometry(1,40,13,0,tau,0,PI/2);g.rotateX(PI/2);
      const {position:pos,uv}=g.attributes;
      for(let i=0;i<pos.count;i++)uv.setXY(i,.5+.5*pos.getX(i),.5+.5*pos.getY(i));return g
    });
    const articulated=new Set();
    for(const k of [-1,1]){
      {
        const ex=.213;
        const eyeRoot=group(k*ex,-.022,.489,eyes);
        eyeRoot.scale.set(.805,.79,.84);eyeRoot.name=kind+'-eye-'+k;eyeRoot.rotation.y=k*(bear?.32:.372);
        const rim=group(0,0,0,eyeRoot);rim.scale.x=k;
        const irisRoot=group(0,0,0,eyeRoot);irisRoot.name=kind+'-iris-'+k;
        const brow=group(k*ex,bear?.277:cat?.248:rabbit?.245:.257,.435,head);
        brow.name=kind+'-brow-'+k;brow.rotation.y=k*.37;brow.scale.x=k;
        articulated.add(eyeRoot);articulated.add(irisRoot);articulated.add(brow);
        const orbScale=bear?.89:1;
        rim.scale.multiplyScalar(orbScale);
        oval(rim,0,0,-.003,.116,.125,.038,ebony);
        oval(rim,0,-.004,.002,.114,.119,.038,sclera);
        const lensGroup=group(-k*.009,-.001,bear?.038:.04,irisRoot);lensGroup.scale.setScalar(orbScale);
        const disk=add(irisDome,irisMaterial,0,0,0,lensGroup);disk.scale.set(.084,.099,.019);
        oval(lensGroup,-.028,.041,.017,.020,.022,.004,mainCatch);
        oval(lensGroup,.001,.060,.016,.008,.008,.003,sideCatch);
        oval(lensGroup,.032,-.039,.017,.010,.009,.003,lowerCatch);
        stroke(rim,[[-.117,.002,.016],[-.079,.083,.025],[-.005,.118,.022],[.072,.095,.023],[.112,.044,.019],[.136,.059,.013]],.017,ebony,.91);
        stroke(rim,[[-.092,-.069,.014],[-.032,-.117,.013],[.048,-.110,.014],[.091,-.080,.021]],.006,earBrown,.9);
        if(cat||rabbit)stroke(rim,[[.077,.08,.026],[.112,.084,.022],[.138,.101,.013]],.009,ebony,.87);
        stroke(brow,[[-.114,cat?-.003:.008,.006],[-.039,.032,.012],[.04,.029,.01],[.108,-.004,-.008]],bear?.029:.021,panda||bear?charcoal:earBrown,.82)
      }
    }
    const mouth=group(0,-.31,.796,head);mouth.name=kind+'-mouth';

    for(const [part,roughness,metalness] of [['Shell',.29,.12],['Bill',.31,.09],['Jaw',.36,.05],['Binding',.63,.06],['Hardware',.28,.68],['Coiffure',.67,0]]){
      const material=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,envMapIntensity:part==='Shell'?.76:.51});
      const piece=addSculpt(kind+'.Mask'+part,head,material);
      if(part==='Jaw'){piece.position.set(0,-.306,.401);articulated.add(piece)}
    }
    // Combine only parts fixed in the same local frame, retaining blinks and lip sync.
    for(const rigidFrame of [head,eyes,mouth]){
      rigidFrame.updateWorldMatrix(true,true);
      const inv=rigidFrame.matrixWorld.clone().invert(),sets=new Map();
      rigidFrame.traverse(piece=>{
        if(!piece.isMesh||piece.material.vertexColors||piece.userData.sourceMesh)return;
        for(let n=piece.parent;n!==rigidFrame;n=n.parent)if(n===eyes||n===mouth||articulated.has(n))return;
        if(!sets.has(piece.material))sets.set(piece.material,[]);
        sets.get(piece.material).push(piece)
      });
      for(const [mat,pieces] of sets){
        if(pieces.length<2)continue;
        const p=[],n=[],uv=[],idx=[];
        for(const piece of pieces){
          const m=new T.Matrix4().multiplyMatrices(inv,piece.matrixWorld);
          const part=piece.geometry.clone().applyMatrix4(m),base=p.length/3,atts=part.attributes;
          for(const [to,from] of [[p,atts.position],[n,atts.normal],[uv,atts.uv]])for(const v of from.array)to.push(v);
          const flipped=m.determinant()<0;
          for(let i=0;i<(part.index?.count||atts.position.count);i+=3){
            for(const q of flipped?[0,2,1]:[0,1,2])idx.push(base+(part.index?part.index.getX(i+q):i+q))
          }
          piece.removeFromParent();part.dispose()
        }
        const merged=new T.BufferGeometry();
        for(const [key,arr,d] of [['position',p,3],['normal',n,3],['uv',uv,2]])merged.setAttribute(key,new T.Float32BufferAttribute(arr,d));
        merged.setIndex(idx);add(merged,mat,0,0,0,rigidFrame)
      }
    }
    const hands=[];
    if(bear){
      const tux=paint(0x1a1a24,.19),shirt=knit(0xe5dcc9),pad=paint(0x935130),brass=paint(0xdaa96d,.68);
      // Two freely moving sleeves. Hand pivots and finger joints are kept out of mesh batching.
      for(const k of [-1,1]){
        const armSpace=group(0,0,0,torso);armSpace.scale.x=-1;armSpace.name=k>0?'Right · live mic':'Left · gesture';
        const upper=group(0,0,0,armSpace),lower=group(0,0,0,armSpace),hand=group(0,0,0,armSpace);
        upper.name='shoulder-'+k;lower.name='elbow-'+k;hand.name='hand-'+k;
        // The original Blender shoulder keeps its cloth folds. The turned sleeve
        // ends before the elbow, with a separate skin bridge inside the sleeve.
        const teeSleeve=addSculpt('bear.Upper'+k,upper,jacket);
        teeSleeve.scale.set(1.09,.78,1.08);
        const binding=knit(0xe8e7e1,.002);
        cyl(.151,.027,binding,0,-.287,0,upper,48);
        cyl(.152,.004,shirt,0,-.276,0,upper,48);
        oval(upper,0,-.344,0,.106,.144,.103,skin);
        // Continuous tapered forearm. The wrist terminates inside the existing
        // metacarpal cushion, so the hand, fingers and mic hold need no new offsets.
        const inkMap=texture(1024,768,(c,w,h)=>{
          c.fillStyle='#d99a70';c.fillRect(0,0,w,h);
          c.lineCap='round';c.lineJoin='round';
          const soot='#383135',wash='#514043',rust='#923830';
          function star(x,y,r,ink){
            c.fillStyle=ink;c.beginPath();
            for(let j=0;j<8;j++){
              const a=j*Math.PI/4,s=j%2?.22:1;
              c.lineTo(x+Math.cos(a)*r*s*.73,y+Math.sin(a)*r*s)
            }
            c.closePath();c.fill()
          }
          function draw(path,width,ink,fill=false){
            const line=new Path2D(path);c.lineWidth=width;
            c.strokeStyle=ink;c.fillStyle=ink;
            if(fill)c.fill(line);else c.stroke(line)
          }
          // A hand-drawn pair of feather blades, split mountain and falling stars.
          // Each arm has its own layout. The wrap is quiet at the UV seam.
          function wings(x,y,s){
            c.save();c.translate(x,y);c.scale(s,s);
            for(const side of [-1,1]){
              c.save();c.scale(side,1);
              draw('M 5 43 Q 45 -40 167 -101 Q 129 -44 71 -27 Q 100 -31 137 -41 Q 113 -2 57 9 Q 68 15 102 10 Q 80 41 38 47 L 8 79 Z',8,soot);
              draw('M 31 11 Q 61 -32 128 -69 Q 102 -40 52 -14 Z',1,soot,true);
              draw('M 26 35 L 65 3 M 18 59 L 43 35',6,wash);
              draw('M 48 70 Q 113 47 147 0',4,wash);
              c.restore()
            }
            star(0,-45,51,rust);star(0,104,17,soot);c.restore()
          }
          function summit(x,y,s){
            c.save();c.translate(x,y);c.scale(s,s);
            draw('M -154 68 L -54 -41 L -32 -23 L 18 -100 L 149 72 L 21 -51 L -28 8 L -54 -12 Z',1,soot,true);
            draw('M -92 52 L -46 10 L -24 34 L 16 -19 L 77 54',7,soot);
            draw('M -128 88 Q -47 64 46 84 Q 87 94 113 81 M -62 111 L 55 111',6,wash);
            c.fillStyle=rust;c.beginPath();c.arc(-77,-88,28,0,tau);c.fill();
            star(80,-72,25,soot);star(135,-34,12,wash);c.restore()
          }
          for(let j=0;j<2;j++){
            const x=(j?.75:.25)*w;
            if((k>0)===!!j)wings(x,378,1.14);else summit(x,374,1.13);
            star(x-185,514,22,soot);star(x-150,541,11,rust);star(x+163,252,14,wash)
          }
          star(512,333,39,soot);star(512,408,16,rust);
          draw('M 512 451 L 512 495',5,soot);
        });
        const dermis=new T.MeshStandardMaterial({map:inkMap,roughness:skin.roughness,metalness:skin.metalness});
        const profile=[[.105,.001,.001],[.097,.042,.04],[.073,.078,.077],[.038,.099,.099],
          [0,.108,.107],[-.036,.111,.108],[-.083,.111,.106],[-.127,.108,.102],
          [-.181,.101,.095],[-.23,.094,.088],[-.284,.086,.082],[-.344,.079,.074],
          [-.386,.074,.068],[-.411,.07,.064],[-.433,.057,.05],[-.451,.034,.028],[-.456,.001,.001]];
        const geo=new T.BufferGeometry(),pts=[],uv=[],idx=[],sides=64;
        for(let j=0;j<profile.length;j++){
          const [y,rx,rz]=profile[j];
          for(let n=0;n<=sides;n++){
            const u=n/sides,t=tau*(u-.5)+k*.36;
            pts.push(rx*Math.sin(t),y,rz*Math.cos(t));uv.push(u,(y+.456)/.561);
            if(n&&j){
              const d=j*(sides+1)+n,b=d-sides-1,a=b-1;
              idx.push(a,d-1,b,b,d-1,d)
            }
          }
        }
        geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
        geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
        const normals=geo.attributes.normal,average=new T.Vector3();
        for(let j=0;j<profile.length;j++){
          const a=j*(sides+1),b=a+sides;
          average.fromBufferAttribute(normals,a).add(new T.Vector3().fromBufferAttribute(normals,b)).normalize();
          for(const n of [a,b])normals.setXYZ(n,average.x,average.y,average.z)
        }
        const forearm=add(geo,dermis,0,0,0,lower);
        forearm.name=k<0?'Vocal · tattoo / free arm':'Vocal · tattoo / microphone';
        if(k<0){
          // Brushed steel bracelet with articulated-looking inset links and an
          // enamel dial. The watch sits on the wrist, clear of the finger joints.
          const satinSteel=paint(0xb4aea4,.65),dial=paint(0x242429,.18);
          cyl(.084,.052,satinSteel,0,-.353,0,lower,40);
          for(let j=0;j<14;j++){
            const phi=tau*j/14;
            const clasp=box(.034,.043,.008,j%2?steel:satinSteel,.084*Math.sin(phi),-.353,.084*Math.cos(phi),lower);
            clasp.rotation.y=phi
          }
          const watch=group(-.084,-.353,0,lower);watch.rotation.y=-PI/2;
          for(const [r,z,mat] of [[.053,.004,satinSteel],[.046,.012,brass],[.041,.015,dial]]){
            cyl(r,.008,mat,0,0,z,watch,32).rotation.x=PI/2
          }
          for(let n=0;n<12;n++){
            const phi=n*tau/12;
            box(.003,.007,.002,shirt,.035*Math.sin(phi),.035*Math.cos(phi),.02,watch).rotation.z=-phi
          }
          rod([0,0,.021],[.022,.013,.021],.002,shirt,watch);
          rod([0,0,.022],[-.014,.018,.022],.0025,brass,watch);
          singerHands(hand,k,skin,brass)
        }else{
          singerHands(hand,k,skin,brass);
          const mic=group(0,0,0,hand);
          mic.name='wireless-mic';
          add(shape('radio-mic',()=>new T.CylinderGeometry(.056,.042,.403,24)),tux,0,-.027,0,mic);
          for(const [y,r,h,m] of [[-.218,.047,.033,black],[-.19,.048,.012,brass],[.155,.061,.02,steel],[.18,.062,.026,black],[.199,.072,.014,brass]])
            cyl(r,h,m,0,y,0,mic,32);
          oval(mic,0,.264,0,.098,.11,.098,capsule);
          cyl(.1,.013,inky,0,.268,0,mic,40);
        }
        hands.push(hand);arms.push({upper,lower})
      }
    }else if(!coon)for(const k of [-1,1]){
      const arm=group(.382*k,.379,0,torso);hands.push(arm);
      rod([0,0,0],[.15*k,-.305,.24],.152,jacket,arm);
      rod([.115*k,-.228,.179],[.149*k,-.297,.233],.156,trim,arm);
      oval(arm,.15*k,-.335,.27,.142,.148,.143,panda?inky:skin);
      oval(arm,.064*k,-.313,.347,.071,.081,.061,panda?inky:skin);
      for(let n=-1;n<=1;n++)oval(arm,(.154+.052*n)*k,-.383,.362-.009*n*n,.036,.06,.046,panda?inky:skin);
      cyl(.025,.022,gold,.244*k,-.28,.266,arm).rotation.x=1.57
    }
    if(panda)for(const hand of hands)hand.clear();
    if(cat){
      const bass=group(-.022,.045,.434,torso);bass.rotation.z=.301;
      bass.name='cat-five-string';
      buildStrings(bass,true);
      // The strap wraps over the player's left shoulder to both strap buttons.
      function strap(points,r,m){
        const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
        add(new T.TubeGeometry(curve,20,r,8,false),m,0,0,0,torso)
      }
      strap([[-.756,-.184,.449],[-.547,.04,-.061],[-.322,.403,-.263],[.242,.604,-.14],[.352,.522,.212],[.035,.318,.453]],.043,earBrown);
      strap([[.358,.526,.239],[.203,.429,.364],[.044,.331,.474]],.009,cream);
      // The physical arm rigs are attached after all three sets have their own keys and strings.
      for(const hand of hands)hand.clear()
    }
    if(rabbit)for(let j=0;j<2;j++){hands[j].clear()}
    figures.push({a,torso,head,hands,kind,mouth,eyes,legs,arms,fingers})
  }
  animal('bear',.93,.035,1.52,1.24,tan,yellow,-.065);
  animal('cat',-3.45,.045,.16,1.03,ivory,blue,.235);
  animal('rabbit',-1.97,1.265,-3.91,.92,cream,wine,.075);
  animal('panda',4.40,.05,-.11,1.02,ivory,red,-.32);

  const guestWool=bandCotton.raccoon;
  animal('raccoon',2.12,.05,-2.49,.98,paint(0x71645b),guestWool,-.18);
  const movingKeys=[];
  const piano=group(4.40-.76*Math.sin(.32),.89,-.11+.76*Math.cos(.32),band);
  piano.rotation.y=-.32;
  {
    // The pianist faces +Z. Bass notes are at the player's left, audience right.
    const lacquer=paint(0x822820,.32),walnut=paint(0x80432a,.21);
    const graphite=paint(0x252528,.43),keys=paint(0xf4eee0,.15);
    const rail=paint(0x38383b,.62),brass=paint(0xb19c71,.65);
    const lampGreen=flat(0x9adbd0),lampRed=flat(0xfc4a1b);
    const maker=texture(768,80,(c,w,h)=>{
      c.fillStyle='#211e20';c.fillRect(0,0,w,h);
      c.fillStyle='#d0b796';c.font='italic bold 47px Georgia, serif';
      c.textBaseline='middle';c.fillText('Stage',21,42);
      c.fillStyle='#d6cbb9';c.font='bold 28px Arial';c.fillText('61',155,42);
      for(let k=0;k<39;k++)c.fillRect(246+k*13,21,5,38);
    });
    // Shaped walnut end cheeks with a lowered lip at the playing edge.
    const cheek=new T.Shape();
    cheek.moveTo(-.322,-.07);
    cheek.lineTo(-.322,.046);
    cheek.quadraticCurveTo(-.322,.085,-.287,.085);
    cheek.lineTo(-.026,.085);
    cheek.bezierCurveTo(.037,.085,.024,.146,.084,.146);
    cheek.lineTo(.297,.146);
    cheek.quadraticCurveTo(.33,.146,.33,.111);
    cheek.lineTo(.33,-.074);
    cheek.quadraticCurveTo(.33,-.10,.303,-.10);
    cheek.lineTo(-.295,-.10);
    cheek.quadraticCurveTo(-.322,-.10,-.322,-.07);
    const cheekGeo=new T.ExtrudeGeometry(cheek,{depth:.061,bevelEnabled:true,bevelThickness:.007,bevelSize:.007,bevelSegments:3,curveSegments:5});
    box(2.53,.127,.647,graphite,0,-.041,0,piano);
    box(2.52,.164,.285,lacquer,0,.046,.181,piano);
    box(2.53,.023,.31,graphite,0,.13,.178,piano);
    box(2.54,.016,.012,brass,0,.102,.331,piano);
    box(2.54,.012,.012,rail,0,-.071,.329,piano);
    box(2.50,.019,.021,inky,0,.019,-.311,piano);
    box(2.3,.013,.022,wine,0,.082,.019,piano);
    for(const sign of [-1,1]){
      const side=add(cheekGeo,walnut,sign*1.294+.0305,0,0,piano);
      side.rotation.y=-PI/2;
      for(const z of [-.23,.234])cyl(.010,.009,brass,sign*1.335,-.018,z,piano,10).rotation.z=PI/2;
      box(.115,.073,.343,inky,sign*1.202,.048,-.132,piano);
    }
    const spacing=2.276/36;
    for(let key=0;key<36;key++){
      const x=(17.5-key)*spacing;
      const whiteKey=box(spacing-.0026,.055,.316,keys,x,.0505,-.142,piano);
      movingKeys.push(whiteKey);
      if(key===35||key%7===2||key%7===6)continue;
      const offset=[.004,-.004,0,.005,0,-.005,0][key%7];
      movingKeys.push(box(.036,.037,.191,black,x-spacing/2+offset,.094,-.078,piano));
    }
    // Controls are on the far side of the keys, facing the player.
    for(let j=0;j<8;j++){
      const x=.55+j*.082;
      box(.017,.007,.165,black,x,.144,.184,piano);
      box(.058,.025,.049,j===7?red:steel,x,.161,.14+.027*((j*5)%4),piano);
      box(.046,.004,.006,inky,x,.175,.14+.027*((j*5)%4),piano);
    }
    for(let j=0;j<6;j++){
      const x=-1.13+j*.1;
      cyl(.035,.044,black,x,.164,.192,piano,14);
      cyl(.029,.006,steel,x,.189,.192,piano,14);
      box(.006,.004,.024,inky,x,.194,.182,piano).rotation.y=(j-3)*.38;
    }
    box(.395,.014,.156,black,0,.15,.18,piano);
    box(.304,.005,.095,lampGreen,0,.16,.18,piano);
    for(let j=0;j<8;j++)box(.018,.005,.043,blue,-.11+.031*j,.164,.18,piano);
    for(const side of [-1,1])for(let j=0;j<4;j++)for(let row=0;row<2;row++){
      box(.053,.025,.054,row===1&&j===2?lampRed:graphite,side*(.261+j*.072),.153,.133+row*.091,piano);
    }
    box(.77,.084,.009,new T.MeshStandardMaterial({map:maker,roughness:.43}),.63,.022,.329,piano);
    for(const x of [-1.1,-.92,-.79,-.63]){
      cyl(.032,.023,steel,x,.01,.335,piano,16).rotation.x=PI/2;
      cyl(.016,.026,black,x,.01,.338,piano,16).rotation.x=PI/2;
    }
    // Rubber end caps, two crossing tubes at different depths and a shared pivot.
    const bottom=-.795,top=-.145;
    for(const side of [-1,1]){
      const z=side*.034;
      rod([side*.738,bottom,z],[-side*.738,top,z],.034,rail,piano);
      for(const h of [top,bottom]){
        const x=side*.738, reach=h===top?.277:.365;
        rod([x,h,-reach],[x,h,reach],.031,graphite,piano);
        for(const s of [-1,1])rod([x,h,s*(reach-.088)],[x,h,s*reach],.041,black,piano);
      }
    }
    cyl(.098,.136,black,0,(top+bottom)/2,0,piano,20).rotation.x=PI/2;
    cyl(.059,.152,steel,0,(top+bottom)/2,0,piano,12).rotation.x=PI/2;
    cyl(.022,.163,graphite,0,(top+bottom)/2,0,piano,6).rotation.x=PI/2;
    const power=new T.CatmullRomCurve3([
      [-.84,.01,.402],[-.83,-.006,.478],[-.762,-.277,.488],
      [-.754,-.79,.48],[-.91,-.831,.315],[-.95,-.831,-.064],[-.872,-.831,-.539],
      [-.65,-.831,-.51],[-.48,-.831,-.385]
    ].map(p=>new T.Vector3(...p)));
    rod([-.84,.01,.33],[-.84,.01,.429],.027,black,piano);
    add(new T.TubeGeometry(power,54,.009,6,false),inky,0,0,0,piano);
    box(.148,.045,.284,graphite,-.48,-.823,-.505,piano);
    box(.096,.025,.196,steel,-.48,-.789,-.525,piano).rotation.x=-.07;
    for(const hand of figures[3].hands)hand.rotation.x=-.51;
  }
  // Only batch rigid siblings so every face, hand and instrument can still move independently.
  const rigid=[];
  band.traverse(g=>{if(g.isGroup)rigid.push(g)});
  for(const g of rigid){
    const sets=new Map();
    for(const m of g.children){
      if(!m.isMesh||movingKeys.includes(m))continue;
      const key=m.geometry.uuid+m.material.uuid;
      if(!sets.has(key))sets.set(key,[]);
      sets.get(key).push(m)
    }
    for(const parts of sets.values()){
      if(parts.length<2)continue;
      const batch=new T.InstancedMesh(parts[0].geometry,parts[0].material,parts.length);
      parts.forEach((m,j)=>{m.updateMatrix();batch.setMatrixAt(j,m.matrix);m.removeFromParent()});
      g.add(batch)
    }
  }
  for(const [x,z,w,h] of [[4.40,-.11,1.79,.96],[-1.97,-2.63,6.0,3.7],[-6.66,-3.04,2.8,1.6],[6.66,-3.04,2.8,1.6]]){
    const shade=add(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:glowMap,color:0x080209,transparent:true,opacity:.95,depthWrite:false}),x,.072,z);
    shade.rotation.x=-PI/2;shade.userData.keepScale=true;if(x===-1.97)shade.position.y=.337;
  }
  const portraits=[];
  // The preview and the concert share the same meshes throughout the dolly.

  // Batch stationary meshes sharing geometry and finish into instanced draw calls.
  const retained=new Set([band,drum,rim,fill,carpet,motes,lounge,couch,...fixtures.map(f=>f.g)]);
  const house=group(0,0,0);
  for(const o of [...stage.children]){
    if(o===house||retained.has(o)||o.userData.keepScale)continue;
    house.add(o)
  }
  house.scale.set(1.218,1,1.22);
  const live=new Set([...wingGear,band,kick,couch,lounge,...cymbals,...fixtures.map(f=>f.g)]);
  const batches=new Map();
  world.updateMatrixWorld(true);
  stage.traverse(m=>{
    if(!m.isMesh||m.material.transparent)return;
    for(let n=m;n;n=n.parent)if(live.has(n))return;
    const id=m.geometry.uuid+m.material.uuid;
    if(!batches.has(id))batches.set(id,[]);
    batches.get(id).push(m)
  });
  for(const parts of batches.values()){
    if(parts.length<2)continue;
    const batch=new T.InstancedMesh(parts[0].geometry,parts[0].material,parts.length);
    parts.forEach((m,j)=>{batch.setMatrixAt(j,m.matrixWorld);m.removeFromParent()});stage.add(batch)
  }


  for(const g of wingGear){
    const objects=[];g.traverse(o=>objects.push(o));batchSiblings(objects)
  }
  const all=[];
  stage.traverse(m=>all.push(m));
  const suitBlue=knit(0x92b3ce),suitWine=knit(0x632538),hatBlue=knit(0x181e35),hatTan=knit(0xb28552);
  const copies=[stage,stage.clone(true),stage.clone(true)];
  for(let i=0;i<3;i++){
    const root=copies[i], nodes=[];
    root.traverse(o=>nodes.push(o));
    const map=new Map(all.map((o,j)=>[o,nodes[j]]));
    const frame=group(0,0,0,world);frame.add(root);root.position.set(0,-2.86,1.42);
    map.get(backCabinets).visible=i!==2;
    map.get(backCabinets).scale.y=i===1?.73:1;
    map.get(spareGuitar).visible=i===0;
    map.get(monitors).visible=i!==2;
    map.get(sideRail).visible=i===0;
    const tone=[0xfb6243,0x55bbec,0xff9959][i];
    const clothMat=curtainMat.clone();
    clothMat.map=loader.load(ROOMS[i]);clothMat.map.colorSpace=T.SRGBColorSpace;
    clothMat.map.anisotropy=4;
    const edge=flat(tone);
    for(const obj of nodes){
      if(obj.material===curtainMat)obj.material=clothMat;
      if(obj.material===strip)obj.material=edge
    }
    map.get(rim).color.setHex(tone);
    map.get(lounge).visible=i===2;map.get(couch).visible=i===1;
    const lights=fixtures.map((f,j)=>{
      const beam=map.get(f.beam),shine=map.get(f.shine);
      beam.material=beam.material.clone();shine.material=shine.material.clone();
      beam.material.uniforms.tone.value.setHex(j%3===0?0xffddbb:tone);
      shine.material.color.setHex(j%3===0?0xffeecc:tone);
      return {beam,shine,g:map.get(f.g)}
    });
    const copySet=list=>list.map(nodes=>Object.fromEntries(Object.entries(nodes).map(([key,n])=>[key,map.get(n)])));
    const actors=figures.map(f=>({a:map.get(f.a),legs:copySet(f.legs),arms:copySet(f.arms),fingers:f.fingers.map(n=>map.get(n)),eyes:map.get(f.eyes),head:map.get(f.head),mouth:map.get(f.mouth),torso:map.get(f.torso),hands:f.hands.map(h=>map.get(h))}));
    for(const [n,person] of actors.entries()){
      const kind=figures[n].kind;
      person.shapeMouth=makeVoiceFace(person,kind);
      person.gaze=[-1,1].map(side=>{
        const get=part=>person.head.getObjectByName(kind+'-'+part+'-'+side);
        const root=get('eye'),iris=get('iris'),brow=get('brow');
        return {root,iris,brow,side,lids:makeLids(root,iris,kind,side),browZ:brow.position.z,baseY:root.position.y,browY:brow.position.y,browTilt:brow.rotation.z}
      })
    }
    if(i!==0){
      map.get(figures[0].a).traverse(part=>{
        if(part.material===yellow)part.material=i===1?suitBlue:suitWine;
        if(part.material===red)part.material=i===1?hatBlue:hatTan
      })
    }
    if(i===0)actors[0].stand=makeFloorStand(actors[0]);
    const guest=actors[4];
    guest.sleeveMaterial=guestWool;guest.pawColor=0x423e44;
    guest.a.position.set(...[[2.62,.05,-3.32],[2.64,.05,-2.99],[2.64,.05,-3.82]][i]);
    guest.guitar=setupGuitarLive(guest,i);
    const ensemble=setupStringsKeys(actors,map.get(piano),movingKeys.map(k=>map.get(k)),i);
    root.traverse(o=>{
      if(o.isMesh&&o.material.isMeshStandardMaterial){
        o.castShadow=!o.material.transparent&&o!==map.get(carpet)&&o!==map.get(deckFloor);
        o.receiveShadow=true
      }
    });
    actors[2].playDrums=setupDrumAct(actors[2],map.get(drum),cymbals.map(c=>map.get(c)),map.get(kick),i);
    const shadowRoot=group(guest.a.position.x,.068,guest.a.position.z,root);
    const guestShade=add(new T.PlaneGeometry(2.41,2.22),new T.MeshBasicMaterial({map:glowMap,color:0x06030b,transparent:true,opacity:.82,depthWrite:false}),0,0,.05,shadowRoot);
    guestShade.rotation.x=-PI/2;
    const props=group(0,0,0,root), stools=[];let weather=null;
    {
      // Three rehearsal-room sets, in the same local coordinates as the performance.
      map.get(lounge).visible=map.get(couch).visible=false;
      const set=group(0,0,0,props), loft=i===1, salon=i===2;
      const oak=paint(0x593928,.13), brass=paint(0xb38a51,.58), ink=paint(0x1c1921,.12);
      const upholstery=paint(loft?0x704334:0x784336,.22), welt=paint(0x49241f,.14), moss=paint(0x365343);
      const linen=knit(loft?0x566875:0xb38d70,.006), olive=knit(loft?0x274856:0x74433a,.005);
      const honey=flat(0xffc890), shadeLight=flat(0xffecd1), lampWire=flat(0xeab38d);
      const V=(...p)=>new T.Vector3(...p);
      const tube=(owner,points,radius,mat,closed=false)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p)),closed),Math.max(8,points.length*3),radius,5,closed),mat,0,0,0,owner);
      const round=shape('tufted-seating',()=>{
        const g=new T.BoxGeometry(2,2,2,10,10,10),a=g.attributes.position;
        for(let j=0;j<a.count;j++){
          const p=V().fromBufferAttribute(a,j), b=p.clone().clampScalar(-.67,.67);
          const d=p.clone().sub(b).normalize().multiplyScalar(.33).add(b);
          d.x+=.037*p.x*(1-p.y*p.y)*(1-p.z*p.z);
          d.y+=.064*p.y*(1-p.x*p.x)*(1-p.z*p.z);
          d.z+=.073*p.z*(1-p.x*p.x)*(1-p.y*p.y);
          a.setXYZ(j,d.x,d.y,d.z)
        }
        g.computeVertexNormals();return g
      });
      function pad(owner,x,y,z,w,h,d,m){
        const a=add(round,m,x,y,z,owner);a.scale.set(w/2,h/2,d/2);return a
      }
      function shade(owner,x,z,w,d,a=.85){
        const m=add(shape('contact-spot',()=>new T.PlaneGeometry(1,1)),new T.MeshBasicMaterial({map:glowMap,color:0x150a11,transparent:true,depthWrite:false,opacity:a}),x,.054,z,owner);
        m.scale.set(w,d,1);m.rotation.x=-PI/2
      }
      function practical(owner,x,y,z,r,tall){
        const g=group(x,y,z,owner);
        cyl(r*.67,.047,ink,0,.044,0,g);cyl(r*.56,.034,brass,0,.078,0,g);
        cyl(.019,tall,brass,0,tall/2+.06,0,g);
        oval(g,0,tall-.055,0,.058,.15,.058,brass);
        const top=tall+r*1.33,base=tall-.03;
        const a=new T.CylinderGeometry(r*.69,r,top-base,80,4,true);
        const p=a.attributes.position;
        for(let k=0;k<p.count;k++){
          const f=(k%81)%2?.98:1.025;
          p.setXYZ(k,p.getX(k)*f,p.getY(k),p.getZ(k)*f)
        }
        a.computeVertexNormals();
        const tex=texture(512,128,(c,w,h)=>{
          const soft=c.createLinearGradient(0,0,0,h);
          soft.addColorStop(0,'#e7b196');soft.addColorStop(.5,'#fff8e4');soft.addColorStop(1,'#ffddc4');
          c.fillStyle=soft;c.fillRect(0,0,w,h);
          for(let n=0;n<40;n++){
            let x=n*w/40;const fl=c.createLinearGradient(x,0,x+w/40,0);
            fl.addColorStop(0,'#63302863');fl.addColorStop(.42,'#80473113');fl.addColorStop(.6,'#fff3e11a');fl.addColorStop(1,'#60312650');
            c.fillStyle=fl;c.fillRect(x,0,13,h)
          }
        });
        add(a,new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}),0,(top+base)/2,0,g);
        for(const [v,s] of [[base,r],[top,r*.69]])hoop(s,.011,lampWire,0,v,0,g).rotation.x=PI/2;
        cyl(r*.97,.013,shadeLight,0,base+.018,0,g);
        glow(0,(base+top)/2,r+.02,r*6.1,loft?0xffce9a:0xffb188,.45,g);
        const spill=add(shape('lamp-spill',()=>new T.PlaneGeometry(1,1)),new T.MeshBasicMaterial({map:glowMap,color:0xff994d,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.5}),0,.082,0,g);
        spill.rotation.x=-PI/2;spill.scale.set(r*8,r*7,1)
      }
      // Swept velvet, panelled flanking walls and the darker corners of the studio.
      const surround=group(0,0,0,set);surround.scale.set(1.218,1,1.22);
      if(!loft){
        const curtainGeo=new T.PlaneGeometry(salon?9.7:9.2,7.14,280,28),pos=curtainGeo.attributes.position;
        const vc=[];
        for(let n=0;n<pos.count;n++){
          const x=pos.getX(n), y=pos.getY(n),u=(y+3.57)/7.14;
          const phi=x*9.1+.41*Math.sin(x*2.18)+.14*Math.cos(x*3.75+y*.51)+.29*(1-u)*Math.sin(x*2.45);
          const fold=.144*Math.sin(phi)+.032*Math.sin(phi*2-.52)+.028*Math.sin(x*4.19)+.039*Math.cos(x*1.2+u);
          pos.setZ(n,fold*(1.02-.19*u)+.21*Math.pow(1-u,11));
          const a=(.59+.19*Math.cos(phi-.7)+.09*Math.sin(2*phi))*(.64+.34*Math.sin(u*PI))*(1-.6*Math.pow(Math.abs(x)/4.9,4));
          vc.push(a,a*.92,a*.9)
        }
        curtainGeo.setAttribute('color',new T.Float32BufferAttribute(vc,3));curtainGeo.computeVertexNormals();
        const velour=new T.MeshStandardMaterial({color:salon?0x71192e:0xa7172f,roughness:.98,metalness:0,vertexColors:true,envMapIntensity:.12,emissive:salon?0x160208:0x20010a});
        if(!salon)add(curtainGeo,velour,0,3.56,-5.37,surround);
        const battens=paint(salon?0x4d332e:0x29232d),foam=knit(salon?0x3c2929:0x1d1c25);
        for(const side of [-1,1]){
          const panel=group(5.56*side,3.53,-4.98,surround);panel.rotation.y=-side*.17;
          box(2.57,7.15,.14,battens,0,0,0,panel);
          for(let h=0;h<3;h++)for(let a=-1;a<2;a++){
            const wing=box(.71,2.02,.19+(a+1)*.03,foam,a*.772,(h-1)*2.19,.17,panel);wing.rotation.y=(h%2?-1:1)*.11
          }
          box(.055,6.96,.095,oak,-side*1.234,0,.29,panel);
          if(!salon){
            const bar=group(side*3.98,0,-4.54,surround);
            for(const k of [-1,1])box(.035,2.45,.04,k<0?flat(0xe4393c):flat(0xff8777),k*.038,1.485,0,bar);
            for(let j=0;j<3;j++)glow(0,.77+j*.68,.12,1.5,0xfb2028,.42,bar)
          }else{
            // Timber bookcases with uneven LP spines and an amber reading sconce.
            const shelf=group(0,-.548,.388,panel);
            for(let j=0;j<3;j++){
              const row=group(0,.893*j,0,shelf);
              box(2.34,.078,.311,oak,0,-.407,0,row);
              box(2.32,.019,.017,brass,0,-.375,.159,row);
              for(let n=0;n<26;n++){
                const h=.656+.119*Math.sin(n*.79+j*1.9),x=-1.069+n*.085;
                const col=[0x482028,0x885543,0x553935,0xbb825c,0x575757,0x785447,0x2f282b][(n*3+j*2)%7];
                const spine=box(.077,h,.244,paint(col),x,-.359+h/2,.017,row);
                if(n>22)spine.rotation.z=-.051;
                if(n%3!==0)box(.031,.088,.008,brass,x,-.311,.141,row)
              }
            }
            for(const n of [-1,1])box(.075,2.69,.308,oak,n*1.135,.901,0,shelf);
            box(2.34,.09,.311,oak,0,2.258,0,shelf);
            const sconce=group(-side*.92,.638,.686,panel);
            cyl(.161,.065,brass,0,0,-.149,sconce,24).rotation.x=PI/2;
            rod([0,0,-.127],[0,0,.043],.043,brass,sconce);
            cyl(.096,.733,honey,0,.094,.062,sconce,24);
            for(let s of [-1,1])cyl(.117,.082,brass,0,.094+s*.363,.062,sconce,24);
            glow(0,.094,.166,2.93,0xff9e52,.48,sconce)
          }
        }
        map.get(backdrop).visible=false;
      }else{
        // The lower part of the painted window is framed into real recessed glass bays.
        clothMat.map.repeat.set(.81,.61);clothMat.map.offset.set(.096,.068);clothMat.map.needsUpdate=true;
        for(const x of [-5.87,-3.57,-1.17,1.17,3.57,5.87]){
          box(.148,7.04,.19,ink,x,3.56,-5.58,surround);box(.022,7.04,.026,paint(0x43627a,.38),x-.059,3.56,-5.47,surround)
        }
        for(const y of [2.27,5.51])box(13.36,.097,.21,ink,0,y,-5.56,surround);
        box(13.55,1.44,.33,paint(0x172635),0,.69,-5.53,surround);
        box(13.57,.08,.45,oak,0,1.455,-5.44,surround);
        for(const s of [-1,1])for(let n=0;n<5;n++)box(.046,1.28,.024,ink,s*(4.25+n*.26),.7,-5.35,surround)
      }
      const carpetMat=map.get(carpet).material.clone();
      const wool=texture(1024,768,(c,w,h)=>{
        let seed=951;
        const rand=()=>{seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296};
        c.fillStyle=loft?'#667282':salon?'#86605a':'#846c60';c.fillRect(0,0,w,h);
        if(salon){
          const bloom=(x,y,r,ink)=>{
            c.save();c.translate(x,y);c.fillStyle=ink;
            for(let k=0;k<8;k++){
              c.rotate(PI/4);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(r*.43,r*.47,0,r);c.quadraticCurveTo(-r*.43,r*.47,0,0);c.fill()
            }
            c.restore()
          };
          for(let y=0;y<8;y++)for(let x=0;x<11;x++){
            const u=114+80*x,v=104+80*y;
            bloom(u,v,39,'#57383d7a');bloom(u,v,21,'#d49e76a8');
            if(x<10&&y<7)bloom(u+40,v+40,22,'#e3c19778')
          }
          for(let j=0;j<32;j++)for(let s of [-1,1])bloom(47+j*30,384+s*343,13,'#eacb9ca6');
          for(let j=0;j<22;j++)for(let s of [-1,1])bloom(512+s*471,72+j*30,13,'#eacb9ca6')
        }
        for(let n=0;n<65000;n++){
          const x=rand()*w,y=rand()*h;
          c.fillStyle=n%2?'#281f2736':'#fae6bf35';c.fillRect(x,y,1+rand()*4,1+rand()*2)
        }
        for(const n of [10,16,28,52,63,68]){
          c.lineWidth=n===28?12:3;c.strokeStyle=n===28?'#392c338c':'#30252a77';c.strokeRect(n,n,w-2*n,h-2*n)
        }
        for(let x=0;x<28;x++)for(let y=0;y<20;y++){
          c.save();c.translate(83+x*31+(y%2)*13,86+y*31);c.rotate(PI/4);c.strokeStyle='#41262e30';c.lineWidth=1.6;c.strokeRect(-6,-6,12,12);c.restore()
        }
      });
      carpetMat.map=wool;carpetMat.bumpMap=wool;carpetMat.bumpScale=.009;carpetMat.roughness=1;carpetMat.envMapIntensity=.2;
      const carpetMesh=map.get(carpet);carpetMesh.material=carpetMat;carpetMesh.scale.set(loft?11.61:11.83,.028,loft?7.41:8.09);carpetMesh.position.z=loft?-.47:-.76;
      if(loft||salon){
        // Sofa rail, piped cushions and two loose pillows. Keep the full downstage walkway free.
        const sofa=group(2.80,0,salon?-4.17:-3.33,set);sofa.rotation.y=-.092;
        shade(sofa,0,0,5,2.75);
        for(const x of [-1.54,1.54])for(const z of [-.47,.47])cyl(.078,.246,oak,x,.154,z,sofa,12);
        pad(sofa,0,.381,-.045,3.86,.4,1.41,welt);
        pad(sofa,0,1.067,-.585,3.83,1.45,.346,upholstery).rotation.x=-.11;
        for(const s of [-1,1]){
          pad(sofa,1.791*s,.767,.033,.343,.924,1.472,upholstery);
          pad(sofa,1.789*s,1.176,.035,.396,.191,1.456,upholstery);
          for(let m=0;m<5;m++)oval(sofa,1.79*s,.675+.093*m,.771,.015,.015,.009,brass)
        }
        for(let n=-1;n<=1;n++){
          const cushion=group(n*1.075,.683,.106,sofa);
          pad(cushion,0,0,0,1.079,.347,1.19,upholstery);
          tube(cushion,[[-.49,.11,.49],[0,.108,.589],[.49,.11,.49],[.526,.112,0],[.49,.112,-.495],[0,.105,-.58],[-.49,.11,-.495],[-.526,.111,0]],.011,welt,true);
          const back=group(n*1.073,1.313,-.386,sofa);back.rotation.x=-.184;
          pad(back,0,0,0,1.096,1.05,.393,upholstery);
          tube(back,[[-.456,-.448,.139],[0,-.51,.142],[.456,-.448,.139],[.543,0,.139],[.456,.448,.139],[0,.51,.142],[-.456,.448,.139],[-.543,0,.139]],.011,welt,true);
          for(const x of [-.23,.23])for(const y of [-.22,.22])oval(back,x,y,.197,.024,.024,.016,welt)
        }
        for(const s of [-1,1]){
          if(s<0)continue;
          const g=group(1.233*s,1.151,.074,sofa);g.rotation.set(-.22,-.22*s,.234*s);
          pad(g,0,0,0,.86,.833,.289,s<0?linen:olive);
          tube(g,[[-.39,-.353,.066],[0,-.399,.124],[.388,-.349,.077],[.411,0,.076],[.39,.353,.077],[0,.409,.098],[-.389,.352,.08],[-.411,0,.095]],.009,cream,true)
        }
        if(salon)practical(set,5.65,0,-1.68,.422,2.83);
        const table=group(-6.15,0,-1.28,set);
        cyl(.617,.104,oak,0,.751,0,table,44);cyl(.63,.026,brass,0,.704,0,table,44);
        for(let k=0;k<3;k++){
          const a=k*tau/3;rod([.312*Math.cos(a),.71,.312*Math.sin(a)],[.459*Math.cos(a),.033,.459*Math.sin(a)],.033,brass,table)
        }
        shade(table,0,0,2.09,1.64);
        practical(table,-.176,.798,-.146,.271,.796);
        const vase=group(.307,.819,.036,table);
        const glass=paint(loft?0x364f57:0x588878,.38);
        add(new T.LatheGeometry([[0,.002],[.126,.002],[.152,.05],[.157,.229],[.079,.36],[.079,.452],[.093,.463],[.092,.487],[.067,.487]].map(p=>new T.Vector2(...p)),24),glass,0,0,0,vase);
        const petal=paint(0xffb72e),orange=paint(0xc8740b),seed=paint(0x44221a);
        for(let n=0;n<4;n++){
          const x=[-.143,.066,.226,.031][n],y=[.885,1.151,.933,.731][n],z=[.032,-.041,.062,.127][n];
          rod([.016,.346,.024],[x,y,z],.011,moss,vase);
          oval(vase,x*.54-.077,.609+n*.056,.062,.117,.043,.023,moss).rotation.z=-.42;
          const flower=group(x,y,z,vase);flower.rotation.set(-.265+n*.065,.18*(n-1),n*.82);
          for(let d=0;d<13;d++){
            const a=d*tau/13;
            oval(flower,.093*Math.cos(a),.093*Math.sin(a),0,.063,.024,.016,d%2?petal:orange).rotation.z=a
          }
          oval(flower,0,0,.016,.066,.066,.033,seed)
        }
        const boxset=group(-6.04,.056,.082,set);boxset.rotation.y=.275;
        box(.805,.272,.51,oak,0,.137,0,boxset);
        const covers=[0xa85d36,0x233a49,0x9c7b53,0x485545,0xd29b68,0x45252c,0x80604d];
        for(let n=0;n<7;n++)box(.689,.686,.036,paint(covers[n]),0,.38,-.161+n*.06,boxset).rotation.x=-.19;
        cyl(.278,.028,ink,0,.46,.267,boxset,40).rotation.x=PI/2;
        cyl(.086,.039,cream,0,.46,.269,boxset,32).rotation.x=PI/2;
        cyl(.018,.048,ink,0,.46,.27,boxset,12).rotation.x=PI/2;
      } else {
        for(const s of [-1,1]){
          const foot=group(s*3.596,.052,-3.61,set);
          cyl(.285,.117,black,0,.054,0,foot);
          cyl(.224,.318,ink,0,.252,0,foot).rotation.x=.216;
          cyl(.19,.026,honey,0,.424,.043,foot).rotation.x=.216;
          glow(0,.555,.174,2.1,0xff7758,.6,foot)
        }
      }
      // Keep all scenery out of the players' reach and preserve the clear downstage apron.
      set.name=['01 · 拱灯剧场','02 · 雨夜温室','03 · 黑胶客厅'][i];
      const charcoal=paint(0x211c24,.17),edgeTint=flat([0xffb974,0x91d9e5,0xffbf74][i]);
      const walnut=paint(0x653627,.18),trim=paint(0xc78d54,.61),bronze=paint(0x805134,.48);
      const riser=group(-1.96,0,-3.15,set);
      box(4.86,.248,4.52,loft?paint(0x20343f):salon?walnut:charcoal,0,.165,0,riser);
      box(4.90,.042,4.54,loft?paint(0x314550):knit(salon?0x624536:0x392735),0,.294,0,riser);
      for(const y of [.095,.228])box(4.84,.013,.017,y>.14?edgeTint:brass,0,y,2.26,riser);
      for(const x of [-2.35,2.35])box(.054,.20,.039,bronze,x,.155,2.265,riser);
      const floor=map.get(deckFloor);floor.material=floor.material.clone();
      floor.material.color.setHex(loft?0x889faa:salon?0xffca92:0xd39e89);
      const rib=(owner,x,y,z,w,h,d,mat)=>box(w,h,d,mat,x,y,z,owner);
      function festoon(g,x,y,z,r,material){
        oval(g,x,y,z,r,r,r,material)
      }
      function arcLine(g,x,y,z,w,h,t,mat,start=0,end=PI){
        const pts=[];for(let k=0;k<=44;k++){const a=start+(end-start)*k/44;pts.push([x+w*Math.cos(a),y+h*Math.sin(a),z])}
        tube(g,pts,t,mat)
      }
      function hang(g,x,y,z,r,mat){
        const t=group(x,y,z,g);
        cyl(.016,7-y,ink,0,(7-y)*.5,0,t,10);
        cyl(.092,.24,brass,0,.33,0,t,20);
        const prof=[[.015,.335],[.121,.335],[.126,.29],[.25,.265],[.405,.194],[.528,.088],[.55,.027],[.55,0],[.507,.008],[.383,.12],[0,.18]];
        const hood=add(new T.LatheGeometry(prof.map(([x,y])=>new T.Vector2(x,y)),48),mat,0,0,0,t);hood.scale.setScalar(r);
        cyl(.531*r,.022,shadeLight,0,.006,0,t,48);
        hoop(.55*r,.014,brass,0,0,0,t).rotation.x=PI/2;
        oval(t,0,-.018,0,.153*r,.097*r,.153*r,shadeLight);
        glow(0,-.056,.09,r*1.46,0xffc582,.46,t)
      }
      if(!loft&&!salon){
        // Three nested, shallow elliptical arches. The gilt keys and footlights stay steady.
        const port=group(0,0,-5.86,set), wineDark=paint(0x441521,.18);
        for(const side of [-1,1]){
          const pier=group(side*5.72,0,0,port);
          box(1.55,5.48,.48,wineDark,0,2.76,-.291,pier);
          for(let n=0;n<9;n++){
            const x=side*(n-4)*.167;
            box(.103,5.03,.187,n%2?bronze:oak,x,2.72,-.04,pier)
          }
          for(const y of [.27,.46,3.53,3.68,5.24])box(1.51,.06,.31,trim,0,y,.052,pier);
          for(let j=0;j<3;j++){
            const x=side*(4.77+j*.27);
            box(.083,6.06+j*.29,.21,bronze,x,3.09+j*.145,0,port);
            box(.022,5.85+j*.29,.025,edgeTint,x,3.05+j*.145,.124,port)
          }
          for(let j=0;j<8;j++)festoon(port,side*4.895,.74+j*.48,.131,.049,shadeLight);
        }
        for(let n=0;n<3;n++){
          const w=4.77+n*.27, h=2.40+n*.24;
          arcLine(port,0,3.73,.021,w,h,.082,bronze);
          arcLine(port,0,3.73,.101,w,h,.021,n===1?shadeLight:edgeTint)
        }
        for(let j=0;j<37;j++){
          const a=(j+.5)*PI/37;
          festoon(port,4.907*Math.cos(a),3.73+2.52*Math.sin(a),.118,.048,shadeLight)
        }
        const crest=group(0,5.99,.17,port);
        for(let j=-5;j<=5;j++){
          const x=j*.113,l=.28+.65*(1-Math.abs(j)/6);
          const flute=box(.061,l,.085,j%2?trim:edgeTint,x,.068,0,crest);
          flute.rotation.z=-.057*j
        }
        for(const side of [-1,1]){
          const b=group(side*6.42,0,-5.14,set);b.rotation.y=-side*.31;
          for(let n=0;n<5;n++)box(.082,5.31-.47*n,.097,bronze,n*.198*side,3.73,-.049,b)
        }
      }else if(loft){
        const frameSteel=paint(0x172e37,.36),blueEdge=paint(0x548a95,.56);
        const glassHouse=group(0,0,-6.37,set);
        for(const x of [-7.1,-4.28,-1.43,1.43,4.28,7.1]){
          box(.112,6.58,.176,frameSteel,x,3.4,0,glassHouse);
          box(.018,6.53,.031,blueEdge,x-.044,3.4,.101,glassHouse);
          rod([x,5.8,0],[x,7.14,1.87],.046,frameSteel,glassHouse)
        }
        for(let j=-2;j<=2;j++){
          const x=2.86*j;
          arcLine(glassHouse,x,5.51,.02,1.415,1.33,.044,frameSteel);
          for(let k=1;k<=3;k++){
            const a=PI*k/4;
            rod([x,5.51,.005],[x+1.412*Math.cos(a),5.51+1.33*Math.sin(a),.005],.025,frameSteel,glassHouse)
          }
        }
        box(15.5,.12,.24,frameSteel,0,5.51,0,glassHouse);
        box(15.5,.123,.36,frameSteel,0,1.83,0,glassHouse);
        const enamel=paint(0x286364,.54);
        for(const side of [-1,1]){
          hang(set,side*4.61,4.66,-4.7,1.03,enamel);
          hang(set,side*5.86,5.22,-4.74,.79,enamel);
          const foliage=group(side*6.24,5.92,-5.22,set);
          cyl(.285,.362,paint(0x83543e),0,0,0,foliage);
          for(let j=0;j<6;j++){
            const side=j%2?1:-1,dist=side*(.14+.066*j),h=1.05+.38*Math.sin(j*2.63);
            const path=[[0,.16,0],[dist,.29,.13],[dist*1.37,-.25,.26],[dist*1.69,-h,.28]];
            tube(foliage,path,.013,moss);
            for(let n=0;n<8;n++){
              const dir=n%2?1:-1,p=n/8;
              const leaf=oval(foliage,dist*(1.21+.44*p)+dir*.063,.119-p*h,.27+.02*j,.084,.152,.024,(n+j)%3?moss:paint(0x527966));
              leaf.rotation.set(.21*Math.sin(n*1.8),.19*j,dir*.69)
            }
          }
        }
        // Individual glass trails, lit from outside. Fade to clear at the sill and lintel.
        const drops=new Float32Array(152*6),rain=new T.BufferGeometry();
        rain.setAttribute('position',new T.BufferAttribute(drops,3).setUsage(T.DynamicDrawUsage));
        const drizzle=new T.LineSegments(rain,new T.LineBasicMaterial({color:0xa4d9fb,transparent:true,opacity:.22,depthWrite:false}));
        drizzle.frustumCulled=false;drizzle.position.z=-6.936;props.add(drizzle);
        weather=t=>{
          for(let k=0;k<152;k++){
            const j=k*6,x=14.12*((k*.61803399)%1-.5),v=(k*.4197+t*(.046+.034*Math.sin(k*33)))%1,y=6.78-4.98*v;
            drops[j]=x;drops[j+1]=y;drops[j+3]=x+.005;drops[j+4]=y+(.027+.096*(k%9)/8)*Math.sin(PI*v)
          }
          rain.attributes.position.needsUpdate=true
        }
      }else{
        const mural=group(0,0,-6.34,set),wall=paint(0x492d23,.13),reed=paint(0x815137,.13);
        box(11.47,7.13,.24,wall,0,3.52,0,mural);
        for(let j=-37;j<=37;j++){
          const x=j*.148;
          box(.098,6.97,.16,j%3===0?oak:reed,x,3.51,.144,mural)
        }
        // A screen-printed sound-room wall, faced with a real grooved record and brass spindle.
        const print=texture(1536,864,(c,w,h)=>{
          c.fillStyle='#cab184';c.fillRect(0,0,w,h);
          const band=['#8b3927','#db7140','#e49b44','#e8c287','#48635a','#203b3d'];
          for(let k=0;k<6;k++){
            const R=546-k*65;
            c.beginPath();c.arc(w*.5,712,R,PI,2*PI);
            c.lineWidth=66;c.strokeStyle=band[k];c.stroke();
            for(const d of [-1,1])c.fillRect(w*.5+d*R-33,711,66,175)
          }
          for(const d of [-1,1]){
            const x=w*.5+d*656;
            c.fillStyle='#7e3627';c.beginPath();c.arc(x,154,61,0,tau);c.fill();
            for(let j=0;j<9;j++){c.fillStyle='#3e5347';c.fillRect(x-47,285+j*39,94,6)}
          }
          let seed=74;for(let n=0;n<41000;n++){
            seed=(Math.imul(1664525,seed)+1013904223)>>>0;const x=seed%w;
            seed=(Math.imul(1664525,seed)+1013904223)>>>0;
            c.fillStyle=n%2?'#55241120':'#ffe0bb20';c.fillRect(x,seed%h,2,2)
          }
        });
        box(8.42,4.796,.12,bronze,0,4.045,.29,mural);
        const paper=new T.MeshStandardMaterial({map:print,roughness:.78,emissiveMap:print,emissive:0xffe9bc,emissiveIntensity:.25});
        add(new T.PlaneGeometry(8.23,4.63),paper,0,4.05,.357,mural);
        const disc=group(0,4.16,.465,mural);
        for(const [r,z,m] of [[1.466,0,trim],[1.418,.047,ink],[.489,.098,paint(0xb85426)],[.38,.11,paint(0xe3b865)],[.085,.128,brass]]){
          cyl(r,.046,m,0,0,z,disc,96).rotation.x=PI/2
        }
        const groove=paint(0x393139,.48);
        for(let n=0;n<11;n++)hoop(.571+.074*n,.008,groove,0,0,.08,disc);
        hoop(.461,.012,honey,0,0,.124,disc);
        const vermilion=paint(0xbd4b24,.34);
        for(const side of [-1,1]){
          hang(set,side*3.49,4.69,-4.65,1.21,vermilion);
          hang(set,side*4.81,5.12,-4.69,.89,brass);
          const rack=group(side*4.88,0,-5.43,set);
          for(let h=0;h<4;h++){
            const y=1.53+1.112*h;
            box(1.21,.07,.52,walnut,0,y,0,rack);
            box(1.2,.027,.023,trim,0,y+.033,.256,rack);
            const lp=group(0,y+.52,.002,rack);lp.rotation.x=-.085;
            box(.936,.94,.043,paint([0x395858,0xd2b476,0x723b33,0xb46b3b][(h+(side===1?1:0))%4]),0,0,0,lp);
            cyl(.329,.02,h%2?ink:cream,0,0,.03,lp,44).rotation.x=PI/2;
            cyl(.113,.027,h%2?trim:vermilion,0,0,.044,lp,24).rotation.x=PI/2
          }
        }
      }


      // A different silhouette for each miniature, built at full scale so it holds up on the dolly.
      // The scenic side walls carry the lighting rail. No fixtures are parented to performers.
      const shell=group(0,0,0,set);
      shell.name=['Marquee • scalloped portal','Conservatory • glazed ridge','Hi-Fi • curved fascia'][i];
      const lampGlass=flat(loft?0xffd5a4:0xffdfa4),hotBrass=flat(0xffbb6f);
      const warmWood=paint(0x773e29,.18), blackOak=paint(0x31201c,.12),sea=paint(0x274653,.36);

      if(!loft&&!salon){
        // Warm brass crown above the velvet valance. One restrained diamond, echoed on the centre key.
        for(const side of [-1,1]){
          for(let k=0;k<4;k++){
            const wing=group(side*(7.76-k*.161),0,-2.27-.11*k,shell);
            const h=7.38-k*.224;
            box(.175,h,.43,k%2?bronze:walnut,0,h/2,-.08,wing);
            box(.026,h-.22,.024,trim,0,h/2,.158,wing);
            box(.21,.089,.47,brass,0,h-.046,-.08,wing)
          }
          const lamp=group(side*6.92,0,-4.87,shell);
          for(const dx of [-.12,0,.12]){
            const h=dx?1.04:1.46;
            cyl(.046,h,lampGlass,dx,4.09,0,lamp,12);
            for(const d of [-1,1])cyl(.059,.073,brass,dx,4.09+d*h*.5,0,lamp,12)
          }
          glow(0,4.08,.11,2.46,0xff9047,.48,lamp)
        }
        const crest=group(0,7.055,-3.27,shell);
        for(let n=0;n<4;n++){
          const w=16.29-3.18*n;
          box(w,.208,.39,n%2?paint(0x502333,.21):blackOak,0,.192*n,-.058,crest);
          box(w,.025,.026,brass,0,.192*n+.098,.16,crest)
        }
        for(let k=-4;k<=4;k++){
          const h=.604-.073*Math.abs(k);
          box(.113,h,.083,k%2?trim:hotBrass,k*.167,.684,.198,crest)
        }
        box(.31,.31,.09,brass,0,.68,.254,crest).rotation.z=PI/4;
        box(.169,.169,.044,lampGlass,0,.68,.326,crest).rotation.z=PI/4;
        const lip=group(0,0,4.14,shell);
        box(10.8,.38,.18,blackOak,0,-.42,0,lip);
        for(const sign of [-1,1])box(10.78,.018,.034,trim,0,-.42+.17*sign,.094,lip);
      }else if(loft){
        // Open trusses and laminated roof glazing, with an unobstructed line to the players.
        const roof=group(0,0,-4.535,shell),glass=new T.MeshPhysicalMaterial({color:0x387184,metalness:.3,roughness:.37,transparent:true,opacity:.34,side:T.DoubleSide,depthWrite:false});
        const silver=paint(0x749aa3,.5),steelBlue=paint(0x152731,.38);
        for(const side of [-1,1]){
          const a=group(4.136*side,7.77,0,roof);a.rotation.z=-side*.171;
          box(8.37,.047,4.86,glass,0,0,0,a);
          for(let k=0;k<=6;k++){
            const x=(k/6-.5)*8.358;
            box(.067,.117,4.99,steelBlue,x,0,0,a);
            box(.025,.026,5.02,silver,x,.063,0,a)
          }
          for(const z of [-2.44,.07,2.437]){
            box(8.44,.137,.121,steelBlue,0,.04,z,a);
            box(8.42,.018,.029,silver,0,.068,z+.071,a)
          }
          for(let m=0;m<4;m++){
            const x=(.56+m)*1.57*side;
            rod([x,7.05,2.407],[x,8.49-.173*Math.abs(x),2.407],.036,steelBlue,roof)
          }
          // Dark teal millwork, old brass corner plates and a wall-mounted bell light.
          const pillar=group(7.87*side,0,-3.97,shell);
          box(.34,7.17,.33,sea,0,3.51,0,pillar);
          for(let y of [.26,2.83,6.91])box(.41,.093,.415,silver,0,y,0,pillar);
          for(const d of [-1,1])box(.089,7.16,.11,steelBlue,d*.186,3.5,.168,pillar);
          const sconce=group(6.97*side,3.98,-4.56,shell);
          box(.188,.156,.74,steelBlue,0,.146,-.182,sconce);
          cyl(.116,.461,lampGlass,0,-.234,.12,sconce,24);
          for(const v of [-.466,.003])cyl(.147,.057,brass,0,v,.12,sconce,20);
          glow(0,-.21,.23,1.48,0xffbd7a,.46,sconce)
        }
        box(16.73,.156,.183,steelBlue,0,7.02,2.423,roof);
        box(.213,.173,5.04,sea,0,8.55,0,roof);
        for(let side of [-1,1]){
          const edge=group(5.109*side,-.364,4.19,shell);
          box(6.705,.454,.077,steelBlue,0,0,0,edge);
          box(6.652,.035,.061,silver,0,.14,.044,edge);
          for(let k=0;k<24;k++)box(.074,.229,.042,sea,(k-11.5)*.272,-.031,.055,edge)
        }

      }else{
        // Curved slatted speaker wings with a spun copper rim and heavy record-store counter.
        const shadePanel=paint(0x372526,.08),ceiling=group(0,0,-3.42,shell);
        const bevel=group(0,7.003,-.05,ceiling);
        pad(bevel,0,.18,0,16.74,.492,1.105,walnut);
        box(15.96,.04,.078,honey,0,.021,.506,bevel);
        for(let k=-40;k<=40;k++)box(.095,.254,.101,k%2?bronze:trim,k*.193,.186,.486,bevel);
        for(const side of [-1,1]){
          const curved=group(5.85*side,0,-4.39,shell);
          for(let j=0;j<=22;j++){
            const a=j/22*1.21+.02;
            const strip=group(side*(.76+1.179*Math.sin(a)),3.44,1.684*(1-Math.cos(a))+.18,curved);
            strip.rotation.y=-a*side;
            box(.098,6.93,.228,shadePanel,0,0,0,strip);
            box(.043,6.81,.114,j%3?warmWood:paint(0xa46a42,.2),-.019,0,.126,strip)
          }
          for(const y of [.17,3.19,6.83]){
            const points=[];for(let j=0;j<22;j++){const a=j/21*1.21+.02;points.push([side*(.76+1.197*Math.sin(a)),y,1.684*(1-Math.cos(a))+.378])}
            tube(curved,points,.045,trim)
          }
          const hifi=group(side*6.724,0,-2.85,shell);hifi.rotation.y=-side*.379;
          shade(hifi,0,0,2.94,2.06,.88);
          for(const n of [-1,1])for(const h of [-1,1])cyl(.052,.252,brass,.529*n,.134,.346*h,hifi,16);
          pad(hifi,0,1.346,0,1.416,2.39,.921,warmWood);
          box(1.264,2.196,.076,blackOak,0,1.346,.452,hifi);
          for(const [y,r] of [[.859,.471],[1.73,.221],[2.129,.092]]){
            const lens=group(0,y,.498,hifi);
            for(const [v,z,mat] of [[1.02,0,brass],[.954,.017,ink],[.78,.031,paint(0x352a28,.25)],[.365,.054,ink]]){
              cyl(r*v,.039,mat,0,0,z,lens,42).rotation.x=PI/2
            }
            hoop(r*.812,.019,bronze,0,0,.064,lens)
          }
          for(let j=0;j<4;j++)box(.068,.055,.024,trim,(j-1.5)*.077,2.329,.495,hifi);
        }

        for(const side of [-1,1]){
          const edge=group(side*5.12,-.37,4.181,shell);
          box(6.61,.462,.14,blackOak,0,0,0,edge);
          for(let j=0;j<36;j++)box(.097,.436,.058,j%3?walnut:bronze,(j-17.5)*.181,0,.079,edge);
          for(const up of [-1,1])box(6.71,.026,.079,trim,0,.224*up,.108,edge)
        }
      }


      set.updateWorldMatrix(true,true);
      const inv=set.matrixWorld.clone().invert(),byType=new Map();
      set.traverse(m=>{
        if(!m.isMesh||m.material.transparent)return;
        const id=m.geometry.uuid+m.material.uuid;
        if(!byType.has(id))byType.set(id,[]);
        byType.get(id).push(m)
      });
      for(const parts of byType.values()){
        let m=parts[0];
        if(parts.length>1){
          m=new T.InstancedMesh(m.geometry,m.material,parts.length);
          parts.forEach((o,k)=>{m.setMatrixAt(k,new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));o.removeFromParent()});
          set.add(m)
        }
        m.receiveShadow=m.material.isMeshStandardMaterial===true;
        m.castShadow=m.receiveShadow&&m.geometry===round
      }
    }
    for(const [x,z,from,until,rise,fall,height] of [[],[[.17,1.03,30.92,109.27,.95,.49,.897]],[[.11,1.045,-10,23.31,1,.54,.897],[1.49,.615,143.60,1e6,.49,1,.910]]][i]){
      const seat=group(x,.048,z,props),cover=paint(i===1?0x704431:0x8c4530,.21);
      seat.name='singer-stool';seat.rotation.y=-.075;
      stools.push({seat,from,until,rise,fall,height});seat.scale.y=height;
      for(const d of [-1,1])for(const k of [-1,1]){
        rod([d*.373,0,k*.294],[d*.312,.343,k*.268],.041,wood,seat);
        cyl(.049,.052,gold,d*.372,.028,k*.292,seat,14)
      }
      for(const [y,s,m] of [[.281,.128,wood],[.393,.218,cover],[.478,.032,gold],[.497,.046,cover]]){
        const cushion=add(shape('tufted-seating',()=>new T.BoxGeometry(2,2,2)),m,0,y,0,seat);
        cushion.scale.set(.494,s*.5,.391)
      }
      for(let k=-3;k<=3;k++)oval(seat,k*.128,.393,.413,.016,.016,.008,gold);
      const footshade=add(new T.PlaneGeometry(2.65,1.83),new T.MeshBasicMaterial({map:glowMap,color:0x130a11,transparent:true,opacity:.95,depthWrite:false}),0,.012,0,seat);
      footshade.rotation.x=-PI/2
    }
    const spill=add(shape('artistPool',()=>new T.PlaneGeometry(4.48,3.38)),new T.MeshBasicMaterial({map:glowMap,color:[0xffc390,0x87b6ff,0xffca82][i],transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.33}),.93,.052,1.52,props);
    spill.rotation.x=-PI/2;
    const halos=[];
    for(const k of [-1,1]){
      const x=k*(i===1?5.91:i===2?5.67:4.90);
      const lamp=group(x,4.53,-5.5,props);lamp.visible=i===0;
      const tint=i===1?0x86d4ff:i===2?0xffc586:k<0?0xf3d9ff:0xc492ff;
      cyl(.234,.36,black,0,0,0,lamp).rotation.x=Math.PI/2;
      cyl(.199,.04,steel,0,0,.191,lamp).rotation.x=Math.PI/2;
      cyl(.178,.042,flat(0xffefd8),0,0,.211,lamp).rotation.x=Math.PI/2;
      glow(0,0,.245,1.64,0xfff2db,.9,lamp);
      halos.push(glow(0,0,.28,5.2,tint,.74,lamp))
    }
    const color=[0xff8b38,0x8feaff,0xffc05d][i];
    const pool=new T.MeshBasicMaterial({map:glowMap,color:[0xffd69f,0x91ccff,0xffc57e][i],transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.26});
    for(const [x,z] of [[-4.26,.41],[4.4,-.11],[-1.97,-2.46]]){
      const light=add(shape('spotPool',()=>new T.PlaneGeometry(4.95,3.55)),pool,x,.056,z,props);light.rotation.x=-PI/2
    }
    if(i===1){
      for(const side of [-1,1]){
        const led=flat(0x86dcff);
        box(.054,4.35,.042,led,side*7.21,3.65,-4.76,props);
        glow(side*7.21,4.31,-4.54,3.45,0x419aff,.84,props)
      }
    }
    // Hand-set bulbs on the front rail and along the timber proscenium.
    for(let k of [-1,1]){
      box(.078,7.29,.095,gold,k*8.104,3.45,-1.701,props);
      if(i===0)for(let b=0;b<9;b++){
        const by=.4+b*.76;
        oval(props,k*8.25,by,-1.418,.056,.056,.042,white);
        if(b%2===0)glow(k*8.25,by,-1.35,.64,color,.60,props)
      }
      const lamp=group(7.35*k,0,1.56,props);lamp.rotation.y=-k*.43;lamp.visible=i!==2;
      cyl(.36,.22,inky,0,.18,0,lamp);
      const lens=group(0,.55,0,lamp);lens.rotation.x=.74;
      cyl(.31,.46,inky,0,0,0,lens);cyl(.28,.055,gold,0,.214,0,lens);
      cyl(.249,.018,white,0,.254,0,lens);glow(0,.30,0,1.28,color,.75,lens);
    }
    for(let k=-5;k<=5;k++){
      if(k!==0)glow(k*1.31,-.15,4.22,.58,color,.42,props);
    }
    const badge=texture(840,102,(c,w,h)=>{
      c.fillStyle='#241b1d';c.fillRect(0,0,w,h);c.strokeStyle='#d2a270';c.lineWidth=4;c.strokeRect(4,4,w-8,h-8);
      c.fillStyle='#ffe2ae';c.font='bold 55px Georgia';c.textAlign='center';c.textBaseline='middle';
      c.fillText(['01   /   VELVET  CLUB','02   /   RAINY  LOFT','03   /   VINYL  LOUNGE'][i],420,53);
    });
    add(new T.PlaneGeometry(3.51,.426),new T.MeshBasicMaterial({map:badge}),0,-.39,4.19,props);
    batchSiblings(props.children);
    portraits.push({stools,weather,ensemble,frame,lights,actors,spill,halos,keys:movingKeys.map(k=>map.get(k)),backdrop:clothMat,drums:cymbals.map(c=>map.get(c)),bass:map.get(kick),rim:map.get(rim),fill:map.get(fill),dust:map.get(motes)})
  }
  // Draw opaque foreground surfaces before the scenery. Keep translucent ordering unchanged.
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
  const lerp=(a,b,u)=>a+(b-a)*u;
  const acting=makeActing();
  const blocking=makeBlocking(), downAxis=new T.Vector3(0,-1,0),upAxis=new T.Vector3(0,1,0);
  const vec=(...p)=>new T.Vector3(...p);
  const neutral=[[.93,1.52,-.065],[-3.45,.16,.235]];
  function homePose(song,j,weight){
    const s=j?1.03:1.24,p=blocking(song,0,j,s),[x,z,r]=neutral[j];
    p.x=lerp(x,p.x,weight);p.z=lerp(z,p.z,weight);p.yaw=lerp(r,p.yaw,weight);
    p.sit*=weight;p.handCues=[];
    for(const [i,f] of p.feet.entries()){
      f.x=lerp((i?1:-1)*.222,f.x,weight);f.z=lerp((i?1:-1)*.038,f.z,weight)
    }
    return p
  }
  function link(g,a,b,axisLength){
    const axis=b.clone().sub(a);g.position.copy(a);
    g.scale.y=axis.length()/axisLength;g.quaternion.setFromUnitVectors(downAxis,axis.normalize())
  }
  // Intersect the two segment spheres in the plane of the requested knee or elbow.
  function bend(parts,base,end,pole,radius,isArm=false){
    const line=end.clone().sub(base),d=line.length();line.normalize();
    pole.addScaledVector(line,-pole.dot(line)).normalize();
    const mid=base.clone().lerp(end,.5).addScaledVector(pole,Math.sqrt(Math.max(.0005,radius*radius-d*d*.25)));
    link(parts.upper,base,mid,isArm?.414:.39);link(parts.lower,mid,end,isArm?.415:.39)
  }
  // Low frequency performance envelope, independent of game frame rate.
  const touchEnergy=(()=>{
    const count=PHONES.length/12,curve=new Float32Array(count*3);
    for(let i=0;i<count;i++){
      let sum=0,a=0,b=0,c=0;
      for(let j=-18;j<=18;j+=2){
        const k=Math.min(count-1,Math.max(0,i+j))*12;
        const w=Math.exp(-j*j/132);
        sum+=w;a+=w*PHONES[k+7];b+=w*PHONES[k+6];c+=w*PHONES[k+9]
      }
      curve[i*3]=a/sum/255;curve[i*3+1]=b/sum/255;curve[i*3+2]=c/sum/255
    }
    return (t,k)=>{
      if(t==null||t<0)return 0;
      const x=Math.min(count-1.001,t*100),i=Math.floor(x);
      return lerp(curve[i*3+k],curve[i*3+3+k],x-i)
    }
  })();
  // Relative optical measurements, always evaluated at concert time including after a seek.
  function opticalPose(t){
    if(t<0)return null;
    const {n,fields,data,fps}=LIVE_POSE,L=fields.length,f=Math.min(n-1.001,Math.max(0,t*fps)),i=Math.floor(f),u=f-i;
    const frame={sec:t};
    // Zero-phase smoothing is limited to the monocular free arm. A seek reads
    // the same neighbours as continuous play and the vocal clock never moves.
    for(let j=0;j<L;j++){
      const name=fields[j];
      if(/^(wrist|depth|elbow)/.test(name)){
        const sample=k=>data[Math.min(n-1,Math.max(0,k))*L+j];
        const avg=k=>(sample(k-2)+4*sample(k-1)+6*sample(k)+4*sample(k+1)+sample(k+2))/16;
        frame[name]=lerp(avg(i),avg(i+1),u)/12000
      }else frame[name]=lerp(data[i*L+j],data[(i+1)*L+j],u)/12000
    }
    return frame
  }
  function mappedBandHead(actor,j,q){
    if(!q||!j)return;
    const name=['','bass','drums','keys','guitar'][j],r=actor.head.rotation;
    r.x=lerp(r.x,.032+q[name+'Pitch']*.76,.66*q[name+'PitchWeight']);
    r.y=lerp(r.y,q[name+'Turn']*.77,.62*q[name+'TurnWeight']);
    r.z=lerp(r.z,q[name+'Tilt']*.65,.61*q[name+'TiltWeight'])
  }
  function trackedSinger(actor,p,q){
    if(!q)return;
    const r=actor.head.rotation,h=actor.torso.rotation;
    const bow=p.gesture==='bow'?p.strength:0;
    const bend=Math.max(0,q.pitch)*q.pitchWeight;
    const lean=lerp(q.shoulder*.65,q.spine,.68*q.spineWeight);
    h.z=lerp(h.z,lean,.78*q.shoulderWeight);
    h.x=lerp(h.x,.016+.60*bend+.109*bow+.08*p.sit+.04*p.walk,.81*q.pitchWeight);
    actor.torso.position.y-=.038*q.knee*q.kneeWeight;
    // A seated bow compresses the cushion. It cannot drop the pelvis below the stool.
    const sy=actor.torso.position.y;
    actor.torso.position.y+=.5*(.609-sy+Math.hypot(.609-sy,.015))*p.sit;
    r.z=lerp(r.z,q.roll*.84,.86*q.rollWeight);
    r.y=lerp(r.y,q.yaw*.83-.13*p.yaw,.76*q.yawWeight);
    r.x=lerp(r.x,q.pitch*.65-.099*h.x,.83*q.pitchWeight);
    // Shoulder-arm contact stays in local coordinates. Damp depth ambiguity whenever the
    // camera sees the arm end-on, while retaining the measured vertical accent.
    const lift=q.lift*q.liftWeight;
    for(let k=0;k<2;k++){
      const foot=p.feet[k],observed=Math.max(0,lift*(k?1:-1));
      // Blend the last footprint into the chair stance during the step itself.
      // Static footprints already contain this offset.
      const dir=k?1:-1,stand=1-p.sit;
      if(p.walk>0&&p.sit>0){
        foot.x=lerp(foot.x,dir*.287,p.sit);
        foot.z=lerp(foot.z,(k?.39:.55)+dir*.038,p.sit);
        foot.yaw=lerp(foot.yaw,dir*.126,p.sit);
        foot.y=lerp(foot.y,.122,p.sit);foot.pitch*=stand
      }
      foot.y+=Math.max(0,.23*observed-(foot.y-.122))*.68*stand;
      foot.pitch+=.39*observed*stand;
      foot.x+=dir*.10*(q.stride-.62)*q.strideWeight*(1-p.walk)*stand
    }
    // Allow a pivot on the planted sole, but protect the toe box on tight turns.
    const [l,rFoot]=p.feet;
    const margin=.386+.116*(1-Math.cos(.5*(rFoot.yaw-l.yaw)));
    const overlap=margin-(rFoot.x-l.x);
    const shift=.25*(overlap+Math.hypot(overlap,.009));
    l.x-=shift;rFoot.x+=shift
  }
  function singerMicDock(){return vec(-.89,1.85,2.73)}
  function singerMicTilt(){return new T.Vector3(.23,.91,-.33).normalize()}
  function makeFloorStand(actor){
    const vec=(...a)=>new T.Vector3(...a);
    const base=group(-.39,.038,2.76,actor.a.parent);base.name='Vocal · weighted microphone stand';
    const black=paint(0x15151b,.42),chrome=paint(0x827a72,.71),rubber=paint(0x15151b,.1);
    cyl(.257,.043,rubber,0,.024,0,base,48);
    cyl(.236,.036,black,0,.058,0,base,48);
    cyl(.068,.112,black,0,.108,0,base,28);
    const pole=group(0,.11,0,base);pole.name='Vocal · boom';
    cyl(.021,1.1,black,0,.55,0,pole,16);
    cyl(.016,.91,chrome,0,1.553,0,pole,16);
    cyl(.039,.116,black,0,1.096,0,pole,24);
    for(let k=0;k<5;k++)cyl(.041,.004,chrome,0,1.058+.018*k,0,pole,20);
    cyl(.052,.071,black,0,2.018,0,pole,24);
    for(const side of [-1,1])box(.019,.084,.073,rubber,.049*side,2.072,0,pole).rotation.z=side*.19;
    const mic=actor.hands[1].getObjectByName('wireless-mic');
    const root=actor.a.parent,up=vec(0,1,0),q0=new T.Quaternion().setFromUnitVectors(up,singerMicTilt());
    const inv=new T.Matrix4();
    return t=>{
      const ease=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
      const take=t>=12.47;
      mic.position.set(0,0,0);mic.quaternion.identity();
      if(t<0){base.visible=false;return}
      base.visible=true;
      const slide=ease((t-76)/2.7)-ease((t-104.7)/2.44);
      const cradle=singerMicDock();
      if(!take){
        mic.parent.updateWorldMatrix(true,false);
        const local=inv.copy(root.matrixWorld).invert().multiply(mic.parent.matrixWorld);
        const dest=new T.Matrix4().compose(cradle,q0,vec(-1.24,1.24,1.24));
        const p=vec(0,0,0),rot=new T.Quaternion(),size=vec(1,1,1);
        local.invert().multiply(dest).decompose(p,rot,size);
        mic.position.copy(p);mic.quaternion.copy(rot)
      }
      const top=cradle.lerp(vec(-.88+1.71*slide,1.49+.22*slide,2.5),ease((t-12.96)/.91));
      const grasp=(ease((t-77.36)/.61)-ease((t-78.85)/.64))+(ease((t-89.97)/.79)-ease((t-92.16)/.63))+(ease((t-97.23)/.51)-ease((t-104.34)/.68));
      if(grasp>0){
        actor.hands[0].updateWorldMatrix(true,false);
        const palm=vec(0,.065,.025).applyMatrix4(actor.hands[0].matrixWorld).applyMatrix4(inv.copy(root.matrixWorld).invert());
        const target=palm.sub(base.position).sub(pole.position);
        target.setLength(Math.max(1.49,Math.min(2.24,target.length()+.067)));
        top.lerp(target.add(base.position).add(pole.position),grasp)
      }
      const direction=top.sub(base.position).sub(pole.position);
      pole.scale.y=direction.length()/2.11;
      pole.quaternion.setFromUnitVectors(up,direction.normalize())
    }
  }


  function performRig(actor,j,p,moment,beat,voice,accent,rhythm,phrasing,speech,absolute){
    const {a,torso,head,legs,arms,hands}=actor;
    const {x,z,yaw,sit,walk,bob,step,gesture,strength}=p;
    const g=j?0:strength, emphasis=name=>gesture===name?g:0;
    const fold=emphasis('bow'),scoop=emphasis('reach'),cue=emphasis('cue'),pose=j?0:Math.sin(PI*sit);
    a.position.x=x;a.position.z=z;a.rotation.y=yaw;
    const lean=fold*.375+.083*scoop+.105*walk+.115*sit+.32*pose;
    const hip=(j?.892:.951)-.019*beat+.046*bob-.33*sit-.107*fold-.047*pose+.013*accent+(j?0:.017*speech.breath-.011*speech.drive);
    torso.position.set(.048*step+.016*phrasing,hip,-.102*sit+.017*rhythm);
    torso.rotation.set(lean+.013*rhythm,.085*step+.056*phrasing-.127*cue,-.049*step-.049*rhythm-.09*cue+.059*accent);
    head.rotation.y+=-.155*yaw*Math.min(1,Math.max(0,(1.95-Math.abs(yaw))/.53))-.22*cue+.078*step;
    head.rotation.x+=.126*fold-.116*scoop-.185*emphasis('up')-.064*walk-.06*sit;
    head.rotation.z+=.04*step-.072*cue;
    if(j===0)trackedSinger(actor,p,p.observed);
    for(let side=0;side<2;side++){
      const k=side?1:-1,F=p.feet[side],L=legs[side];
      L.shoe.position.set(F.x,F.y,F.z);L.shoe.rotation.set(F.pitch,F.yaw,0,'YXZ');
      L.shade.position.set(F.x,.026,F.z);L.shade.rotation.y=F.yaw;
      L.shade.scale.setScalar(1+1.3*(F.y-.122));
      const ball=vec(k*.193,-.052,0).applyQuaternion(torso.quaternion).add(torso.position);
      const ankle=vec(0,.047,-.02).applyQuaternion(L.shoe.quaternion).add(L.shoe.position);
      bend(L,ball,ankle,vec(k*(.118+.44*sit),.07,1),j?.355:.383)
    }
    if(j!==0)return;
    const stress=touchEnergy(absolute,0),soft=touchEnergy(absolute,1),breath=touchEnergy(absolute,2);
    head.rotation.x+=.058*breath-.038*soft+.013*stress;
    head.rotation.z+=.017*breath-.022*soft;
    torso.rotation.x+=.034*soft-.028*breath;
    torso.rotation.z-=.027*soft*phrasing;
    poseLeadHands(actor,p,beat,rhythm,phrasing,stress,soft,breath,{mic:micLift(absolute)},accent,moment);
  }

  let width,height,faces=[],look=[0,0,0,0,0],shotTime=0;
  const shotGain=new Float64Array(12),shotTravel=new Float64Array(12),fadeColor=new T.Color();
  const pin=new T.PointLight(0xffe1ad,0,5,2);world.add(pin);
  const backlight=new T.PointLight(0xff9c55,0,5,2);world.add(backlight);
  const v=new T.Vector3();
  const colored=new T.DirectionalLight(0xffb980,1.15);
  colored.position.set(2,5,-4);world.add(colored);
  const sparks=new Float32Array(136*3);
  const stream=new T.BufferGeometry();
  stream.setAttribute('position',new T.BufferAttribute(sparks,3));
  const confetti=new T.Points(stream,new T.PointsMaterial({size:.068,color:0xffe2ac,transparent:true,depthWrite:false}));
  confetti.frustumCulled=false;world.add(confetti);

  return {
    resize(w,h){
      width=w;height=h;camera.aspect=w/h;camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(1.55,devicePixelRatio,Math.sqrt(2100000/(w*h))));
      renderer.setSize(w,h,false)
    },
    performerAt(x,y){
      let pick=-1,best=1.1;
      faces.forEach(([cx,cy,r],i)=>{
        const dist=Math.hypot((x-cx)/r,(y-cy-r*.39)/(r*1.49));
        if(dist<best){pick=i;best=dist}
      });
      return pick
    },
    draw(t,index,scroll,zoom,pulse,hit,relay=false,energy=0,shot=null,musicTime=null,showing=false,watching=false,entering=false){
      // Read from the same transport as the audible recording. Interpolate at display rate.
      const playhead=musicTime==null?-1:musicTime;
      const frameAt=Math.max(0,Math.min(MOTION.length/9-2,playhead*50));
      const sample=(channel,offset=0)=>{
        const f=Math.min(MOTION.length/9-2,Math.max(0,frameAt+offset*50)),n=Math.floor(f);
        return playhead<0?0:lerp(MOTION[n*9+channel],MOTION[n*9+channel+9],f-n)/255
      };
      const beatPos=playhead<0?t*2.2:(playhead-TRACKS[index].start-TRACKS[index].phase)*TRACKS[index].bpm/60;
      const phrasing=Math.sin(beatPos*PI*.5),rhythm=Math.sin(beatPos*PI);
      const singerTrack=readVocal(playhead),voice=singerTrack.drive,low=sample(0),chord=sample(4),kickHit=sample(5),hatHit=sample(6),pitch=sample(8);
      const strikeL=sample(1),strikeR=sample(2);
      const local=showing?Math.max(0,playhead-TRACKS[index].start):0;
      const moment=showing?local:t;
      const poses=[0,1].map(j=>showing?blocking(index,local,j,j?1.03:1.24):homePose(index,j,entering?zoom:0));
      poses[1].x-=.81;poses[1].z+=.20;
      poses[0].observed=showing?opticalPose(playhead):null;
      const tilt=relay?.177:.144,level=relay?1.02:2.16;
      const anchor=(x,y,z)=>[x,level+(y-2.86)*Math.cos(tilt)-(z+1.42)*Math.sin(tilt),(z+1.42)*Math.cos(tilt)+(y-2.86)*Math.sin(tilt)];
      const onWalk=poses[0],catMark=poses[1],elapsed=Math.min(.14,Math.max(0,t-shotTime));shotTime=t;
      const aspect=camera.aspect;
      const roomWidth=Math.min(.803,aspect*(aspect<.86?.84:.62));
      const depth=17.74/roomWidth/(2*Math.tan(43*PI/360));
      const target=relay?Math.max(12.17,2.32+14.82/aspect):Math.max(12.63,2.14+14.46/aspect);
      const dolly=1/lerp(1/depth,1/target,zoom);
      // Resolve the room palette on the actual carousel, including around the 3 -> 1 seam.
      const roomA=((Math.floor(scroll)%3)+3)%3,roomB=(roomA+1)%3;
      const mixRoom=scroll-Math.floor(scroll),palette=(destination,swatches)=>{
        destination.setHex(swatches[roomA]).lerp(fadeColor.setHex(swatches[roomB]),mixRoom)
      };
      palette(colored.color,[0xc4adff,0x76caff,0xffc787]);
      colored.intensity=1.18+zoom*lerp([1.03,.94,.67][roomA],[1.03,.94,.67][roomB],mixRoom);
      overhead.intensity=.97-.23*zoom;
      key.intensity=2.03-.31*zoom;
      palette(key.color,[0xffeadd,0xe7eeff,0xffebcf]);
      palette(overhead.color,[0xffe1de,0xc1dbff,0xfce0cf]);
      confetti.visible=energy>0 && zoom>.95;
      if(confetti.visible){
        confetti.material.opacity=Math.min(.76,energy);confetti.material.color.copy(colored.color).lerp(fadeColor.setHex(0xffefa3),.53);
        for(let i=0;i<sparks.length/3;i++){
          sparks[3*i]=Math.sin(i*16.982)*6.8+.35*Math.cos(i+moment*2);
          sparks[3*i+1]=4-((moment*(1.4+i%7*.16)+i*3.978)%8);
          sparks[3*i+2]=(i%9)*.43-.4;
        }
        stream.attributes.position.needsUpdate=true;
      }
      // All camera marks are fixed to the same tilted floor as the performers.
      // A critically damped blend of the positions AND the sightlines allows a
      // drummer to stay visible without ever disabling the downstage singer.
      const wrap=x=>Math.max(0,Math.min(1,x)),curve=x=>{x=wrap(x);return x*x*(3-2*x)};
      const bow=onWalk.gesture==='bow'?onWalk.strength:0;
      const sx=onWalk.x,sz=onWalk.z,sy=.394*onWalk.sit+.303*bow;
      const bx=catMark.x,bz=catMark.z;
      const orbit=.135*Math.sin(moment*.55)+.07*Math.sin(moment*.29);
      const yFacing=Math.sin(onWalk.yaw),headX=sx+.144*yFacing,headZ=sz+.11+.31*bow+.14*onWalk.sit;
      const drift=Math.sin(moment*.43)*.09;
      const bisect=.5*(sx+bx),bisectZ=.5*(sz+bz);
      const stroll=onWalk.walk;
      const ax=bx+.16,bassAim=bx+.30;
      const bassTurn=curve((catMark.yaw-.28)/.62);
      const keyboardAvoid=curve((sx-.97)/.8);
      const bassAvoid=curve((-sx-1.15)/.76);
      const guestOrigin=portraits[index].actors[4]?.a.position;
      const gx=guestOrigin?.x??[2.12,2.27,2.27][index],gy=index?1.045:.978,gz=guestOrigin?.z??[-2.49,-2.06,-3.19][index];
      const guitarPoint=(x,y,z)=>[gx+.98*(.98384*x-.17903*z),gy+.98*y,gz+.98*(.17903*x+.98384*z)];
      const guitarShade=curve((sx-.38)/.91)*curve((1.97-sz)/.71);
      const views=[
        [0,'portrait',[bx+.64-.92*bassAvoid+.34*bassTurn+orbit,1.95+drift,bz+4.21],[ax,1.47,bz+.32],2.78],
        [0,'detail',[bx+.66-.34*bassAvoid+orbit*.46,1.41+drift*.56,bz+2.54],[bassAim,1.12,bz+.536],2.42],
        [1,'portrait',[-2.09+.45*orbit,3.52+drift,1.24],[-1.15,2.64,-2.12],2.92],
        [1,'detail',[-1.92+.18*orbit,4.57+.25*drift,-1.25],[-1.21,2.06,-2.00],3.16],
        [2,'portrait',[headX+1.14*yFacing+orbit,2.42-sy+drift,headZ+4.43+.14*stroll],[headX,1.94-sy,headZ+.19],2.43],
        [2,'close',[headX+1.45*yFacing+orbit,2.52-sy+drift,headZ+3.45-.18*yFacing*yFacing],[headX,2.37-sy,headZ+.27],2.22],
        [2,'travel',[sx-1.08+.71*yFacing+orbit,1.74-.60*sy+drift,sz+5.57],[headX+.16,1.59-.65*sy,headZ+.07],3.09],
        [2,'duet',[bisect-.74+orbit,2.12+drift,bisectZ+5.11],[bisect-.04,1.93-.60*sy,bisectZ+.19],Math.max(3.89,Math.abs(sx-bx)+2.16)],
        [3,'portrait',[3.09+1.04*keyboardAvoid+orbit,2.01+drift,3.59],[3.33,1.49,.05],2.75],
        [3,'detail',[3.43+.36*orbit,1.93+.30*drift,1.46],[3.555,1.06,.285],2.12],
        [4,'portrait',guitarPoint(.23+.14*guitarShade+orbit,1.17+.31*guitarShade+drift,3.58-.08*guitarShade),guitarPoint(.126,.707,.34),2.52],
        [4,'detail',guitarPoint((index===2?.49:.21)+.32*orbit,(index?.78:.55)+.12*guitarShade,2.38),guitarPoint(.145,.135,.485),2.25]
      ];
      const frameRate=shot?.speed??(watching?3.12:6.1);
      const k=1-Math.exp(-elapsed*frameRate),goalMode=shot?.mode||'portrait';
      look.fill(0);
      let px=0,py=0,pz=0,cx=0,cy=0,cz=0,near=0;
      for(let j=0;j<views.length;j++){
        const [lane,kind,from,to,minWidth]=views[j];
        if(lane===1||lane===3)for(const v of [from,to]){
          v[0]+=lane===1?-.81:.97;v[1]+=lane===1?.29:0;v[2]+=lane===1?-1.26:.21
        }
        const desired=shot?.lane===lane&&goalMode===kind?shot.strength:0;
        // Each shot owns its weight until the lens has finished leaving that shot.
        // This also preserves continuous velocity if the viewer taps another musician midway.
        const a=shotGain[j],b=shotTravel[j];
        shotGain[j]=lerp(a,desired,k);
        shotTravel[j]=lerp(b,desired,k)+(a-desired)*frameRate*elapsed*(1-k);
        const raw=Math.max(0,shotTravel[j]);
        look[lane]+=raw;
        const w=raw*zoom;
        if(w<=1e-6)continue;
        const d=Math.hypot(from[0]-to[0],from[1]-to[1],from[2]-to[2]);
        // Tall screens keep the whole instrument and both hands.
        const portraitPull=Math.max(1,minWidth/(Math.max(.26,aspect)*.784*d));
        const pull=portraitPull*(shot?.menu&&lane===2?1.03:1);
        const at=anchor(...to),lens=anchor(...from.map((v,i)=>lerp(to[i],v,pull)));
        px+=at[0]*w;py+=at[1]*w;pz+=at[2]*w;
        cx+=lens[0]*w;cy+=lens[1]*w;cz+=lens[2]*w;near+=w
      }
      // Rise and pull out while crossing a foreground silhouette. The dolly
      // stays outside the players even on an abrupt manual left-to-right change.
      const arc=2*Math.max(0,near*near-zoom*zoom*look.reduce((sum,w)=>sum+w*w,0));
      const occupied=wrap(near);
      const wide=1-occupied;
      const tracking=watching&&showing?wide*zoom:0;
      const wideSweep=tracking*(.21*Math.sin(moment*.27)+.10*Math.sin(moment*.13));
      camera.position.set(cx+wideSweep,cy+.58*arc+.17*tracking,cz+wide*dolly+arc*1.05);
      // The guitar sits upstage of a seated vocalist. Boom the camera over
      // the near shoulder during the travel, then settle in front of the strings.
      // Distances are measured in the horizontal sightline, in the tilted world frame.
      const aimX=px+.19*wideSweep,aimY=py+.02*tracking;
      const gWeight=look[4]*zoom;
      if(gWeight>.001){
        const face=anchor(sx+.075*yFacing,2.575-.414*onWalk.sit-.223*bow,headZ+.18+.17*bow);
        const C=camera.position,dx=C.x-aimX,dz=C.z-pz;
        const along=wrap(((face[0]-aimX)*dx+(face[2]-pz)*dz)/Math.max(.01,dx*dx+dz*dz));
        const sideDist=Math.hypot(aimX+along*dx-face[0],pz+along*dz-face[2]);
        const guard=curve((2.28-sideDist)/1.27)*curve((gWeight-.58)/.35);
        const arch=6.75*gWeight*gWeight*(1-gWeight)*curve((4.33-Math.abs(sx-gx))/2.62);
        const deficit=face[1]+1.41-(aimY+along*(C.y-aimY));
        const clearance=.5*(deficit+Math.sqrt(deficit*deficit+.04));
        const rise=guard*Math.min(3.35,clearance/Math.max(.46,along));
        const sweep=2.38*arch;
        C.y+=.5*(sweep+rise+Math.hypot(sweep-rise,.02))-.01
      }
      camera.lookAt(aimX,aimY,pz);
      // Reserve a steady portion of the lower frame for the live staff.
      // Offset in projection space so the hands never slide under the chart.
      const oldPanel=camera.userData.staff||0;
      const next=lerp(oldPanel,shot?.score?1:0,1-Math.exp(-elapsed*6.8));
      const panel=next<.0008?0:next>.9992?1:next;
      if(panel||oldPanel){
        const y=(aspect<1?.34:.275)*panel;
        const scale=lerp(1,aspect<1?.79:.756,panel);
        camera.updateProjectionMatrix();
        camera.projectionMatrix.elements[0]*=scale;
        camera.projectionMatrix.elements[5]*=scale;
        camera.projectionMatrix.elements[9]-=y;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        camera.userData.staff=panel
      }
      // The soft key follows the singer; the band is lit by a continuous side wash.
      // Camera changes, key presses, hi-hats and kick transients never reset exposure.
      const followKey=anchor(sx,2.04-.37*onWalk.sit,sz);
      pin.position.set(followKey[0]-.83,followKey[1]+1.47,followKey[2]+1.65);
      pin.intensity=2.04*zoom;
      const edgeKey=anchor(sx,2.31-.24*onWalk.sit,sz);
      backlight.position.set(edgeKey[0]+.78,edgeKey[1]+1.36,edgeKey[2]-1.64);
      palette(backlight.color,[0xbac3ff,0x78caff,0xffc691]);
      backlight.intensity=(9.78+.51*Math.sin(moment*.58))*zoom;
      const vertical=2*depth*Math.tan(43*PI/360);
      for(let i=0;i<3;i++){
        const a=portraits[i];
        let diff=i-scroll;
        diff-=Math.round(diff/3)*3;
        const far=Math.min(1,Math.abs(diff)),center=1-far;
        a.frame.visible=(far<.999||zoom<.65)&&Math.abs(diff)<1.48;
        if(!a.frame.visible)continue;
        const scale=1-.31*far;
        a.frame.scale.setScalar(scale);
        a.frame.position.set(diff*vertical*aspect*(aspect<1?.633:.449)*(1+zoom),lerp(vertical*((aspect<.92?.125:.092)-.044*far),relay?1.02:2.16,zoom)+.063*Math.sin(t*1.25+i)*(1-zoom),-far*.65);
        a.frame.rotation.set(lerp(.209,tilt,zoom),lerp(-.113+.052*Math.sin(t*.37)-diff*.255,0,zoom),0);
        // Secondary movement follows a gentle two-beat cycle. Lighting is deliberately much slower.
        const beat=i===index?.46+.39*Math.cos(beatPos*PI-.23):.18;
        const marks=i===index?poses:[homePose(i,0,0),homePose(i,1,0)];
        if(i!==index){marks[1].x-=.81;marks[1].z+=.20}
        const wash=.50+.32*Math.sin(moment*.418+i*.6)+.16*Math.sin(moment*.19+.4);
        a.spill.position.set(marks[0].x,.054,marks[0].z);
        a.spill.material.opacity=.32+.047*wash;
        a.halos.forEach((n,k)=>n.material.opacity=.54+.050*wash+.037*Math.sin(moment*.61+k));
        const live=i===index&&playhead>=0;
        // A recessed lift clears the walking path. Match the second and third song's actual seated poses.
        for(const {seat,from,until,rise,fall,height} of a.stools){
          const f=live?curve((local-from)/rise)*curve((until-local)/fall):0;
          seat.visible=f>.002;seat.scale.y=height*f;seat.position.y=.043
        }
        if(a.weather)a.weather(moment);
        a.backdrop.color.setScalar(.65+.22*center-.19*zoom+.022*wash);
        a.fill.color.setHex([0xffdfc9,0xbfdfff,0xffcf9f][i]);
        a.rim.intensity=[11,10,9][i]+center*[15,14,12][i]+wash*2.2;
        a.fill.intensity=4.6+center*7.1+wash*.84;
        a.dust.rotation.y=.04*Math.sin(moment*.4);
        a.lights.forEach((f,j)=>{
          f.g.rotation.z=-.13*(j-3)+Math.sin(moment*.32+j*1.9)*.153;
          f.g.rotation.x=-.34+.094*Math.sin(moment*.3+j);
          f.beam.material.uniforms.strength.value=[.109,.035,.047][i]+.009*wash;
          f.shine.material.opacity=[.68,.33,.41][i]+.042*wash
        });
        const speech=live?singerTrack:readVocal(-1);
        a.actors.forEach((actor,j)=>{
          if(j===4){
            const pulse=live?actor.instrumentLook(playhead):null,active=pulse?.weight||0;
            const settle=.013*Math.sin(moment*2.3+.52),seated=i!==0;
            actor.torso.position.set(.018*phrasing,(seated?1.012:.947)+settle-.011*active,.024);
            actor.torso.rotation.set(.049+.079*active+.014*phrasing,.048*phrasing,-.029*rhythm-.024*active);
            actor.head.rotation.set(.05+.06*active,.018*rhythm,.033*phrasing);
            acting(actor,4,marks,moment,beatPos,.46*active,0,(look[4]||0)*zoom,showing,camera,i,.42,speech,live?playhead:-1);
            for(let side=0;side<2;side++){
              const k=side?1:-1,L=actor.legs[side],px=k*(seated?.32:.251),pz=seated?(side?.46:.56):k*.048;
              const y=seated?.165:.122;
              L.shoe.position.set(px,y,pz);L.shoe.rotation.set(seated?-.073:0,k*.161,0);
              L.shade.position.set(px,.019,pz);
              const hip=vec(k*.188,-.055,-.046).applyQuaternion(actor.torso.quaternion).add(actor.torso.position);
              const ankle=vec(px,y+.045,pz-.037);
              if(seated){
                const knee=vec(k*.284,.725,.425+.021*k);
                link(L.upper,hip,knee,.39);link(L.lower,knee,ankle,.39)
              }else bend(L,hip,ankle,vec(k*.16,.02,1),.393)
            }
            actor.guitar(live?playhead:null);return
          }
          const sway=Math.sin(beatPos*PI*.5+j*.45),accent=hit[[2,0,1,3][j]];
          const expression=live?[voice,low,Math.max(strikeL,strikeR),chord][j]:beat*.36;
          actor.head.rotation.x=-accent*.09+.029*sway+(j===3?.04:0)+.059*expression;
          actor.head.rotation.z=.045*sway;
          actor.head.rotation.y=.047*Math.sin(beatPos*PI*.24+j)+.027*expression;
          acting(actor,j,marks,moment,beatPos,expression,accent,look[[2,0,1,3][j]]*zoom,showing,camera,i,live?pitch:.44,speech,live?playhead:-1);
          actor.torso.position.y=.82-.049*beat+.027*Math.sin(moment*3+j)+accent*(j===2?-.028:.092);
          actor.torso.rotation.z=.042*sway+accent*(j%2===1?.085:-.085);
          actor.hands[0].rotation.x=-.32-.23*sway-.73*accent;

          if(j===3){
            actor.torso.position.y=.82+.012*Math.sin(moment*3);actor.torso.rotation.z=.015*sway
          }
          if(j<2)performRig(actor,j,marks[j],moment,beat,voice,accent,rhythm,phrasing,speech,live?playhead:-1);
        });
        a.ensemble(live?playhead:null);
        a.actors[2].playDrums(live?playhead:-1,moment,hit[1]);
        if(live)for(let role=1;role<5;role++)mappedBandHead(a.actors[role],role,poses[0].observed);
        a.actors[0].stand?.(live?playhead:-1);
      }
      renderer.render(world,camera);
      const order=[1,2,0,3,4];
      faces=order.map(j=>{
        const actor=portraits[index].actors[j];
        const a=v.set(0,.02,0).applyMatrix4(actor.head.matrixWorld).project(camera);
        const x=(1+a.x)*width*.5,y=(1-a.y)*height*.5;
        v.set(.76,.02,0).applyMatrix4(actor.head.matrixWorld).project(camera);
        return [x,y,Math.max(13,Math.abs((1+v.x)*width*.5-x))]
      });
      if(relay&&zoom>.97){
        return [1,2,0,3].map(j=>{
          const actor=portraits[index].actors[j];
          v.set(0,j===2?-.16:-.10,.28).applyMatrix4(actor.torso.matrixWorld).project(camera);
          return [(1+v.x)*width*.5,(1-v.y)*height*.5]
        })
      }
    }
  }
}

