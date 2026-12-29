from pathlib import Path
p=Path(__file__).parent/'masque.py'
bak=p.with_name('first_fit.py')
if not bak.exists():bak.write_text(p.read_text('utf-8-sig'),'utf8')
s=bak.read_text('utf8')
def swap(a,b,new):
    global s
    i=s.index(a);j=s.index(b,i+1);s=s[:i]+new+s[j:]
s=s.replace('ex=[.235,.231,.201,.229,.229][slot];ey=.121 if lead else .093','ex=.213;ey=.063')
s=s.replace('0xdc1825','0xf30d1b').replace('0xffedcc,0xe9e1cf,0xf6eada,0xefe3cb','0xf4e9d4,0xeae4d5,0xf8eddd,0xf4e6cf')
swap('    w=[.579','    def surface',"""    def smooth(q):
        q=min(1,max(0,q));return q*q*(3-2*q)
    def face(x,y):
        # The crown, brow, malar plane and flaring bill form one continuous moulding.
        X=abs(x);v=(y-.194)/.522
        z=.077+.48*sqrt(max(.010,1-.886*(x/.533)**2-.90*max(v,0)**2))
        z-=.035*smooth((.04-y)/.27)
        z+=.064*exp(-((y-.163-.39*(X-.195))/.088)**2-((X-.221)/.233)**4)
        z+=.043*exp(-(x/.095)**2-((y-.048)/.233)**2)
        z-=.018*exp(-((X-.202)/.175)**2-((y-.061)/.074)**2)
        z+=.032*exp(-((X-.335)/.101)**2-((y+.056)/.133)**2)
        # Swept central keel and concave, rolled corners. Ramp steepens down the bridge.
        t=max(0,(.106-y)/.414)
        lift=1-smooth((X-.219-.115*t)/(.152+.006*t))
        z+=.302*t**1.88*lift
        return z
""")
swap('        outer=[','        data=[]',"""        outer=[]
        def arc(a,b,c,d,num):
            for u in np.linspace(0,1,num,endpoint=False):
                outer.append((1-u)**3*V(a)+3*u*(1-u)**2*V(b)+3*u**2*(1-u)*V(c)+u**3*V(d))
        arc((0,-.301),(.129,-.294),(.248,-.367),(.331,-.397),21)
        arc((.331,-.397),(.406,-.417),(.379,-.304),(.398,-.247),9)
        arc((.398,-.247),(.431,-.174),(.499,-.165),(.493,-.041),12)
        arc((.493,-.041),(.484,.048),(.555,.14),(.519,.321),16)
        arc((.519,.321),(.497,.586),(.317,.711),(0,.711),31)
        edgepath=outer[:]+[(0,.711)]
        outer.extend([(0,y) for y in np.linspace(.711,-.301,42)[:-1]])
""")
swap('            a=atan2((Y-ey','            data.append',"""            a=atan2((Y-ey-.37*(X-ex))/.075,(X-ex)/.157)
            ix=ex+.159*cos(a)
            iy=ey+.078*sin(a)*(.73+.27*abs(sin(a)))+.368*(ix-ex)
""")
s=s.replace('(.03,.005,blend(lacquer,tip,.22))','(.03,.002,blend(lacquer,tip,.07))').replace('np.linspace(.055,.94,23)','np.linspace(.046,.94,35)').replace('if j<=29','if j<=42')
swap('        for x,y,r in [','        # Pinstriped',"""        for x,y,r in [(.069,.568,.015),(.102,.419,.018),(.073,.264,.021),(.061,-.088,.016),(.144,-.165,.016),(.063,-.226,.019),(.277,-.275,.014)]:
            mark(x,y,r)
        mark(.464,.174,.015,True);mark(.443,-.022,.013,True)
""")
swap('        paintline([(.337','        if slot in (1,2):',"""        paintline([(.312,.592),(.209,.441),(.201,.292),(.175,.139)],.0075,0x400e16 if lead else 0x41322b)
        paintline([(.248,.001),(.249,-.11),(.257,-.162),(.365,-.252)],.007,0x620e17 if lead else 0x4b382e)
        paintline([(.226,-.108),(.241,-.183),(.266,-.195),(.316,-.24)],.0026,edge)
        for yy in [.179,-.024]:
            a=surface(S*.466,yy,-.017)
            trim.curve([a,(S*.562,yy+.027,.131),(S*.539,.14,-.241),(S*.35,.138,-.351)],.033,0x19161c,22,10)
        trim.cable([surface(S*x,y,-.023) for x,y in edgepath],.012,0x52111b if lead else 0x4b3a32,10)
        if slot in (1,2):
""".rstrip().replace('        if slot in (1,2):',''))
s=s.replace('(.555,.225,.09,ink),(.619,.198,.061,0x493c40),(.657,.181,.039,accent),(.682,.16,.029,0x23212e),(.709,.098,.012,0x433842)','(.493,.184,.074,ink),(.543,.171,.043,0x493c40),(.574,.151,.028,accent),(.599,.139,.028,0x23212e),(.622,.092,.011,0x433842)').replace('S*.704','S*.616').replace('S*.724','S*.637')
swap('            trim.orb((S*.57','    # Drawn-back hair',"""            trim.orb((S*.5,.018,-.017),(.052,.103,.102),dark)
            metal.orb((S*.522,.016,.002),(.037,.066,.063),gold)
            trim.orb((S*.54,.017,.006),(.028,.056,.053),ink)
            trim.curve([(S*.532,.01,-.052),(S*.58,-.187,-.06),(S*.422,-.34,-.32),(S*.25,-.443,-.28)],.011,ink)
            metal.cable([(S*(.52+.04*cos(t)),-.112+.062*sin(t),.024) for t in np.arange(24)*tau/24],.009,gold,9,True)
    # Lower rim and dark felt lining under the overhanging duck bill.
    points=[surface(x,.0-.301-.098*(abs(x)/.337)**1.84,-.022) for x in np.linspace(-.335,.335,65)]
    bill.cable(points,.012,0x97101b if lead else 0xb49c80,10)
    pivot=V([0,-.306,.401])
    jaw.orb((0,-.031,.152),(.226,.053,.193),0x36141a,44,16)
    jaw.orb((0,-.021,.181),(.177,.031,.16),0x652329,36,14)
    jaw.orb((0,-.045,.16),(.238,.054,.177),0x54131c if lead else 0x684138,40,15)
    trim.orb((0,-.282,.383),(.262,.115,.181),0x1c1116,36,16)
""")
swap('    coif.orb((0,.09','    for obj,name,rough',"""    coif.orb((0,.109,-.062),(.498,.545,.495),hair,56,32)
    for i in range(27):
        a=(i/26-.5)*3.84;x=sin(a);z=-cos(a)
        end=[-.194,-.636,-.286,-.282,-.496][slot]+.061*sin(7*i)
        depth=.41+.021*sin(i*3.7)
        rad=[.045,.060,.047,.044,.060][slot]
        pts=[]
        for j,t in enumerate(np.linspace(0,1,23)):
            phase=1.34+6.7*i+13.3*t
            y=.429+(.165*sin(t*pi) if slot==0 else .058*sin(t*pi))+(end-.429)*t
            width=.386+.131*sin(pi*t)**.68
            dx=.017*sin(phase) if slot in (1,4) else .004*cos(phase)
            pts.append((width*x+dx,y,(depth+.094*sin(t*pi))*z-.071+.014*cos(phase)))
        coif.cable(pts,lambda t:rad*(.49+.53*sin(pi*t)**.45),blend(hair,0x5d453d,.047+.044*cos(i*5.3)),10)
        if slot in (1,4) and i in [0,3,11,18,25]:
            a,b=V(pts[-6]),V(pts[-5]);metal.cable([a,b],rad*.995,gold,12)
    if slot in (1,2):
        trim.cable([(.529*cos(t),.088+.548*sin(t),-.169) for t in np.linspace(0,pi,49)],.035,ink,12)
        metal.cable([(.539*cos(t),.088+.563*sin(t),-.169) for t in np.linspace(0,pi,49)],.007,accent,9)
    if slot==3:
        coif.orb((0,.416,-.214),(.47,.254,.387),0x1a1e29,44,24)
        coif.cable([(.472*cos(a),.421+.06*cos(a),-.197+.389*sin(a)) for a in np.arange(64)*tau/64],.038,0x151822,12,True)
    if slot==4:
        for i in range(4):
            coif.orb((.033*sin(i),.546+.024*cos(i),-.391),(.21,.204,.216),hair,24,15)
""")
s=s.replace('(.993,-.047,dark)','(.993,-.047,dark)')
p.write_text(s,'utf8')

