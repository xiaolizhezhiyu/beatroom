"""BEATROOM ensemble | Blender 4.5 mesh sculpt, expression library and game bake.
Model units are local to the character. Blender +Z up, -Y forward, game +Y up, +Z forward.
Run in Blender with --background --python model.py, or with the bpy Python module.
"""
import bpy, json, base64, math, sys, os
from pathlib import Path
import numpy as np
from math import pi, sin, cos, atan2, sqrt, exp, tanh
bpy.ops.wm.read_factory_settings(use_empty=True)
project=Path(__file__).resolve().parent
root=project.parents[1]
sys.path.insert(0,str(project))
from markings import bake
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.name='01  •  Ensemble   /   sculpt masters'
scene.render.engine='CYCLES'
scene.unit_settings.system='METRIC'
scene.world=bpy.data.worlds.new('Slate studio')
scene.world.color=(.036,.039,.05)
keys=['JawOpen','Pucker','Spread','CheekRaise','BrowPress','Asymmetry','LipSeal','Fricative']
kinds=['bear','cat','rabbit','panda','raccoon']
names=['01  /  VOCAL','02  /  BASS','03  /  DRUMS','04  /  KEYS','05  /  GUITAR']
def clip(x):return min(max(x,0.),1.)
def ease(a,b,x):
    k=clip((x-a)/(b-a));return k*k*(3-2*k)
def rgb(v):
    return np.array([(v>>16)&255,(v>>8)&255,v&255],dtype=float)
def blend(a,b,t):return a+(b-a)*clip(t)
def gauss(x,y,w,h):return exp(-(x/w)**2-(y/h)**2)
def pack(a,dtype):
    return base64.b64encode(np.array(a,dtype=dtype).tobytes()).decode()
def game(arr):
    return np.stack([arr[:,0],arr[:,2],-arr[:,1]],axis=1)
def zup(arr):
    return np.stack([arr[:,0],-arr[:,2],arr[:,1]],axis=1)
def attrdata(items,attr,n,dtype='f'):
    out=np.empty(len(items)*n,dtype=dtype);items.foreach_get(attr,out);return out.reshape((-1,n))
def new_collection(name):
    c=bpy.data.collections.new(name);scene.collection.children.link(c);return c
def material(name,rough):
    mat=bpy.data.materials.new(name);mat.use_nodes=True;nt=mat.node_tree
    bsdf=nt.nodes.get('Principled BSDF');bsdf.inputs['Roughness'].default_value=rough
    vc=nt.nodes.new('ShaderNodeVertexColor');vc.layer_name='Coat';vc.location=(-330,205)
    nt.links.new(vc.outputs['Color'],bsdf.inputs['Base Color'])
    return mat
