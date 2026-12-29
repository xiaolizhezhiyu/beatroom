"""The guitarist is a fifth concert view. The four playable parts retain their bindings."""
from pathlib import Path
src=Path(__file__).resolve().parent
def integrate(s,m):
    def change(a,b):
        nonlocal s
        if s.count(a)!=1: raise ValueError(('guest',a,s.count(a)))
        s=s.replace(a,b,1)
    def main(a,b):
        nonlocal m
        if m.count(a)!=1:raise ValueError(('guest main',a,m.count(a)))
        m=m.replace(a,b,1)
    part=(src/'guitarLive.part').read_text('utf-8-sig')
    change('  function animal(kind,',part+'\n  function animal(kind,')
    change("panda=kind==='panda';\n    const trim=bear?", "panda=kind==='panda',coon=kind==='raccoon';\n    const trim=bear?")
    change('    if(bear||cat){\n      const trousers=', '    if(bear||cat||coon){\n      const trousers=')
    change('const faceTone=bear?0xb87448', 'const faceTone=coon?0x938271:bear?0xb87448')
    change('const hues=cat?', "const hues=coon?['#152729','#396450','#a7b864','#ffe6af']:cat?")
    change('      const ear=group(0,0,0,head);ear.scale.x=k;\n      if(cat){',"""      const ear=group(0,0,0,head);ear.scale.x=k;
      if(coon){
        const pad=group(.432,.461,-.071,ear);pad.rotation.z=-.38;pad.rotation.y=.34;
        const rim=paint(0xe4d8bf),darkFur=paint(0x3a3335);
        oval(pad,0,0,0,.166,.207,.116,darkFur);
        oval(pad,0,.005,.04,.15,.185,.09,rim);
        oval(pad,0,.006,.081,.109,.144,.067,paint(0x64484a));
        stroke(pad,[[-.086,-.046,.118],[-.107,.072,.108],[-.024,.153,.092]],.018,cream);
        const fold=group(.429,-.028,.08,ear);
        for(let q=0;q<3;q++)stroke(fold,[[.011,.077-q*.061,.137],[.122,.034-q*.053,.157],[.253-q*.015,.042-q*.081,.098]],.069-q*.006,q<2?darkFur:earMat,.56);
        if(k<0){hoop(.048,.009,gold,.547,.233,.126,ear);hoop(.038,.008,gold,.56,.29,.114,ear)}
      }else if(cat){""")
    change('      const beret=group(0,.499,-.035,head);beret.rotation.z=-.153;',"""      if(coon){
        const beanie=group(0,.441,-.05,head);beanie.rotation.z=.084;
        const knitHat=knit(0xc27843,.007),rib=knit(0x9f5538,.006),stitch=paint(0xd89966);
        oval(beanie,0,.035,-.034,.545,.257,.477,knitHat);
        const ring=hoop(.501,.055,rib,0,0,0,beanie);ring.rotation.x=PI/2;ring.scale.y=.90;
        for(let q=-4;q<=4;q++){
          const a=q*.289;
          line3(beanie,[[.531*Math.sin(a),.024,.474*Math.cos(a)],[.453*Math.sin(a),.15,.376*Math.cos(a)],[.278*Math.sin(a),.245,.215*Math.cos(a)],[0,.294,-.041]],.0057,stitch,12)
        }
        box(.135,.094,.017,cream,.169,.022,.471,beanie).rotation.y=.29;
        for(let q=0;q<3;q++)box(.012,.028+.012*q,.013,rib,.141+q*.024,.022,.487-q*.007,beanie);
      }else{
      const beret=group(0,.499,-.035,head);beret.rotation.z=-.153;""")
    change('star(beret,.246,.037,.444,.058,bronze)','star(beret,.246,.037,.444,.058,bronze)\n      }')
    change('    }else for(const k of [-1,1]){\n      const arm=group(', '    }else if(!coon)for(const k of [-1,1]){\n      const arm=group(')
    change('  const movingKeys=[];',"""  const guestWool=knit(0x3c5758,.005);
  animal('raccoon',2.12,.05,-2.49,.98,paint(0x71645b),guestWool,-.18);
  const movingKeys=[];""")
    change('    const ensemble=setupStringsKeys(', """    const guest=actors[4];
    guest.sleeveMaterial=guestWool;guest.pawColor=0x423e44;
    guest.a.position.set(...[[2.12,.05,-2.49],[2.27,.05,-2.06],[2.27,.05,-3.19]][i]);
    guest.guitar=setupGuitarLive(guest,i);
    const ensemble=setupStringsKeys(""")
    change('    const props=group(0,0,0,root);',"""    const shadowRoot=group(guest.a.position.x,.068,guest.a.position.z,root);
    const guestShade=add(new T.PlaneGeometry(2.41,2.22),new T.MeshBasicMaterial({map:glowMap,color:0x06030b,transparent:true,opacity:.82,depthWrite:false}),0,0,.05,shadowRoot);
    guestShade.rotation.x=-PI/2;
    const props=group(0,0,0,root);""")
    change('          const g=group(1.233*s,1.151,.074,sofa);', '          if(s<0)continue;\n          const g=group(1.233*s,1.151,.074,sofa);')
    change('        a.actors.forEach((actor,j)=>{',"""        a.actors.forEach((actor,j)=>{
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
          }""")
    change('      const order=[1,2,0,3];','      const order=[1,2,0,3,4];')
    main("const colors=['#6FE1FF','#FFBA58','#FF7966','#AFA2FF'];","const colors=['#6FE1FF','#FFBA58','#FF7966','#AFA2FF','#A6E4B7'];")
    main("'主唱','键盘手'];","'主唱','键盘手','吉他手'];")
    main("'VOCALS','KEYS'];","'VOCALS','KEYS','GUITAR'];")
    main('()=>focusOn(k===4?-1:k)', '()=>focusOn(k===5?-1:k)')
    main('if(lane>=0){hits[lane]=1;if(!preview)audition()}', 'if(lane>=0){if(lane<4)hits[lane]=1;if(!preview)audition()}')
    main('focusOn((focusLane+step+4)%4)', 'focusOn((focusLane+step+5)%5)')
    main("(code==='ArrowLeft'?3:1))%4","(code==='ArrowLeft'?4:1))%5")
    main('(dx<0?1:3))%4','(dx<0?1:4))%5')
    main("if(mode!=='play'||lane<0||inputSources.has(source))", "if(mode!=='play'||lane<0||lane>3||inputSources.has(source))")
    main('if(lane>=0)focusOn(focusLane===lane?-1:lane);',"""if(lane>=0)focusOn(focusLane===lane?-1:lane);
    if(code==='KeyG')focusOn(focusLane===4?-1:4);""")
    main('if(lane>=0)selectView(lane);',"""if(lane>=0)selectView(lane);
      if(code==='KeyG')selectView(4);""")
    return s,m
