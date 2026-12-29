"""Bind the native mask collection to the live eye and audio articulation rigs."""
def masks(s):
    def section(a,b,c):
        nonlocal s
        i=s.index(a);j=s.index(b,i+len(a));s=s[:i]+c+s[j:]
    def sub(a,b):
        nonlocal s
        assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
    section('      const ear=group(0,0,0,head);','      {\n        const ex=cat?.231','')
    sub("headMesh.name=kind+'.Face';","headMesh.name=kind+'.Face';headMesh.scale.set(.73,.78,.715);head.scale.set(.79,.916,.86);")
    sub('cat?.507:rabbit?.512:bear?.495:.515,eyes','.489,eyes')
    sub('cat?.469:rabbit?.477:bear?.463:.48,head','.435,head')
    sub("const mouth=group(0,bear?-.19:-.177,.631,head)","const mouth=group(0,-.31,.796,head)")
    sub('vec(.157+.007*phrase,-.059-.020*phonation,.135+.019*phonation)','vec(.183+.007*phrase,-.063-.023*phonation,.143+.018*phonation)')
    section('    const nose=group(0,-.063,.672,head);','    // Combine only parts fixed',"""
    for(const [part,roughness,metalness] of [['Shell',.29,.12],['Bill',.31,.09],['Jaw',.36,.05],['Binding',.63,.06],['Hardware',.28,.68],['Coiffure',.67,0]]){
      const material=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,envMapIntensity:part==='Shell'?.76:.51});
      const piece=addSculpt(kind+'.Mask'+part,head,material);
      if(part==='Jaw'){piece.position.set(0,-.306,.401);articulated.add(piece)}
    }
""")
    sub('const targets=mesh.morphTargetInfluences,keys=mesh.morphTargetDictionary;',"""const targets=mesh.morphTargetInfluences,keys=mesh.morphTargetDictionary;
    const billJaw=actor.head.getObjectByName(kind+'.MaskJaw');""")
    sub('      actor.articulation={jaw:open',"""      billJaw.rotation.x=.014+clamp(open*(1-.9*seal))*(.337+.064*round)+.022*smile*(1-seal);
      billJaw.rotation.z=.014*asym*open;
      actor.articulation={jaw:open""")
    sub("const ex=cat?.231:rabbit?.201:bear?.235:.229;","const ex=.213;")
    sub('k*ex,bear?.036:.008,','k*ex,-.022,')
    sub('actor.mouth.position.clone().applyQuaternion','actor.mouth.position.clone().multiply(head.scale).applyQuaternion')
    sub("eyeRoot.name=kind+'-eye-'+k;","eyeRoot.scale.set(.805,.79,.84);eyeRoot.name=kind+'-eye-'+k;")
    sub('color:0xffefdd,emissive:0xffeedf,emissiveIntensity:.27','color:0xb29d86,emissive:0xfed0a1,emissiveIntensity:.086')
    return s