coatMat=material('Warm velvet  •  baked coat variation',.79)
hairMat=material('Combed hair  •  espresso',.51)
groomMat=material('Cloth  •  sculpted seams',.84)
payload={}
def store_mesh(name,col,coords,faces,colors,deltas=None,mat=None,offset=(0,0,0),detail=1):
    verts=np.asarray(coords,dtype='f');mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(zup(verts).tolist(),[],faces);mesh.update()
    if '.Mask' in name:
        import bmesh
        bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(mesh);bm.free();mesh.update()
    obj=bpy.data.objects.new(name,mesh);col.objects.link(obj);obj.location=offset
    obj.data.materials.append(mat or coatMat)
    mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),dtype=bool))
    rgb255=np.clip(np.asarray(colors),0,255)
    srgb=rgb255/255
    linear=np.where(srgb<.04045,srgb/12.92,((srgb+.055)/1.055)**2.4)
    paint=mesh.color_attributes.new('Coat','FLOAT_COLOR','POINT')
    paint.data.foreach_set('color',np.c_[linear,np.ones(len(linear))].astype('f').ravel())
    uv=mesh.uv_layers.new(name='Brush direction')
    ind=attrdata(mesh.loops,'vertex_index',1,'i').ravel()
    uv.data.foreach_set('uv',np.stack([.5+verts[:,0]*.63,.45+verts[:,1]*.67],axis=1)[ind].astype('f').ravel())
    if deltas is not None:
        base=obj.shape_key_add(name='Basis',from_mix=False)
        for k,key in enumerate(keys):
            block=obj.shape_key_add(name=key,from_mix=False)
            if key=='Asymmetry':block.slider_min=-1
            q=zup(verts+np.asarray(deltas,dtype='f')[:,k,:])
            block.data.foreach_set('co',q.astype('f').ravel())
        obj.data.shape_keys.name='Face performance — '+name
    if detail:
        sub=obj.modifiers.new(name='Studio smoothing • editable cage',type='SUBSURF')
        sub.levels=detail;sub.render_levels=min(2,detail+1)
    mesh.calc_loop_triangles()
    # Export from the actual Blender mesh, including final polygon triangulation and shape keys.
    origin=game(attrdata(mesh.vertices,'co',3))
    triangles=attrdata(mesh.loop_triangles,'vertices',3,'i')
    data={'p':pack(np.rint(origin*20000),'<i2'),'c':pack(np.rint(rgb255),'u1'),'i':pack(triangles,'<u2')}
    if deltas is not None:
        data['d']={}
        for block in obj.data.shape_keys.key_blocks[1:]:
            points=game(attrdata(block.data,'co',3))
            diff=np.rint((points-origin)*45000)
            ids=np.where(np.max(np.abs(diff),axis=1)>1)[0]
            data['d'][block.name]=pack(np.column_stack((ids,diff[ids])),'<i2')
    payload[name]=data
    obj['runtime_mesh']=name
    print('Baked',name,len(verts),'verts',len(triangles),'triangles',flush=True)
    return obj
def rings(faces,n,a,b,flip=False):
    for k in range(n):
        l=(k+1)%n
        face=(a+k,b+k,b+l,a+l)
        faces.append(tuple(reversed(face)) if flip else face)

