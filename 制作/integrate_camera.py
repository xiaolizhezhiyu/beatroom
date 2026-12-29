"""Apply the live director and continuous lighting to the game sources in memory."""
from pathlib import Path
src=Path(__file__).resolve().parent

def integrate(s,m):
    def part(name):return (src/name).read_text('utf-8-sig').rstrip()+'\n'
    def span(text,start,end,replacement):
        a=text.index(start);b=text.index(end,a+len(start))
        return text[:a]+replacement+text[b:]
    def once(text,old,new):
        if text.count(old)!=1:raise RuntimeError(f'camera: anchor count {text.count(old)} for {old}')
        return text.replace(old,new,1)
    if 'const cameraScript=[' in m:return s,m
    m=span(m,'function planShow(){','function caption(',part('director.part'))
    m=once(m,'  const pulse=Math.exp(-5*(beats-Math.floor(beats)));','  const pulse=.5+.5*Math.cos(beats*Math.PI*2);')
    s=s.replace('look=[0,0,0,0],shotTime=0','look=[0,0,0,0,0],shotTime=0')
    s=span(s,'  const composition={','  const pin=new T.PointLight(','''  const shotGain=new Float64Array(12),shotTravel=new Float64Array(12),fadeColor=new T.Color();
''')
    s=span(s,'      const onWalk=poses[0],elapsed=', '      const vertical=2*depth',part('lens.part'))
    s=span(s,'        const beat=i===index?pulse:', '        a.dust.rotation.y=', '''        // Secondary movement follows a gentle two-beat cycle. Lighting is deliberately much slower.
        const beat=i===index?.46+.39*Math.cos(beatPos*PI-.23):.18;
        const marks=i===index?poses:[homePose(i,0,0),homePose(i,1,0)];
        const wash=.50+.32*Math.sin(moment*.418+i*.6)+.16*Math.sin(moment*.19+.4);
        a.spill.position.set(marks[0].x,.054,marks[0].z);
        a.spill.material.opacity=.32+.047*wash;
        a.halos.forEach((n,k)=>n.material.opacity=.54+.050*wash+.037*Math.sin(moment*.61+k));
        const live=i===index&&playhead>=0;
        a.backdrop.color.setScalar(.65+.22*center-.19*zoom+.022*wash);
        a.fill.color.setHex([0xffdfc9,0xbfdfff,0xffcf9f][i]);
        a.rim.intensity=15+center*21+wash*3.1;
        a.fill.intensity=4.6+center*7.1+wash*.84;
''')
    s=span(s,'          f.g.rotation.z=-.138*', '        a.actors.forEach(','''          f.g.rotation.z=-.13*(j-3)+Math.sin(moment*.32+j*1.9)*.153;
          f.g.rotation.x=-.34+.094*Math.sin(moment*.3+j);
          f.beam.material.uniforms.strength.value=.132+.017*wash;
          f.shine.material.opacity=.749+.064*wash
        });
''')
    s=span(s,'      // Cut to the on-stage', '      const order=[1,2,0,3]', '''      renderer.render(world,camera);
''')
    s=once(s,'return j===0&&inSight?[-500,-500,1]:[x,y,Math.max(13,Math.abs((1+v.x)*width*.5-x))]','return [x,y,Math.max(13,Math.abs((1+v.x)*width*.5-x))]')
    s=once(s,'  const world=new T.Scene(), camera=new T.PerspectiveCamera(43,1,.1,70);','  const world=new T.Scene(), camera=new T.PerspectiveCamera(43,1,.20,84);')
    s=once(s,'key.shadow.mapSize.set(1536,1536);','key.shadow.mapSize.set(2048,2048);')
    return s,m
