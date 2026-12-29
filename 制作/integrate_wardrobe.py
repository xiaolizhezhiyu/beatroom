"""Plain cotton streetwear and a tattooed forearm, bound to the concert IK rig."""

def apply(stage):
    def rep(old,new):
        nonlocal stage
        if old not in stage:
            raise RuntimeError('wardrobe: missing anchor '+old[:80])
        stage=stage.replace(old,new)
    def span(start,end,s):
        nonlocal stage
        a=stage.index(start); b=stage.index(end,a)
        stage=stage[:a]+s+stage[b:]
    rep("  function animal(kind,x,y,z,size,skin,jacket,rot){",r"""  const bandCotton={
    bear:knit(0xfffdf8,.003),cat:knit(0xf6f5ef,.003),rabbit:knit(0xfaf6ef,.003),
    panda:knit(0xf5f6f5,.003),raccoon:knit(0xf7f5ed,.003)
  };
  function animal(kind,x,y,z,size,skin,jacket,rot){
    jacket=bandCotton[kind];
    if(kind==='bear')skin=paint(0xd99a70,.015);""")
    rep("const trim=bear?red:cat?silk:rabbit?pink:blue;", "const trim=paint(0x35343a,.07);")
    rep("bear?0x22222d:0x2b3543","bear?0x1a1920:0x1f2026")
    rep("bear?0x34323c:0x3a4757","bear?0x2b2a30:0x303239")
    rep("bear?0x231e26:0x9c452d","bear?0x231e26:0x33313c")
    rep("for(const side of [-1,1])rod([side*.167,.088,-.085],[side*.176,.032,.096],.014,sole,shoe);", """
        for(const side of [-1,1]){
          rod([side*.167,.088,-.085],[side*.176,.032,.096],.013,sole,shoe);
          rod([side*.171,.086,-.024],[side*.178,.039,.129],.008,sole,shoe)
        }
        box(.06,.074,.018,leather,0,.051,-.215,shoe);
        box(.054,.017,.02,sole,0,.058,-.219,shoe);""")
    span("      const satin=paint(bear?", "      function radii(y)", """      const rib=knit(0xecebe6,.002),thread=paint(0xcac8c1),shade=paint(0x302f34,.04);
""")
    span("      const bodyMat=rabbit?", "      const spow=", """      const bodyMat=jacket;
""")
    span("      // Turned hem and the stitched", "      // Fuse the rigid panels",r"""      // A close ribbed crew neck, drop shoulder and double-needle hem.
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
""")
    rep("const jacket=isCat?blue:red,hem=isCat?paint(0x9c522e,.26):paint(0x252e42,.18);","const jacket=isCat?bandCotton.cat:bandCotton.panda,hem=paint(0xd5d3cc,.03);")
    rep("const guestWool=knit(0x3c5758,.005);","const guestWool=bandCotton.raccoon;")
    rep("hem=paint(0x233237,.22)","hem=paint(0xd8d5ce,.02)")
    rep("const silky=knit(0x6f262b),thread=paint(0xba7861,.17),ribbon=knit(0x302431);","const silky=bandCotton.rabbit,thread=paint(0xc0bbb1,.02),ribbon=knit(0xe2e0db);")
    rep("isCat?paint(0xd5a774):paint(0x677089)","paint(0xbcbab5,.02)")
    rep("isCat?cream:INK,0,.001,0,cuff","paint(0xe8e6df),0,.001,0,cuff")
    rep("const honey=paint(0xd89a66,.02);","const honey=paint(0xeca982,.02);")
    span("        addSculpt('bear.Upper'+k,upper,jacket);","          singerHands(hand,k,skin,brass)",r"""        // The original Blender shoulder keeps its cloth folds. The turned sleeve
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
""")
    return stage