def sculpt(kind,col,slot):
    bear,cat,rabbit,panda,coon=(kind==k for k in kinds)
    width=[.596,.575,.534,.607,.602][slot]
    high=[.549,.535,.573,.54,.527][slot]
    half=[.117,.096,.087,.098,.099][slot]
    cy=-.19 if bear else -.177
    eyeX=[.235,.231,.201,.229,.234][slot];eyeY=.121 if bear else .093
    primary=rgb([0xb4754d,0xe5a95b,0xf5e6d4,0xf5eadc,0x968677][slot])
    cream=rgb([0xf4bb80,0xffefd6,0xfff4de,0xfff4e5,0xefe1c9][slot])
    shadow=rgb([0x603a27,0x89452a,0xb68274,0x282331,0x302c30][slot])
    lip=rgb(0x39151d if bear else 0x462028)
    def wid(y0):return width*(1+.046*y0*y0+(.108 if cat or coon else .07)*exp(-((y0+.285)/.31)**2))
    def color(x,y,front):
        X=abs(x);y0=(y-.074)/high
        core=primary*(.96+.064*y0+.046*front)
        if front>0:
            zone=ease(1.12,.90,(x/(.26 if bear else .256))**2+((y+.167)/.19)**2)
            stain=ease(-.008,.055,-y+.022*cos(9*x)-.18*X**2)
            if cat:
                core=blend(core,cream,max(stain,.98*ease(.067,.021,X+.39*(y-.17))*ease(.309,.15,y)))
                u=X+.15*y+.011*sin(17*y);taper=clip((y-.214)*4)
                for xx,yy,w in ((.161,.253,.019),(.298,.29,.016)):
                    core=blend(core,shadow,ease(.02+w*taper,.007+w*taper,abs(u-xx))*ease(yy,yy+.131,y))
                for j in range(2):
                    core=blend(core,shadow,ease(.318,.46,X)*ease(.026,.008,abs(y-.047-j*.078-(X-.5)*.47+1.3*(X-.46)**2)))
            elif panda:
                t=((X-.247-.23*(.08-y))/.171)**2+((y-.06)/.219)**2
                core=blend(core,shadow,ease(1.09,.80,t))
            elif coon:
                mask=((X-.332)/.34)**2+((y-.084-(X-.29)*.25)/.158)**2
                mask2=ease(.104,.032,abs(y-.095-.6*(X-.477)))*ease(.362,.477,X)
                core=blend(core,cream,ease(1.47,1.085,mask))
                core=blend(core,shadow,max(ease(1.07,.85,mask),mask2))
                core=blend(core,cream,ease(.049,.013,X+.15*y)*ease(.41,.02,y))
            elif rabbit:core=blend(core,cream,.31*stain)
            else:core=blend(core,cream,.148*stain)
            core=blend(core,cream,zone*(.91 if bear or coon else .72))
            core=blend(core,rgb(0xe18a78),gauss(X-.353,y+.077,.107,.058)*(.19 if bear else .38))
            socket=gauss(X-eyeX,y-eyeY,.147,.14)
            core*=1-.122*socket-.05*gauss(x,y+.04,.09,.13)
            # Whisker follicles: low contrast indentations in the muzzle's pigment.
            if bear or cat or coon:
                for xx,yy in ((.104,-.104),(.150,-.125),(.108,-.146)):
                    core=blend(core,shadow,.82*gauss(X-xx,y-yy,.009,.009))
        return core
    def surface(x,y):
        y0=(y-.074)/high;X=abs(x)
        t=max(0,1-y0*y0-(x/wid(y0))**2)
        rim=ease(0,.045,t)
        cheek=exp(-((y0+.278)/.29)**2)
        z=sqrt(t)*(.531+cheek*.017+.018*exp(-((y0-.224)/.244)**2))
        z+=rim*(.136*gauss(x,y+.151,.237,.158)+.027*gauss(X-.079,y+.13,.093,.08)
                 +.041*gauss(x,y+.265,.194,.144)-.015*gauss(X-eyeX,y-eyeY,.112,.106)
                 +.032*gauss(X-.294,y+.064,.152,.107)+.022*gauss(x,y+.036,.081,.101)
                 -.006*gauss(x,y+.134,.012,.048))
        return z
    def morph(u,v,x,y,w,front=1,f=1):
        # Concentric loops redistribute volume across the lower third of the head.
        # The lips and chin are the same connected surface as the cheek and the eye socket.
        X=abs(x);sg=1 if x>0 else -1
        cheek=gauss(X-.304,y+.068,.17,.138)*front
        brow=gauss(X-eyeX,y-.236,.13,.089)*front
        lower=gauss(x,y+.331,.298,.196)*front
        jawMask=w+(1-w)*lower*.62
        d=.123 if bear else .085
        # Avoid an abrupt derivative along the muzzle at the corners.
        upper=ease(-.32,.32,v)
        jaw=(.868-.72*upper)*v
        jawy=jaw*d*w-(1-w)*lower*.051
        return [
            (.008*u*w,jawy,-.009*jawMask-.012*max(0,-v)*w),
            (-.053*u*w,.006*v*w,.025*w),
            (.032*u*w,-.001*v*w,-.004*w),
            (.018*u*w+.008*cheek*sg,.043*u*u*w+.026*cheek,.008*cheek-.004*u*u*w),
            (.007*u*w,-.022*u*u*w-.011*brow,.006*brow+.003*w),
            (0,.014*u*w+.007*sg*cheek,.003*u*w),
            (.001*u*w,-.0014*v*w,.006*w),
            (-.005*u*w,(.013 if v<0 else .0008)*abs(v)*w*f,.006*max(0,-v)*w)]
    verts=[];faces=[];colors=[];deltas=[]
    def add(p,c,d=None):
        verts.append(p);colors.append(c);deltas.append(d if d is not None else [(0,0,0)]*len(keys))
    n=128 if bear else 104
    ringspec=[(0.,0.,0.),(.0038,.0042,.003),(.008,.0094,.004),(.012,.012,.003),(.015,.016,.002)]
    # Start with a continuous dark lip line. Outer loops carry the face up to the temples.
    for layer in range(52):
        for k in range(n):
            a=2*pi*k/n;u=cos(a);v=sin(a)
            if layer<5:
                dx,dy,dz=ringspec[layer];t=0.
            else:
                dx,dy,dz=ringspec[-1];t=sin((layer-4)/47*pi/2)**1.19
            sy=(.0017+dy)*v
            y=(cy+sy-.0025*u*u)*(1-t)+(.074+high*v)*t
            # Interpolate within the normalised ellipse to guarantee a non-folded boundary.
            xi=half+dx
            x=(xi*(1-t)/wid((cy+sy-.0025*u*u-.074)/high)+t)*u*wid((y-.074)/high)
            z=surface(x,y)+dz*(1-t)
            colr=color(x,y,ease(0,.21,z))
            if layer<=2:colr=blend(lip,rgb(0x5a2728),layer*.12)
            if layer==3:colr=blend(lip,colr,.72)
            weight=1-ease(.01,.56-.255*ease(-.48,.48,v),t)
            add((x,y,z),colr,morph(u,v,x,y,weight,ease(.0,.18,z)))
        if layer:rings(faces,n,(layer-1)*n,layer*n)
    last=len(verts)-n
    for layer in range(1,20):
        h=layer*pi/40;r=cos(h)
        for k in range(n):
            a=2*pi*k/n;u=cos(a);v=sin(a)
            y0=v*r;y=.074+high*y0;x=u*r*wid(y0)
            z=-sin(h)*(.531+.017*exp(-((y0+.278)/.29)**2)+.018*exp(-((y0-.224)/.244)**2))
            add((x,y,z),color(x,y,0))
        rings(faces,n,last,last+n);last+=n
    pole=len(verts);add((0,.074,-.536),primary*.94)
    for k in range(n):faces.append((last+k,pole,last+(k+1)%n))
    # A real buccal cavity with a soft gum line, enamel and a tongue attached to the jaw.
    # Row locations are fractions measured from lower lip to upper lip.
    rows=[(0.,0x30101c),(.078,0x5e1728),(.125,0xaa4055),(.236,0xdb6a76),(.286,0xbd5064),(.293,0x521726),(.358,0x380e1e),(.608,0x260b1b),(.758,0x25101a),(.812,0x5c3031),(.819,0xffdfc1),(.944,0xfff3dc),(.965,0xae7566),(1.,0x421621)]
    start=len(verts);steps=n//2
    for row,(q,ink) in enumerate(rows):
        for k in range(steps+1):
            a=pi*k/steps;u=cos(a);v=sin(a)
            l=verts[(n-k)%n];h=verts[k];dl=deltas[(n-k)%n];dh=deltas[k]
            teeth=row>=10 and row<=12;tongue=row>=2 and row<=4
            height=ease(.98,.43,abs(u))
            if teeth: q2=1-(1-q)*(.67+.36*height)
            elif tongue:q2=q*(.62+.41*height)
            else:q2=q
            band=sin(q2*pi)*v
            z=(1-q2)*l[2]+q2*h[2]-(.011 if teeth else .016 if tongue else .036)*band
            y=(1-q2)*l[1]+q2*h[1]
            d=(1-q2)*np.array(dl)+q2*np.array(dh)
            d[0,2]-=.009*band
            if tongue:d[7,1]+=.029*height*v
            if teeth:d[7,1]-=.004*v
            colr=blend(rgb(0x36141c),rgb(ink),ease(1,.75,abs(u)))
            add((u*half,y,z),colr,d.tolist())
            if row and k:
                j=len(verts)-1
                faces.append((j-steps-2,j-steps-1,j,j-1)[::-1])
    colors=[rgb(0x201a25)*(.95+.12*y) for x,y,z in verts]
    obj=store_mesh(kind+'.Face',col,verts,faces,colors,deltas,coatMat,((slot-2)*1.88,0,2.02))

    return obj

