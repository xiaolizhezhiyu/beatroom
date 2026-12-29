"""Place the five performers and their instruments in the same floor coordinates."""
from pathlib import Path
def apply(s,acting):
    def sub(a,b):
        nonlocal s
        if s.count(a)!=1:raise ValueError((a,s.count(a)))
        s=s.replace(a,b)
    # Widen the architecture only. Contacts, fingers, key travel and cymbal arcs remain 1:1.
    sub('  const backline=[];', '''  const backline=[];
  const backCabinets=group(0,0,0),spareGuitar=group(0,0,0),sideRail=group(0,0,0),monitors=group(0,0,0);
  const wingGear=[backCabinets,spareGuitar,sideRail,monitors];''')
    sub('const g=group(x,0,z);g.rotation.y=-side*.29;', 'const g=group(x,0,z,backCabinets);g.rotation.y=-side*.29;')
    sub('const root=group(x,.052,z);root.rotation.y=-side*.38;', 'const root=group(x,.052,z,spareGuitar);root.rotation.y=-side*.38;')
    sub('  mic(-5.36,.87);','  // Keep the aisle clear for the front row.')
    sub('const live=new Set([band,kick', '''const retained=new Set([band,drum,rim,fill,carpet,motes,lounge,couch,...fixtures.map(f=>f.g)]);
  const house=group(0,0,0);
  for(const o of [...stage.children]){
    if(o===house||retained.has(o)||o.userData.keepScale)continue;
    house.add(o)
  }
  house.scale.set(1.218,1,1.22);
  const live=new Set([...wingGear,band,kick''')
    sub('    const tone=[0xff4625,0x52cbff,0xffad46][i];','''    map.get(backCabinets).visible=i!==2;
    map.get(backCabinets).scale.y=i===1?.73:1;
    map.get(spareGuitar).visible=i===0;
    map.get(monitors).visible=i!==2;
    map.get(sideRail).visible=i===0;
    const tone=[0xff4625,0x52cbff,0xffad46][i];''')
    for a in ('side*(6.15+k*.17),3.55,-4.45','side*(6.15+.16*k),3.42,-4.32','side*6.55,.4+j*.48,-3.1'):
        sub(a+');',a+',sideRail);')
    sub('side*6.49,(k+1)*.56,-4.44],.026);','side*6.49,(k+1)*.56,-4.44],.026,steel,sideRail);')
    sub('  const all=[];', '''  for(const g of wingGear){
    const objects=[];g.traverse(o=>objects.push(o));batchSiblings(objects)
  }
  const all=[];''')
    sub('const drum=group(-1.16,0,-1.2)','const drum=group(-1.97,.29,-2.46)')
    sub("animal('rabbit',-1.16,.975,-2.65","animal('rabbit',-1.97,1.265,-3.91")
    sub("animal('panda',3.43,.05,-.32","animal('panda',4.40,.05,-.11")
    sub('group(3.43-.76*Math.sin(.32),.89,-.32+.76*Math.cos(.32),band)','group(4.40-.76*Math.sin(.32),.89,-.11+.76*Math.cos(.32),band)')
    sub('[[3.43,-.32,1.79,.96],[-1.16,-1.1,6.0,3.7],[-4.32,-2.03,2.8,1.6],[4.32,-2.03,2.8,1.6]]','[[4.40,-.11,1.79,.96],[-1.97,-2.63,6.0,3.7],[-6.66,-3.04,2.8,1.6],[6.66,-3.04,2.8,1.6]]')
    sub('shade.rotation.x=-PI/2;\n  }\n  const portraits','shade.rotation.x=-PI/2;shade.userData.keepScale=true;if(x===-1.97)shade.position.y=.337;\n  }\n  const portraits')
    sub('[[2.12,.05,-2.49],[2.27,.05,-2.06],[2.27,.05,-3.19]]','[[2.62,.05,-3.32],[2.64,.05,-2.99],[2.64,.05,-3.82]]')
    sub('group(2.43,0,salon?-3.54:-2.4,set)','group(2.80,0,salon?-4.17:-3.33,set)')
    sub('practical(set,4.59,0,-1.092,.377,loft?2.62:2.815);','if(salon)practical(set,5.65,0,-1.68,.422,2.83);')
    sub('group(-5.111,0,-.822,set)','group(-6.15,0,-1.28,set)')
    sub('group(-5.034,.056,.082,set)','group(-6.04,.056,.082,set)')
    sub('if(!loft){\n        const curtainGeo','const surround=group(0,0,0,set);surround.scale.set(1.218,1,1.22);\n      if(!loft){\n        const curtainGeo')
    a=s.index('const curtainGeo=');b=s.index('const carpetMat=',a)
    s=s[:a]+s[a:b].replace(',set)',',surround)').replace('add(curtainGeo','if(!salon)add(curtainGeo')+s[b:]
    sub('carpetMesh.scale.set(9.38,.028,7.34);carpetMesh.position.z=-.71;', 'carpetMesh.scale.set(loft?11.61:11.83,.028,loft?7.41:8.09);carpetMesh.position.z=loft?-.47:-.76;')
    sub('const lamp=group(5.97*k,0,1.23,props);lamp.rotation.y=-k*.43;', 'const lamp=group(5.97*k,0,1.23,props);lamp.rotation.y=-k*.43;lamp.visible=i!==2;')
    sub('const props=group(0,0,0,root);','const props=group(0,0,0,root), stools=[];let weather=null;')
    sub('if(i>0){\n      const seat=group(1.485,.048,.538,props)', '''for(const [x,z,from,until,rise,fall,height] of [[],[[.17,1.03,30.92,109.27,.95,.49,.897]],[[.11,1.045,-10,23.31,1,.54,.897],[1.49,.615,143.60,1e6,.49,1,.910]]][i]){
      const seat=group(x,.048,z,props)''')
    sub("seat.name='singer-stool';seat.rotation.y=-.13;", """seat.name='singer-stool';seat.rotation.y=-.075;
      stools.push({seat,from,until,rise,fall,height});seat.scale.y=height;""")
    sub('portraits.push({ensemble,frame','portraits.push({stools,weather,ensemble,frame')
    sub('const live=i===index&&playhead>=0;', '''const live=i===index&&playhead>=0;
        // A recessed lift clears the walking path. Match the second and third song's actual seated poses.
        for(const {seat,from,until,rise,fall,height} of a.stools){
          const f=live?curve((local-from)/rise)*curve((until-local)/fall):0;
          seat.visible=f>.002;seat.scale.y=height*f;seat.position.y=.043
        }
        if(a.weather)a.weather(moment);''')
    sub('const x=k*(i===1?3.48:3.21);','const x=k*(i===1?5.91:i===2?5.67:4.90);')
    sub('group(x,4.37,-4.45,props)','group(x,4.53,-5.5,props);lamp.visible=i===0')
    sub('[[-3.45,.21],[3.43,-.32],[-1.16,-1.2]]','[[-4.26,.41],[4.4,-.11],[-1.97,-2.46]]')
    sub('side*5.84,3.65,-3.91','side*7.21,3.65,-4.76')
    sub('side*5.84,4.31,-3.77','side*7.21,4.31,-4.54')
    sub('k*6.65,3.45,-1.395','k*8.104,3.45,-1.701')
    sub('for(let b=0;b<9;b++){','if(i===0)for(let b=0;b<9;b++){')
    s=s.replace('k*6.795,by','k*8.25,by').replace('5.97*k,0,1.23','7.35*k,0,1.56').replace('1.05,-.15,3.48','1.31,-.15,4.22').replace('0,-.39,3.432','0,-.39,4.19')
    sub('for(let k=0;k<3;k++){\n      const mon=group(side*(3.8+k*.88),.28,2.45);','for(let k=0;k<2;k++){\n      const mon=group(side*(4.53+k*.91),.28,2.67,monitors);')
    sub('const poses=[0,1].map(j=>showing?blocking(index,local,j,j?1.03:1.24):homePose(index,j,entering?zoom:0));','''const poses=[0,1].map(j=>showing?blocking(index,local,j,j?1.03:1.24):homePose(index,j,entering?zoom:0));
      poses[1].x-=.81;poses[1].z+=.20;''')
    sub('const marks=i===index?poses:[homePose(i,0,0),homePose(i,1,0)];','''const marks=i===index?poses:[homePose(i,0,0),homePose(i,1,0)];
        if(i!==index){marks[1].x-=.81;marks[1].z+=.20}''')
    sub('const [lane,kind,from,to,minWidth]=views[j];','''const [lane,kind,from,to,minWidth]=views[j];
        if(lane===1||lane===3)for(const v of [from,to]){
          v[0]+=lane===1?-.81:.97;v[1]+=lane===1?.29:0;v[2]+=lane===1?-1.26:.21
        }''')
    sub('const depth=14.6/roomWidth','const depth=17.74/roomWidth')
    sub('Math.max(10.82,2.16+12.48/aspect):Math.max(11.45,1.85+11.9/aspect)','Math.max(12.17,2.32+14.82/aspect):Math.max(12.63,2.14+14.46/aspect)')
    sub('const tilt=relay?.155:.123,level=relay?1.05:2.24;', 'const tilt=relay?.177:.144,level=relay?1.02:2.16;')
    sub('relay?1.05:2.24,zoom)','relay?1.02:2.16,zoom)')
    sub('lerp(.209,relay?.155:.123,zoom)','lerp(.209,tilt,zoom)')
    sub('const tone=[0xff4625,0x52cbff,0xffad46][i];','const tone=[0xfb6243,0x55bbec,0xff9959][i];')
    sub('a.rim.intensity=15+center*21+wash*3.1;', 'a.rim.intensity=[11,10,9][i]+center*[15,14,12][i]+wash*2.2;')
    sub('f.beam.material.uniforms.strength.value=.132+.017*wash;', 'f.beam.material.uniforms.strength.value=[.109,.035,.047][i]+.009*wash;')
    sub('f.shine.material.opacity=.749+.064*wash','f.shine.material.opacity=[.68,.33,.41][i]+.042*wash')
    sub('      // Batch repeated trim, petals, metal, timber and supports under the same rigid transform.','\n'.join(Path(__file__).with_name(f).read_text('utf-8-sig') for f in ('roomDesign.part','roomWings.part')))
    acting=acting.replace('[-1.16,-2.65,.075]','[-1.97,-3.91,.075]').replace('[3.43,-.32,-.32]','[4.40,-.11,-.32]').replace('lead.x-3.43,lead.z+.32','lead.x-4.4,lead.z+.11').replace('angle(3.43-x,-.32-z,r)','angle(4.40-x,-.11-z,r)')
    return s,acting

