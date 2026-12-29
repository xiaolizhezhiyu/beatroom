from pathlib import Path
src=Path(__file__).resolve().parent
def integrate(s):
    def span(a,b,new):
        nonlocal s
        i=s.index(a);j=s.index(b,i+len(a));s=s[:i]+new+s[j:]
    def change(a,b):
        nonlocal s
        if s.count(a)!=1:raise ValueError((a,s.count(a)))
        s=s.replace(a,b,1)
    span('  // A continuous lip contour','  // BEGIN STRINGS AND KEYS',(src/'sculpt.part').read_text('utf-8-sig')+'\n')
    span('    const smooth=(a,b,x)=>', '    const earMat=knit(faceTone',"""    const headMesh=addSculpt(kind+'.Face',head,facemat);
    headMesh.name=kind+'.Face';
""")
    span('    const snout=paint(bear?', '    softPlate(nose,',"""    const mouth=group(0,bear?-.19:-.177,.631,head);mouth.name=kind+'-mouth';
    const nose=group(0,-.063,.672,head);
""")
    span('    line3(head,[[0,-.098,.635]', '      const smoked=new T.MeshStandardMaterial',"""    line3(head,[[0,-.103,.688],[0,-.132,.681],[0,-.172,.651]],.0049,earBrown);
    if(bear){
      const groomMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.012,envMapIntensity:.63});
      addSculpt('bear.Groom',head,groomMat);
""")
    change('transparent:true,opacity:.56,depthWrite:false','transparent:true,opacity:.44,depthWrite:false')
    span('        oval(upper,0,0,0,.151,.151,.167,jacket);','        cyl(.114,.047,tux,',"""        addSculpt('bear.Upper'+k,upper,jacket);
        addSculpt('bear.Cuff'+k,lower,jacket);
""")
    change('if(!piece.isMesh||piece.material.vertexColors)return;', 'if(!piece.isMesh||piece.material.vertexColors||piece.userData.sourceMesh)return;')
    return s