def hair(col):
    # Continuous asymmetric undercut, broad curls and a deliberate side part.
    n=176;rows=42
    coords=[];colors=[];faces=[]
    for r in range(rows):
        wrap=max(0,1-r/4)
        v=max(0,(r-4)/(rows-4));ang=v*pi/2
        for k in range(n):
            t=2*pi*k/n
            a=atan2(sin(t),cos(t))
            f=max(0,cos(t));side=abs(sin(t))
            lower=.248-.146*side**5-.148*max(0,-cos(t))+.159*f+.046*sin(2*t+.24)*f
            lower-=.038*gauss(a+.42,0,.38,1)
            lower-=.058*gauss(abs(a)-1.23,0,.115,1)
            # Comb the entire surface leftward, making the rolls part of the cap.
            curl=a+.47*sin(ang)*f-.12*sin(2*ang)*f
            phase=14*curl+.46*sin(7*curl)-.49*cos(2*ang)
            line=ease(.94,.994,cos(phase))*.008+.016*sin(phase)-.009*sin(2*phase+.25)
            groove=.031*gauss(curl-.53,0,.051,1)
            ridge=(line-groove)*cos(ang)**.6
            r0=sqrt(max(.23,1-((lower-.074)/.59)**2))
            mass=.077*exp(-((v-.29)/.274)**2)*f+.048*side+.036-.171*wrap**1.55
            radius=(r0+mass)*cos(ang)
            x=(.606*radius+ridge)*sin(t)-.08*sin(ang)**1.6
            z=(.564*radius+ridge)*cos(t)-.065*sin(ang)**2
            y=lower+(.726-lower)*sin(ang)+.064*f*sin(ang*2.05)+ridge*sin(ang)+.022*f*cos(phase-.47)*cos(ang)**2
            y+=.057*gauss(a+.43,v-.365,.712,.30)+.029*wrap**2
            light=.47+.175*cos(phase)+.088*cos(2*phase+.3)+.09*cos(4*phase)+.19*v-.31*groove/.031
            colr=blend(rgb(0x130f1a),rgb(0x443140),light)
            coords.append((x,y,z));colors.append(colr)
        if r:rings(faces,n,(r-1)*n,r*n)
    pole=len(coords);coords.append((-.08,.726,-.065));colors.append(rgb(0x291f2c))
    for k in range(n):faces.append(((rows-1)*n+k,pole,(rows-1)*n+(k+1)%n))
    # Winding on an upright cap is opposite to the face's concentric mouth loops.
    faces=[tuple(reversed(f)) for f in faces]
    # A soft wave with three long pieces crossing the side part. Rounded roots
    # sink into the cap. Narrow bevel ridges catch the rim, not the whole curl.
    for ix in range(9):
        o=ix/8;hand=-1 if ix<6 else 1
        t0=-.87+.193*ix;u0=t0+.25
        def path(u):
            a=t0+.374*sin(pi*u*.86)+.09*exp(-((u-.45)/.22)**2)
            d=.318+.063*cos(1.57*ix)+.055*abs(t0)
            y=.696+(.112-.061*abs(t0))*sin(pi*u)-(.696-d)*u**1.25
            z=.017+.51*sin(1.62*u)*cos(t0*.92)
            x=.51*sin(a)-.143*(1-u)+.01*cos(5.71*ix)
            # Tuck the roots inside the crown and ease each lock out along the comb.
            root=(1-ease(.008,.415,u))**1.27
            x+=(.78*(-.077-x))*root
            y-=(.185+.066*abs(t0))*root
            z-=.042*root
            return np.array([x,y,z])
        m=26;b=len(coords);segments=23
        for j in range(segments+1):
            u=j/segments
            c=path(u)
            tangent=path(min(1,u+.012))-path(max(0,u-.012));tangent/=np.linalg.norm(tangent)
            normal=c-np.array([0,.154,.0]);normal/=np.linalg.norm(normal)
            width=np.cross(tangent,normal);width/=np.linalg.norm(width)
            normal=np.cross(width,tangent);normal/=np.linalg.norm(normal)
            radius=(.082-.013*abs(t0))*(.015+sin(pi*u)**.64)*(.86+.26*u)
            for l in range(m):
                a=l*2*pi/m
                ridge=.98+.042*cos(7*a+.22*sin(u*pi))+.018*sin(12*a)
                p=c+radius*ridge*(cos(a)*width+sin(a)*normal*.59)
                coords.append(tuple(p))
                colors.append(blend(rgb(0x1a1421),rgb(0x453242),.40+.154*cos(6*a+.4*u)+.12*sin(3*a)+.11*sin(9*a)))
            if j:rings(faces,m,b+(j-1)*m,b+j*m,False)
    return store_mesh('bear.Groom',col,coords,faces,colors,None,hairMat,(-3.76,0,2.02))
