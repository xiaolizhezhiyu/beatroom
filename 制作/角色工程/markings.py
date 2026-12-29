"""Painted fur atlas in rest-face UV coordinates, packed into the native master and the game."""
from pathlib import Path
import bpy, base64, io
import numpy as np
from PIL import Image

def bake(obj,data,kind,slot,n,folder):
    size=768
    y,x=np.mgrid[0:size,0:size].astype('f')
    x=((x+.5)/size-.5)/.63
    y=(1-(y+.5)/size-.45)/.67
    X=abs(x);bear,cat,rabbit,panda,coon=(slot==i for i in range(5))
    def rgb(n):return np.array([n>>16,(n>>8)&255,n&255],dtype='f')
    def ease(a,b,x):
        t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
    def gauss(x,y,w,h):return np.exp(-(x/w)**2-(y/h)**2)
    primary=rgb([0xb87953,0xe3a961,0xefe5d5,0xf1e9dd,0x968878][slot])
    cream=rgb([0xf3bb82,0xffefd8,0xfff5e5,0xfff3db,0xf2dfbf][slot])
    shadow=rgb([0x633726,0x894728,0xb68274,0x29252f,0x342e33][slot])
    coat=primary[None,None,:]*np.clip(.976+.118*(y-.043)+.033*np.cos(6*x),.855,1.073)[...,None]
    def brush(col,alpha):
        nonlocal coat
        coat+=(col-coat)*np.clip(alpha,0,1)[...,None]
    # Directional fuzz limited to the transition lines; it must survive mipmapping in a close-up.
    edge=.00127*np.sin(y*496+x*132)+.00073*np.sin(y*964-x*430)
    ridge=X+edge
    region=ease(1.12,.87,(ridge/.249)**2+((y+.158)/.181)**2)
    if cat:
        cheek=ease(-.007,.029,-y+.022*np.cos(9*x)-.18*X**2+edge)
        bridge=ease(.061,.026,ridge+.378*(y-.175))*ease(.311,.14,y)
        brush(cream,np.maximum(cheek,bridge*.98))
        u=ridge+.153*y+.012*np.sin(17.6*y)
        taper=np.clip((y-.208)*4.7,0,1)
        for xx,yy,w in ((.154,.252,.023),(.301,.29,.019)):
            brush(shadow,ease(.016+w*taper,.004+w*taper,abs(u-xx))*ease(yy,yy+.10,y))
        for j in range(2):
            brush(shadow,ease(.325,.435,X)*ease(.023,.009,abs(y-.045-j*.072-(ridge-.49)*.46+1.32*(ridge-.46)**2+edge)))
    elif panda:
        mask=((ridge-.245-.219*(.076-y))/.168)**2+((y-.058)/.218)**2
        brush(shadow,ease(1.095,.914,mask))
    elif coon:
        mask=((ridge-.333)/.342)**2+((y-.076-(ridge-.29)*.243+edge)/.161)**2
        side=ease(.103,.046,abs(y-.089-.60*(ridge-.476)))*ease(.386,.479,X)
        brush(cream,ease(1.53,1.164,mask))
        brush(shadow,np.maximum(ease(1.058,.917,mask),side))
        brush(cream,ease(.047,.019,ridge+.15*y)*ease(.412,.01,y))
    elif bear:
        brush(cream,.13*ease(.009,.049,-y-.174*X**2))
        for s in [-1,1]:
            brush(shadow,.15*gauss(x-s*.23,y-.126,.117,.134))
    brush(cream,region*(.89 if bear or coon else .70))
    brush(rgb(0xe48c77),gauss(X-.349,y+.08,.11,.057)*(.26 if bear else .38))
    if bear or cat or coon:
        for xx,yy in ((.103,-.105),(.15,-.127),(.111,-.143)):
            brush(shadow,.77*ease(.009,.004,np.hypot(X-xx,y-yy)))
    # Soft occlusion under the outer eye and at the hairline.
    ex=[.235,.231,.201,.229,.234][slot]
    coat*=1-(.122*gauss(X-ex,y-(.128 if bear else .094),.155,.127)+.058*gauss(x,y+.043,.087,.131))[...,None]
    raw=io.BytesIO();Image.fromarray(np.uint8(np.clip(np.rint(coat),0,255))).save(raw,format='PNG',compress_level=7)
    out=folder/(kind+'-coat.png');out.write_bytes(raw.getvalue())
    data['atlas']=base64.b64encode(raw.getvalue()).decode()
    # Mark the layers that carry pigment. The mouth cavity and rear hemisphere
    # retain the mesh's own low-frequency colours.
    faces=obj.data
    mark=np.zeros(len(faces.vertices),dtype='f')
    for i in range(3,52):
        mark[i*n:(i+1)*n]=(min(1,(i-2)*.5)*min(1,(51-i)*.255))
    data['coat']=base64.b64encode(np.uint8(np.rint(mark*255)).tobytes()).decode()
    attr=faces.attributes.new('PaintAmount','FLOAT','POINT');attr.data.foreach_set('value',mark)
    mat=obj.data.materials[0].copy();mat.name=kind+' | patterned velvet';obj.data.materials[0]=mat
    nt=mat.node_tree;bsdf=nt.nodes.get('Principled BSDF')
    pigment=next(n for n in nt.nodes if n.type=='VERTEX_COLOR')
    tex=nt.nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(out));tex.image.pack();tex.location=(-700,-180)
    amount=nt.nodes.new('ShaderNodeAttribute');amount.attribute_name='PaintAmount';amount.location=(-610,420)
    mix=nt.nodes.new('ShaderNodeMixRGB');mix.location=(-180,160);pigment.location=(-570,130)
    nt.links.new(amount.outputs['Fac'],mix.inputs[0]);nt.links.new(pigment.outputs[0],mix.inputs[1])
    nt.links.new(tex.outputs['Color'],mix.inputs[2]);nt.links.new(mix.outputs[0],bsdf.inputs['Base Color'])

