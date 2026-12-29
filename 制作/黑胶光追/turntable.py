"""Tiny sunflower LP player. Import build(scene) to add the self-contained insert.
World units and timing match the 25 fps live edit. No external textures or fonts.
"""
from math import cos,sin,pi,tau,radians,sqrt
import bpy
from mathutils import Vector

def build(scene):
    deck=bpy.data.collections.new('Needle drop   |   向日葵唱机')
    scene.collection.children.link(deck)
    def place(n,data,pos=(0,0,0),parent=None):
        o=bpy.data.objects.new(n,data)
        deck.objects.link(o)
        if parent is not None:o.parent=parent
        o.location=pos
        return o
    root=place('Listening table  •  scale 1:10',None,(40,0,.0))
    root.empty_display_size=.15
    def mesh(n,vs,fs,m,pos=(0,0,0),parent=root,smooth=False):
        a=bpy.data.meshes.new(n);a.from_pydata(vs,[],fs);a.update();a.materials.append(m)
        if smooth:a.polygons.foreach_set('use_smooth',[True]*len(fs))
        return place(n,a,pos,parent)
    def block(n,pos,size,m,r=.0,parent=root,az=0):
        x,y,z=(d/2 for d in size)
        vs=[(u*x,v*y,w*z) for w in [-1,1] for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        fs=[(0,3,2,1),(4,5,6,7)]+[(i,(i+1)%4,4+(i+1)%4,i+4) for i in range(4)]
        o=mesh(n,vs,fs,m,pos,parent);o.rotation_euler[2]=az
        if r:
            b=o.modifiers.new('Rolled edge','BEVEL');b.width=r;b.segments=5;b.harden_normals=True
            w=o.modifiers.new('Even highlights','WEIGHTED_NORMAL');w.keep_sharp=True
        return o
    def lathe(n,pos,rings,m,count=96,parent=root):
        # Clockwise profile from bottom to top, including smooth, radiused shoulders.
        vs=[];fs=[]
        for j,(r,z) in enumerate(rings):
            for i in range(count):
                a=tau*i/count;vs.append((r*cos(a),r*sin(a),z))
                if j:
                    v=(j-1)*count+i;w=(j-1)*count+(i+1)%count
                    fs.append((v,w,w+count,v+count))
        cap=len(vs)-count
        fs.append(tuple(reversed(range(count))));fs.append(tuple(range(cap,cap+count)))
        o=mesh(n,vs,fs,m,pos,parent,True)
        o.data.polygons[-1].use_smooth=False;o.data.polygons[-2].use_smooth=False
        return o
    def disk(n,pos,r,h,m,b=.0,count=96,parent=root):
        b=min(b,h*.485,r*.485);R=r-b;H=h*.5-b
        rings=[(r,-h/2),(r,h/2)]
        if b:rings=[(R+b*cos(a),sigma*H+b*sin(a)) for sigma in (-1,1) for a in [sigma*pi/2*(1-j/4 if sigma<0 else j/4) for j in range(5)]]
        return lathe(n,pos,rings,m,count,parent)
    def tube(n,pts,d,m,parent=root,closed=False,soft=False):
        data=bpy.data.curves.new(n,'CURVE');data.dimensions='3D';data.resolution_u=10
        data.bevel_depth=d;data.bevel_resolution=4;data.use_fill_caps=True
        s=data.splines.new('BEZIER' if soft else 'POLY')
        if soft:
            s.bezier_points.add(len(pts)-1)
            for x,p in zip(s.bezier_points,pts):
                x.co=p;x.handle_left_type=x.handle_right_type='AUTO'
        else:
            s.points.add(len(pts)-1)
            for x,p in zip(s.points,pts):x.co=(*p,1)
        s.use_cyclic_u=closed;data.materials.append(m);return place(n,data,parent=parent)
    def ring(n,p,r,d,m,parent=root,count=144,a=0,b=tau):
        full=abs(b-a-tau)<.0001
        return tube(n,[(p[0]+r*cos(t),p[1]+r*sin(t),p[2]) for t in (a+(b-a)*i/count for i in range(count+int(not full)))],d,m,parent,full)
    def rod(n,a,b,r,m,parent=root,f=.0):
        a=Vector(a);b=Vector(b);o=disk(n,(a+b)/2,r,(b-a).length,m,f,48,parent)
        o.rotation_mode='QUATERNION';o.rotation_quaternion=(b-a).to_track_quat('Z','Y');return o
    def rgb(x):
        return tuple(((int(x[j:j+2],16)/255+.055)/1.055)**2.4 for j in [0,2,4])
    def mat(n,c,rough=.37,metal=0,coat=.0,emit=.0):
        m=bpy.data.materials.new('Deck  /  '+n)
        m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF').inputs
        m.diffuse_color=(*rgb(c),1)
        p['Base Color'].default_value=m.diffuse_color;p['Roughness'].default_value=rough;p['Metallic'].default_value=metal
        p['Coat Weight'].default_value=coat;p['Coat Roughness'].default_value=.21
        p['Emission Color'].default_value=m.diffuse_color;p['Emission Strength'].default_value=emit
        return m
    def shader(m):
        tree=m.node_tree
        def node(n,x,y):
            o=tree.nodes.new('ShaderNode'+n);o.location=x,y;return o
        def link(a,b):
            tree.links.new(a,b)
        return node,link,tree.nodes.get('Principled BSDF').inputs
    def wood(name,lo,hi,scale):
        m=mat(name,lo,.375,0,.155)
        N,L,P=shader(m);uv=N('TexCoord',-1160,-70);j=N('VectorMath',-950,-65);j.operation='MULTIPLY'
        j.inputs[1].default_value=scale
        # Slow changes in the grain angle break up the long, sawn edges.
        knot=N('TexNoise',-1730,-518);knot.inputs['Scale'].default_value=.98;knot.inputs['Detail'].default_value=2.
        L(uv.outputs['Object'],knot.inputs['Vector'])
        bend=N('VectorMath',-1490,-430);bend.operation='MULTIPLY';bend.inputs[1].default_value=(.06,.104,.062)
        L(knot.outputs['Color'],bend.inputs[0])
        distortion=N('VectorMath',-1250,-370);distortion.operation='ADD'
        L(uv.outputs['Object'],distortion.inputs[0]);L(bend.outputs[0],distortion.inputs[1]);L(distortion.outputs[0],j.inputs[0])
        b=N('TexNoise',-745,-60);b.inputs['Scale'].default_value=3.8;b.inputs['Detail'].default_value=3.35
        b.inputs['Roughness'].default_value=.565;b.inputs['Distortion'].default_value=.36
        L(j.outputs[0],b.inputs['Vector'])
        c=N('ValToRGB',-475,100);c.color_ramp.elements[0].position=.215;c.color_ramp.elements[1].position=.775
        c.color_ramp.elements[0].color=(*rgb(lo),1);c.color_ramp.elements[1].color=(*rgb(hi),1)
        L(b.outputs[0],c.inputs[0]);L(c.outputs[0],P['Base Color'])
        e=N('Bump',-385,-220);e.inputs['Strength'].default_value=.225;e.inputs['Distance'].default_value=.004
        L(b.outputs[0],e.inputs['Height'])
        pore=N('TexNoise',-749,-610);pore.inputs['Scale'].default_value=114.;pore.inputs['Detail'].default_value=1.79
        L(uv.outputs['Object'],pore.inputs['Vector'])
        finish=N('Bump',-287,-545);finish.inputs['Strength'].default_value=.177;finish.inputs['Distance'].default_value=.0019
        L(e.outputs[0],finish.inputs['Normal']);L(pore.outputs[0],finish.inputs['Height']);L(finish.outputs[0],P['Normal'])
        return m
    def lacquer():
        m=mat('Cut lacquer • radial microgrooves','101019',.279,.275,.147)
        N,L,P=shader(m);uv=N('TexCoord',-1890,50);j=N('VectorMath',-1690,50);j.operation='MULTIPLY'
        j.inputs[1].default_value=(1,1,0);L(uv.outputs['Object'],j.inputs[0])
        r=N('VectorMath',-1510,50);r.operation='LENGTH';L(j.outputs[0],r.inputs[0])
        def calc(t,u,v,x,y):
            a=N('Math',x,y);a.operation=t
            for s,val in enumerate((u,v)):
                if isinstance(val,(float,int)):a.inputs[s].default_value=val
                else:L(val,a.inputs[s])
            return a.outputs[0]
        # Densities measured in cycles per scene unit, independent of rim width.
        def sine(freq,y):
            return calc('SINE',calc('MULTIPLY',r.outputs[1],tau*freq,-1320,y),0,-1130,y)
        sp=sine(126,245);slow=sine(30.4,20);ir=sine(88.733,-205)
        i=calc('ADD',sp,calc('MULTIPLY',slow,.34,-905,-20),-720,140)
        k=calc('ADD',i,calc('MULTIPLY',ir,.15,-905,-180),-533,140)
        h=calc('ADD',calc('MULTIPLY',k,.045,-348,120),.288,-174,125)
        L(h,P['Roughness'])
        e=N('Bump',-238,-123);e.inputs['Strength'].default_value=.285;e.inputs['Distance'].default_value=.00046
        L(k,e.inputs['Height']);L(e.outputs[0],P['Normal'])
        t=N('Tangent',-160,-408);t.direction_type='RADIAL';t.axis='Z';L(t.outputs[0],P['Tangent'])
        P['Anisotropic'].default_value=.74;P['Anisotropic Rotation'].default_value=.0
        return m
    walnut=wood('Oiled American walnut','361712','8e4e2c',(.52,10.46,13.91))
    table=wood('Smoked oak','1b1115','572d20',(.41,6.5,9.62))
    teal=mat('Teal enamel','16594f',.32,.06,.3)
    ochre=mat('Gold leaf','ebb452',.33,.56,.13)
    gold=mat('Lozenge • polished bronze','ddaa60',.24,.91,.18)
    cream=mat('Warm gilt highlights','ffe694',.37,.43)
    brass=mat('Deep antique brass','865431',.315,.875)
    ink=mat('Graphite finish','202029',.34,.63,.15)
    dark=mat('Cushion • charcoal','131316',.59,.05)
    bright=mat('Satin silver','e8e1d0',.255,.93,.17)
    nickel=mat('Brushed nickel','988e82',.315,.91,.13)
    chrome=mat('Silver arm','ebebed',.168,.965,.11)
    vulcan=mat('Ebonite','181922',.26,.16,.17)
    red=mat('Pick-up cartridge • lacquer','b63116',.237,.18,.40)
    coral=mat('Terracotta','a33b1f',.52)
    dash=mat('Dial enamel','ede3c9',.415)
    glow=mat('Tungsten amber','ff6a16',.26,.03,.1,5)
    wick=mat('Warm filament','ffc065',.3,.08,.18,5.6)
    def knurl(n,p,r,h,m,count=92,parent=root):
        vs=[];fs=[]
        for j in range(2*count):
            a=tau*j/(count*2);rad=r-(j%2)*min(r*.053,.0044)
            for dz in [-h/2,h/2]:vs.append((rad*cos(a),rad*sin(a),dz))
            i=j*2;k=(i+2)%(4*count);fs.append((i,k,k+1,i+1))
        return mesh(n,vs,fs,m,p,parent)
    def ticks(n,p,r,w,l,h,m,count,start,finish,parent=root):
        vs=[];fs=[]
        for i in range(count):
            a=start+(finish-start)*i/count;cl=l*(1 if i%5 else 1.6)
            k=len(vs)
            for u,v in ((r,-w/2),(r+cl,-w/2),(r+cl,w/2),(r,w/2)):
                vs.append((u*cos(a)-v*sin(a),u*sin(a)+v*cos(a),h))
            fs.append(tuple(range(k,k+4)))
        return mesh(n,vs,fs,m,p,parent)
    def screw(p,parent=root,az=0,r=.027):
        disk('Countersunk collar',p,r,.009,ink,.003,32,parent)
        disk('Machine screw',(p[0],p[1],p[2]+.0038),r*.825,.007,nickel,.003,32,parent)
        block('Slot',(p[0],p[1],p[2]+.0076),(r*1.22,r*.205,.0016),dark,.0006,parent,az)
    block('Console • solid oak',(0,0,-.181),(13,10,.36),table,.065)
    for x in [-1.78,1.78]:
        for y in [-1.33,1.33]:
            disk('Resilient foot',(x,y,.061),.201,.119,dark,.029)
            disk('Polished trim',(x,y,.088),.208,.031,nickel,.005)
    block('Isolation layer',(0,0,.136),(4.29,3.4,.117),ink,.044)
    block('Brass reveal',(0,0,.184),(4.34,3.48,.041),brass,.016)
    block('Radiused walnut plinth',(0,0,.354),(4.40,3.54,.349),walnut,.076)
    block('Lacquer • shadow gap',(0,0,.534),(4.322,3.462,.028),vulcan,.013)
    block('Walnut top veneer',(0,0,.561),(4.311,3.456,.044),walnut,.0205)
    cx,cy=-.419,.024
    player=place('Motor • 33⅓ rpm',None,(cx,cy,0),root);player.empty_display_size=.27
    def plate(n,r,z,h,m,bevel=.002,rot=False):
        return disk(n,(0,0,z) if rot else (cx,cy,z),r,h,m,bevel,320,player if rot else root)
    plate('Recess',1.585,.584,.021,ink,.007)
    plate('Annular shadow',1.551,.609,.033,dark,.009)
    plate('Cast alloy platter',1.558,.674,.108,nickel,.017)
    plate('Platter • centre band',1.56,.675,.069,vulcan,.004)
    plate('Top bevel',1.561,.711,.021,bright,.006)
    plate('Brass lower bead',1.559,.64,.016,gold,.004)
    # Engraved rectangular timing marks. Combined mesh keeps per-frame evaluation small.
    vs=[];fs=[]
    for row,(rad,z,num,w,h) in enumerate(((1.561,.687,169,.013,.009),(1.561,.661,132,.014,.008))):
        for i in range(num):
            a=tau*(i+.48*row)/num;k=len(vs)
            for t,dz in ((a-w,-h),(a+w,-h),(a+w,h),(a-w,h)):
                vs.append((rad*cos(t),rad*sin(t),z+dz))
            fs.append(tuple(range(k,k+4)))
    mesh('Stroboscope • two speeds',vs,fs,nickel,parent=player)
    plate('Wool felt mat',1.516,.734,.038,dark,.009)
    grooves=lacquer()
    plate('Twelve inch • pressed vinyl',1.491,.764,.024,grooves,.008,True)
    rim=mat('Dead wax • glossy','16141e',.163,.33,.22)
    def band(n,r0,r1,z,m,parent=player):
        vs=[];fs=[];N=384
        for i in range(N):
            a=tau*i/N
            for r in (r0,r1):vs.append((r*cos(a),r*sin(a),z))
            j=i*2;k=(j+2)%(N*2)
            fs.append((j,j+1,k+1,k))
        return mesh(n,vs,fs,m,parent=parent)
    band('Inner dead wax',.442,.554,.7764,rim)
    band('Lead-in',1.439,1.483,.7764,rim)
    for i,r in enumerate([.577,.719,.917,1.078,1.245,1.403]):
        band('Track separation %02d'%(i+1),r,r+.009+i%3*.002,.7764,rim)
        band('Lead-out groove',r+.013,r+.0147,.77645,rim)
    ring('Pressed lip',(cx,cy,.7746),1.478,.0026,vulcan,count=320)
    # Rotating hand-printed sunflower label: an asymmetrical field of colour,
    # two inks, a burnished foil centre and a miniature equalizer maker's mark.
    label=mat('Label • honey paper','cc8413',.615,.263)
    yellow=mat('Screen ink • marigold','ffb819',.502,.083)
    umber=mat('Screen ink • espresso','391b12',.532)
    orange=mat('Screen ink • Seville','b52f12',.53,.02)
    mint=mat('Screen ink • pine','113427',.515)
    plate('Paper stock',.473,.778,.0037,label,.0013,True)
    # A muted green half-moon and gold pinstripes recall the wall mural.
    def segment(n,r,a,b,m,z):
        fan=[(r*cos(a+(b-a)*j/112),r*sin(a+(b-a)*j/112),z) for j in range(113)]
        mesh(n,fan,[tuple(range(len(fan)))],m,parent=player)
    segment('Two-colour sleeve • evergreen',.4265,-.922,1.385,mint,.78011)
    segment('Two-colour sleeve • red',.4266,1.403,2.017,orange,.78013)
    for i in range(3):
        ring('Studio arc',(.053,.052,.78054),.238+i*.025,.0064,
             [cream,ochre,coral][i],player,48,-.83,1.04)
    for r,d,m in [(.458,.004,umber),(.449,.0014,cream),(.427,.0021,umber),(.099,.0022,brass),(.089,.001,cream)]:
        ring('Hot-stamped edge',(0,0,.78015),r,d,m,player)
    ticks('Pressing marks',(0,0,.7802),.433,.003,.007,0,cream,100,0,tau,player)
    def leaf(n,x,y,z,a,length,width,m,parent=player,bend=0):
        vs=[]
        for side in (1,-1):
            for j in range(13):
                t=(j if side>0 else 12-j)/12;u=length*t
                v=width*(sin(t*pi)**.81)*(1.2-.4*t)*side+bend*sin(t*pi)
                vs.append((x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),z))
        return mesh(n,vs[:-1][:13]+vs[14:-1],[tuple(reversed(range(24)))],m,parent=parent)
    sx,sy=-.187,.087
    tube('Stem',[(-.15,-.046,.7805),(-.11,-.105,.7805),(.013,-.233,.7805),(.162,-.342,.7805)],.0056,mint,player,soft=True)
    leaf('Long leaf',-.074,-.153,.78055,-2.7,.205,.045,mint,bend=.027)
    leaf('Short leaf',.036,-.253,.78056,.56,.168,.043,mint,bend=.014)
    for i in range(15):
        a=tau*i/15
        for layer,off in enumerate([.179,0.]):
            t=a+off;d=.064
            leaf('Petal',sx+d*cos(t),sy+d*sin(t),.78075+.00017*layer,t,
                 .129+.016*sin(17.47*i)+.009*layer,.031 if not layer else .034,
                 orange if not layer else [cream,yellow,yellow][i%3],bend=.011)
    disk('Seed head',(sx,sy,.7815),.085,.001,umber,.0002,64,player)
    for i in range(37):
        a=i*2.3999632;r=.074*sqrt(i/37)
        disk('Gold pollen',(sx+r*cos(a),sy+r*sin(a),.7822),.004,.00035,ochre,0,9,player)
    for i,l in enumerate([.043,.09,.124,.075,.041]):
        block('Studio mark • gold bar',(.189+i*.023,.048,.781),(.0145,l,.0011),cream,.0004,player)
    for i in range(6):
        a=1.765+.046*i
        disk('Raised band pin',(.357*cos(a),.357*sin(a),.7809),.005,.001,cream,0,8,player)
    disk('Spindle bushing',(cx,cy,.786),.072,.013,brass,.004)
    disk('Spindle cap',(cx,cy,.794),.06,.009,bright,.003)
    disk('Spindle',(cx,cy,.824),.033,.083,chrome,.012)
    # The pivot runs in two nested gimbals. The carrier, cartridge and lever
    # share the same local space as the arm; the pivot housing remains fixed.
    px,py=1.44,.861
    for n,z,r,h,m,b in [
        ('Mount • shadow',.598,.371,.029,dark,.009),('Cast plinth',.626,.348,.052,ink,.012),
        ('Bayonet ring',.655,.314,.027,nickel,.007),('Bearing pedestal',.721,.263,.107,ink,.015),
        ('Fine pitch lock',.776,.264,.021,gold,.006),('Lift sleeve',.819,.23,.077,vulcan,.009),
        ('Gimbal race',.868,.188,.035,bright,.012),('Pivot block',.923,.16,.104,ink,.014)]:
        disk(n,(px,py,z),r,h,m,b)
    knurl('Grip • VTA wheel',(px,py,.728),.268,.07,ink,127)
    ticks('Arm datum wheel',(px,py,.6523),.319,.007,.017,0,bright,50,0,tau)
    for a in (-.65,1.41,3.42):screw((px+.323*cos(a),py+.323*sin(a),.653),az=a+.38,r=.019)
    yaw=place('Tracking • arc',None,(px,py,.993),root)
    yaw.empty_display_size=.15
    rocker=place('Cue • lift',None,(0,0,0),yaw);rocker.empty_display_size=.12
    rod('Pivot axle',(-.204,0,0),(.204,0,0),.083,chrome,yaw,.005)
    for k in (-1,1):
        block('Trunnion',(k*.144,0,-.026),(.056,.172,.20),ink,.026,yaw)
        rod('Azimuth cap',(k*.174,0,0),(k*.211,0,0),.069,gold,yaw,.005)
        rod('Azimuth lock',(k*.207,0,0),(k*.218,0,0),.054,vulcan,yaw,.003)
        rod('Azimuth stud',(k*.217,0,0),(k*.224,0,0),.024,bright,yaw,.002)
    block('Suspension',(0,0,.004),(.217,.247,.16),vulcan,.038,rocker)
    disk('Level cap',(0,0,.094),.091,.038,nickel,.009,64,rocker)
    disk('Dust shield',(0,0,.115),.079,.009,ink,.004,64,rocker)
    screw((0,0,.121),rocker,.73,.03)
    # Local -Y follows the arm. A short offset cartridge aligns the stylus
    # tangent to the outer groove rather than pointing at the spindle.
    rod('Counterweight shaft',(0,.11,.0),(0,.631,.0),.054,bright,rocker,.006)
    for n,y,r,h,m in [
        ('Rear neck',.181,.075,.05,ink),('Indicator',.237,.138,.038,bright),
        ('Anti-skate dial',.294,.157,.078,ink),('Balance collar',.357,.162,.04,bright),
        ('Mass',.443,.168,.138,nickel),('Inset',.52,.154,.024,ink),('End cap',.557,.159,.05,bright)]:
        rod(n,(0,y-h*.5,0),(0,y+h*.5,0),r,m,rocker,.006)
    o=knurl('Counterweight • brushed edge',(0,.434,0),.170,.075,nickel,89,rocker)
    o.rotation_euler[0]=pi/2
    for i in range(32):
        a=tau*i/32
        block('Weight line',(.157*cos(a),.292,.157*sin(a)),(.002,.045 if i%4==0 else .023,.006),dash,0,rocker).rotation_euler[1]=-a
    rod('Bearing sleeve',(0,-.12,0),(0,-.251,0),.071,ink,rocker,.007)
    for y in [-.135,-.212,-.244]:rod('Ferrule',(0,y-.008,0),(0,y+.008,0),.072,bright,rocker,.002)
    tube('Tonearm • swan neck',[(0,-.246,.0),(.052,-.52,.001),(.179,-.92,.001),(.208,-1.282,-.001),(.056,-1.613,-.002)],.047,chrome,rocker,soft=True)
    tube('Signal cable',[(.024,-.227,-.039),(.078,-.531,-.032),(.207,-.92,-.036),(.235,-1.281,-.03),(.079,-1.62,-.031)],.012,dark,rocker,soft=True)
    head=place('Headshell',None,(.067,-1.583,0),rocker);head.empty_display_size=.083;head.rotation_euler.z=-.48
    for y,h,r,m in [(0,.091,.058,chrome),(-.062,.065,.071,ink),(-.094,.012,.074,gold),(-.114,.032,.066,nickel)]:
        rod('Socket',(0,y+h/2,0),(0,y-h/2,0),r,m,head,.003)
    # Thin wires tuck underneath a magnesium cradle.
    for i,m in enumerate((red,dash,teal)):
        x=(i-1)*.031
        tube('Braid',[(x,-.094,-.036),(x*1.24,-.117,-.083),(x,-.165,-.097),(x,-.2,-.078)],.008,m,head,soft=True)
    block('Headshell • anodized black',(0,-.222,-.012),(.178,.229,.063),ink,.017,head)
    block('Headshell • satin drawn top',(0,-.235,.0185),(.159,.212,.015),bright,.007,head)
    for k in [-1,1]:
        x=.045*k
        block('Cartridge slot',(x,-.246,.0265),(.033,.134,.0045),ink,.002,head)
        screw((x,-.238,.030),head,.893*k,.021)
    block('Alignment arrow',(0,-.313,.027),(.009,.049,.002),red,.0007,head)
    block('Audiophile cartridge',(0,-.253,-.081),(.144,.158,.084),vulcan,.014,head)
    block('Stylus assembly',(0,-.278,-.129),(.138,.101,.058),red,.012,head)
    block('Maker’s badge',(0,-.329,-.125),(.064,.0021,.018),ochre,.001,head)
    block('Generator shield',(0,-.266,-.161),(.086,.051,.021),brass,.007,head)
    tube('Diamond cantilever',[(0,-.257,-.167),(0,-.295,-.181),(0,-.313,-.201)],.006,bright,head)
    rod('Diamond', (0,-.313,-.199),(0,-.313,-.2166),.0048,cream,head,.001)
    tube('Finger lift',[(.066,-.193,-.012),(.112,-.187,.004),(.148,-.199,.037),(.213,-.249,.077)],.013,bright,head,soft=True)
    block('Finger lift grip',(.214,-.249,.077),(.062,.031,.024),bright,.01,head,-.653)
    for j in range(4):
        block('Grip knurl',(.198+.009*j,-.237-.007*j,.089),(.002,.022,.002),brass,.0008,head,-.653)
    # Arm rest, cueing lever and elastomer pad to the right of the platter.
    disk('Cue seat',(1.557,-.015,.601),.115,.035,ink,.009)
    disk('Cue pedestal',(1.557,-.015,.734),.045,.245,nickel,.008)
    disk('Rest lock',(1.557,-.015,.831),.066,.053,ink,.007)
    tube('U shaped clamp',[(1.478,-.015,.995),(1.478,-.015,.887),(1.557,-.015,.86),(1.623,-.015,.907),(1.623,-.015,.984)],.018,vulcan,soft=True)
    tube('Cue lever',[(1.604,.627,.795),(1.655,.561,.799),(1.687,.422,.885),(1.693,.334,.927)],.014,bright,soft=True)
    rod('Cue grip',(1.688,.351,.919),(1.699,.235,.953),.027,ink,root,.009)
    # Small dial and stepped speed control on a recessed panel of smoked metal.
    controls=place('Fascia  •  lower deck',None,(.104,-.017,0),root)
    before=len(deck.objects)
    block('Control recess',(1.632,-1.033,.585),(.774,1.123,.026),vulcan,.012)
    block('Control fascia',(1.632,-1.033,.601),(.741,1.092,.014),ink,.006)
    for x,y in [(1.322,-.55),(1.943,-.55),(1.322,-1.51),(1.943,-1.51)]:screw((x,y,.61),root,.7,.016)
    def knob(x,y,r,az):
        disk('Rotary seat',(x,y,.624),r*1.12,.038,dark,.011)
        disk('Dial trim',(x,y,.641),r*1.083,.021,gold,.005)
        disk('Fluted wheel',(x,y,.709),r,.131,nickel,.012)
        knurl('Diamond knurl',(x,y,.705),r+.004,.088,bright,92)
        disk('Dial • top bevel',(x,y,.77),r,.018,bright,.007)
        disk('Dial • satin aluminium',(x,y,.779),r*.887,.006,nickel,.0025)
        ring('Dial trim',(x,y,.782),r*.835,.0017,bright,count=96)
        block('Dial indicator',(x+r*.714*cos(az),y+r*.714*sin(az),.7827),(r*.50,.012,.002),dark,.0009,root,az)
    knob(1.641,-1.235,.196,2.11)
    ticks('Volume scale',(1.641,-1.235,.609),.229,.006,.023,0,dash,41,-.72,3.94)
    knob(1.484,-.759,.103,2.37)
    for a in [1.023,2.37]:disk('Speed detent',(1.484+.151*cos(a),-.759+.151*sin(a),.61),.015,.003,dash,.001)
    for p in [(1.793,-.768)]:
        x,y=p
        disk('Lamp ferrule',(x,y,.621),.073,.024,gold,.007)
        disk('Lamp ring',(x,y,.635),.058,.019,dark,.005)
        disk('Lamp • amber glass',(x,y,.65),.046,.026,glow,.012)
        disk('Lamp reflection',(x,y,.661),.029,.011,wick,.005)
    for o in list(deck.objects)[before:]:
        if o.parent==root:o.parent=controls
    # The strobe light sits in a protective brushed collar.
    disk('Strobe ring',(-1.83,-1.295,.602),.144,.042,ink,.01)
    disk('Strobe housing',(-1.83,-1.295,.654),.122,.094,nickel,.013)
    disk('Strobe window',(-1.83,-1.295,.703),.105,.019,glow,.005)
    disk('Strobe cap',(-1.83,-1.295,.726),.122,.041,ink,.01)
    ring('Strobe ring',(-1.83,-1.295,.747),.082,.0028,gold,count=72)
    disk('Pilot lens',(-1.83,-1.295,.748),.028,.009,glow,.004,48)
    disk('Pilot reflection',(-1.831,-1.296,.752),.017,.006,wick,.003,36)
    # Small props catch highlights just beyond the focal plane.
    block('Backdrop',(0,4.78,2.2),(22,.2,5.1),table,.01)
    for i in range(54):
        x=-7+.337*i
        block('Listening room slat',(x,4.591,2.1),(.287,.097,4.45),walnut,.021)
    for x in (-1.62,1.641):
        block('Dust cover hinge',(x,1.71,.593),(.32,.14,.093),ink,.019)
        rod('Hinge shaft',(x-.15,1.744,.647),(x+.15,1.744,.647),.051,nickel,root,.009)
    tube('Power lead',[(1.583,1.735,.284),(1.764,1.99,.114),(2.097,2.018,.03),(2.387,2.192,.027),(2.19,2.841,.025),(1.49,3.794,.025),(1.527,4.654,.027)],.023,dark,soft=True)
    # A pair of green-glazed leaves and three small sunflowers carry the same
    # motif from the record jacket into the unfocused back of the room.
    leaf_glaze=mat('Celadon • bottle','276356',.295,.075,.381)
    leaf_dark=mat('Sage foliage','22513b',.456)
    petal_light=mat('Marigold yellow','ffc13d',.495,.029)
    petal_dark=mat('Marigold ochre','e3851c',.54)
    vase=place('Studio flowers',None,(.026,2.731,.001),root)
    lathe('Celadon bud vase',(0,0,0),[(.162,0),(.19,.024),(.202,.088),(.222,.237),(.199,.328),
          (.158,.405),(.108,.47),(.106,.573),(.123,.58),(.126,.614),(.116,.62)],leaf_glaze,80,vase)
    disk('Neck • interior',(0,0,.6205),.095,.003,dark,.001,48,vase)
    ring('Gilded lip',(0,0,.619),.111,.005,gold,vase,80)
    for i,(x,y,h,size,tilt) in enumerate([(-.226,.041,1.079,.941,.208),(.009,.019,1.369,1.061,.14),(.239,-.098,1.205,.884,.182)]):
        pts=[(.012*i,0,.554),(.033*(i-1),0,.725),(.806*x,y*.625,h-.135),(x,y,h)]
        tube('Sunflower • stem',pts,.017,leaf_dark,vase,soft=True)
        fl=place('Sunflower • head',None,(x,y,h),vase)
        fl.rotation_euler=(pi/2-tilt,.115*(i-1),.256*(i-1)-.12);fl.scale=(size,)*3
        for j in range(15):
            t=tau*j/15;u=t+.13
            leaf('Petal',.044*cos(t),.044*sin(t),0,t,.129+.012*cos(j*71.5),.037,petal_light if j%3 else petal_dark,fl,.008)
            leaf('Petal',.039*cos(u),.039*sin(u),-.016,u,.121,.041,petal_dark,fl,-.004)
        disk('Flower centre',(0,0,.006),.075,.05,umber,.024,48,fl)
        for j in range(12):
            a=tau*j/12
            disk('Anther',(.057*cos(a),.057*sin(a),.031),.006,.007,brass,.002,8,fl)
        l=place('Stem leaf',None,(x*.48,y*.5,.807+.092*i),vase)
        l.rotation_euler=(pi*.27,.27 if i==0 else -.24,.216*(i-1))
        leaf('Leaf',0,0,0,(pi-.25) if i==0 else .4,.237,.08,leaf_dark,l,.024)
    # A paper sleeve of the same album is tucked beyond the player.
    cover=place('Gatefold',None,(-2.666,1.924,.012),root);cover.rotation_euler.z=.30
    block('Sleeve • pine linen',(0,0,.012),(3.07,3.07,.045),mint,.018,cover)
    for i,(r,m) in enumerate([(1.22,cream),(1.03,coral),(.84,ochre),(.65,umber)]):
        disk('Printed arc',(0,0,.038+.002*i),r,.002,m,0,128,cover)
    disk('Sleeve centre',(0,0,.048),.16,.004,dash,.001,64,cover)
    # Lamp in the background, with a small pleated silk shade.
    lx,ly=4.981,2.963
    disk('Lamp foot',(lx,ly,.069),.435,.131,brass,.044)
    disk('Lamp foot • bevel',(lx,ly,.129),.38,.069,gold,.023)
    disk('Lamp neck',(lx,ly,.761),.039,1.243,gold,.006)
    silk=mat('Linen shade','ffd392',.75,0,.0,.772)
    pts=[];fs=[]
    for i in range(104):
        a=tau*i/104
        for z,r in [(1.126,.723),(1.876,.443)]:
            q=r+.041*(i%2);pts.append((q*cos(a),q*sin(a),z))
        j=2*i;k=(j+2)%208;fs.append((j,k,k+1,j+1))
    mesh('Pleated linen',pts,fs,silk,(lx,ly,0))
    for z,r in ((1.126,.745),(1.876,.465)):
        ring('Shade piping',(lx,ly,z),r,.017,dash,count=112)
    block('Walnut return wall',(6.285,1.92,2.18),(.124,7.77,5.057),table,.013)
    # A black flag physically isolates this insert from the distant band.
    # This stays reliable when Cycles refits the BVH for the moving cartridge.
    block('Stage-left flag',(-6.142,-.569,3.47),(.081,11.14,7.29),dark,.017)
    # Amber, blue grey fill and two strip boxes contour the piano black surface.
    def light(n,pos,power,color,size,height=None,target=(0,0,.572),point=False):
        a=bpy.data.lights.new('Deck  /  '+n,'POINT' if point else 'AREA')
        a.color=color;a.energy=power;a.use_custom_distance=True;a.cutoff_distance=10
        if point:a.shadow_soft_size=size
        else:
            a.shape='RECTANGLE';a.size=size;a.size_y=height or size
            a.spread=radians(105)
        o=place(n,a,pos,root)
        if not point:o.rotation_euler=(Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
        return o
    light('Window • silk',(-3.59,-.68,5.7),237,(1,.747,.53),3.2,2.55)
    light('Vertical soft strip',(1.24,3.66,3.89),31,(1,.8,.57),.751,3.446)
    light('Arm edge',(2.865,.74,3.89),77,(1,.613,.358),.73,2.66)
    light('Sky',(1.207,-2.8,3.88),44,(.584,.866,1),2.2,2.83)
    light('Flower edge',(-.717,2.966,2.991),17,(1,.651,.268),1.133,1.133,(.0,2.81,.988))
    light('Lamp • pool',(lx,ly,1.286),39,(1,.433,.145),.285,point=True)
    light('Indicator',(1.897,-.785,.698),.084,(1,.209,.023),.036,point=True)
    light('Speed reference',(-1.846,-1.271,.722),.196,(1,.19,.018),.054,point=True)

    # Small physical cue and run-out. Before the cut the needle settles on the
    # lead-in. At the end the arm lifts clear and only then does the motor coast.
    def key(o,prop,i,val,frame):
        getattr(o,prop)[i]=val;o.keyframe_insert(data_path=prop,index=i,frame=frame)
    for f,y in [(1,-.354),(30,-.361),(119,-.377),(3650,-.828),(3738,-.84),(3756,-.84),(3799,-.059),(3817,-.059)]:
        key(yaw,'rotation_euler',2,y,f)
    for f,q in [(1,-.064),(22,-.0023),(29,0),(3735,0),(3756,-.062),(3799,-.061),(3814,.073),(3817,.073)]:
        key(rocker,'rotation_euler',0,q,f)
    spin=-tau*(100/3)/(25*60)
    for f in (1,3756):
        key(player,'rotation_euler',2,spin*(f-1),f)
    for f in range(3757,3818):
        u=(f-3756)/61
        key(player,'rotation_euler',2,spin*(3755+61*(u-u**3+.5*u**4)),f)
    for fc in player.animation_data.action.fcurves:
        for k in fc.keyframe_points:k.interpolation='LINEAR'
    cam_data=bpy.data.cameras.new('Deck insert  •  64mm')
    cam=place('A / B   •   Listening room insert',cam_data)
    cam.rotation_mode='QUATERNION'
    cam_data.type='PERSP';cam_data.sensor_width=36;cam_data.sensor_fit='HORIZONTAL'
    cam_data.lens=64;cam_data.clip_start=.04;cam_data.clip_end=125
    cam_data.dof.use_dof=True;cam_data.dof.aperture_fstop=.72
    cam_data.dof.aperture_blades=9;cam_data.dof.aperture_ratio=1
    def shot(frame,eye,at,point):
        eye=Vector(eye);aim=(Vector(at)-eye).normalized()
        cam.location=eye+Vector((40,0,0));cam.rotation_quaternion=aim.to_track_quat('-Z','Y')
        cam.keyframe_insert(data_path='location',frame=frame);cam.keyframe_insert(data_path='rotation_quaternion',frame=frame)
        cam_data.dof.focus_distance=(Vector(point)-eye).dot(aim)
        cam_data.keyframe_insert(data_path='dof.focus_distance',frame=frame)
    def travel(first,last,src,dst):
        for frame in range(first,last+1):
            u=(frame-first)/(last-first)
            k=.47*u+.53*u*u*(3-2*u)
            verts=[Vector(a).lerp(Vector(b),k) for a,b in zip(src,dst)]
            shot(frame,*verts)
    travel(1,119,((-1.408,-5.49,4.752),(-.411,-.439,.595),(.122,-.462,.799)),
            ((-1.169,-4.827,4.158),(-.297,-.41,.621),(.146,-.48,.807)))
    travel(3650,3817,((.244,-7.627,5.234),(1.307,.732,1.127),(-.239,-.217,.789)),
            ((-.173,-9.704,5.808),(1.601,.859,1.109),(-.2,-.053,.789)))
    for o in [cam,cam_data]:
        for fc in o.animation_data.action.fcurves:
            for k in fc.keyframe_points:k.interpolation='LINEAR'
    return cam

if __name__=='__main__':
    import os,sys,tempfile,time
    from pathlib import Path
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    from render_frames import profile,gpu,quieter
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene;s.world=bpy.data.worlds.new('Reference world')
    s.world.use_nodes=True;bg=s.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.123,.131,.192,1);bg.inputs[1].default_value=.32
    s.frame_start=1;s.frame_end=3817;s.render.fps=25
    path=Path(tempfile.gettempdir())/'br-vinyl-rt'/'deck';path.mkdir(parents=True,exist_ok=True)
    gpu();profile(s,int(os.getenv('DECK_WIDTH','960')),int(os.getenv('DECK_QUALITY','15')))
    s.render.use_motion_blur=True;s.render.motion_blur_shutter=.32
    s.camera=build(s)
    for f in [int(v) for v in sys.argv[1:]] or [1,119,3650,3817]:
        s.frame_set(f);t=time.time()
        s.render.filepath=str(path/(os.getenv('DECK_SUFFIX','a')+'-%04d.png'%f))
        with quieter():bpy.ops.render.render(write_still=True)
        print('Plate',f,round(time.time()-t,2),s.render.filepath,flush=True)