def garment(name,col,profile,side=1):
    # Fitted wool. Elbow compression folds and a turned-up edge built into the silhouette.
    for k in [0]:
        n=40;verts=[];faces=[];colors=[]
        for i,(yr,w,d,pinch) in enumerate(profile):
            for j in range(n):
                a=2*pi*j/n
                w0=w*(1+.033*cos(a*2+.62)+.027*cos(a*3-.27))+.003*sin(5*a+i*.26)
                fold=.009*pinch*sin(a+.7*side)+.007*pinch*cos(a*2+.3)
                x=w0*sin(a);y=yr+fold;z=d*cos(a)+.004*sin(5*a+i*.33)*pinch
                verts.append((x,y,z));colors.append(rgb(0xffffff)*(.965+.024*cos(3*a)-.038*pinch))
            if i:rings(faces,n,(i-1)*n,i*n)
        faces.append(tuple(range(n-1,-1,-1)));faces.append(tuple(range(len(verts)-n,len(verts))))
        store_mesh(name,col,verts,faces,colors,None,groomMat,(-3.76+side*.396,0,1.4 if 'Upper' in name else .985))
def main():
    for slot,kind in enumerate(kinds):
        col=new_collection(names[slot])
        face=sculpt(kind,col,slot)
        face.scale=(.79,.75,.79)
        from masque import design
        design(sys.modules[__name__],kind,col,slot)
        if slot==0:
            for side in [-1,1]:
                garment('bear.Upper'+str(side),col,[(.147,.027,.03,0),(.13,.085,.11,0),(.089,.139,.144,0),(.01,.16,.171,0),(-.115,.15,.154,.1),(-.219,.14,.15,.3),(-.264,.14,.144,.6),(-.281,.132,.136,1),(-.305,.147,.144,.76),(-.324,.133,.131,.4),(-.348,.136,.141,.84),(-.405,.126,.129,.12),(-.429,.096,.098,0)],side)
                garment('bear.Cuff'+str(side),col,[(.116,.052,.052,0),(.076,.111,.112,0),(-.006,.137,.132,0),(-.034,.137,.136,.4),(-.052,.143,.145,1),(-.074,.122,.128,.68),(-.098,.14,.134,.96),(-.108,.136,.136,.4),(-.151,.127,.126,.12),(-.271,.116,.119,.05),(-.326,.115,.111,.02),(-.337,.105,.1,0)],side)
    path=project/'sculpts.blend'
    bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True)
    path=root/'资源/sculpt.js'
    path.write_text('// Native Blender meshes  •  +Y up, 20k coordinates and sparse relative shape keys.\nconst SCULPT='+json.dumps(payload,separators=(',',':'))+';\n',encoding='utf8')
    print('Game pack',path.stat().st_size)
if __name__=='__main__':main()
