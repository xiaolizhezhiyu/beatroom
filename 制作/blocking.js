// Floor marks are in stage metres. All cue times are relative to the song, not browser time.
function makeBlocking(){
  const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)},mix=(a,b,x)=>a+(b-a)*x;
  // [arrival, x, z, facing, wait until, sitting]. A foot remains fixed throughout its support phase.
  const lead=[
    [[0,.9,.32,-.28,.6],[3.23,-.34,1.72,-.06,6.22],[8.91,.7,1.43,.48,12.28],[16.24,1.20,.68,.88,18.05],
     [22.0,.17,2.02,-.18,26.18],[29.36,1.98,1.31,.95,32.43],[36.48,.25,2.04,-.25,39.5],
     [43.1,-.52,1.65,-.95,45.63],[48.51,-1.93,1.38,-1.17,49.28],[51.58,-.86,2.04,.36,53.69],
     [56.71,1.04,1.64,.55,60.12],[63.58,-.43,2.14,-.43,65.31],[69.71,1.77,1.41,.72,72.48],
     [75.91,.36,1.4,0,81.36],[85.12,-1.71,1.37,-.91,86.45],[89.66,-.28,1.92,.15,91.85],
     [95.83,1.48,1.09,1.21,98.21],[103.23,-.08,1.32,-.34,106.21],[110.25,-1.96,1.39,-1.12,112.24],
     [115.88,.02,1.82,.1,118.67],[122.5,1.83,1.18,.85,125.36],[129.58,-.32,2.07,-.27,132.77],
     [136.18,.8,1.28,.35,138.34],[142.26,-1.61,1.44,-.91,143.55],[147.1,.84,1.92,.28,149.24],[153.67,.8,.04,2.81,156]],
    [[0,-1.93,1.58,.57,2.31],[5.19,-.35,2.03,.38,9.41],[13.87,1.95,1.77,.9,16.4],[19.42,1.47,1.01,-.13,21.5],
     [22.91,1.47,1.01,-.13,34.8,1],[36.16,1.47,1.01,-.13,36.6],[40.24,-.49,2.02,-.66,42.76],[46.32,1.47,1.01,-.13,46.94],
     [48.52,1.47,1.01,-.13,70.45,1],[71.48,1.47,1.01,-.13,71.92],[75.45,-.21,1.94,-.31,79.38],
     [84.37,1.47,1.01,-.13,85.01],[86.22,1.47,1.01,-.13,107.6,1],
     [109.04,1.47,1.01,-.13,109.6],[114.08,-1.47,1.91,-.65,116.41],[121.44,1.85,2.07,.58,124.66],[128.79,.25,1.4,-.38,130.19],[132.87,-1.44,1.47,-1.18,134]],
    [[0,1.47,1.01,-.13,7.43,1],[8.81,1.47,1.01,-.13,9.15],[12.18,.06,1.79,-.36,14.26],[17.23,1.47,1.01,-.13,17.61],
     [18.56,1.47,1.01,-.13,22.62,1],[24.05,1.47,1.01,-.13,24.32],[27.56,-.58,2.07,-.4,31.31],
     [34.52,-1.91,1.43,-1.04,35.36],[40.19,.82,2.18,.19,44.95],[48.86,2.01,1.86,.64,51.33],
     [55.71,-.74,1.77,-.39,58.04],[61.39,-1.86,1.16,-1.12,63.26],[67.15,.44,2.05,.38,70.42],
     [74.65,1.8,1.82,.71,77.1],[82.11,-1.55,1.36,-.9,84.72],[88.17,.16,2.23,.03,92.71],
     [96.83,2.04,1.74,.97,98.88],[103.18,-.16,1.78,-.2,108.33],[111.48,-1.71,1.41,-.86,113.51],
     [117.24,.16,2.1,.05,121.33],[125.04,2.23,1.91,1,127.49],[131.86,-.64,1.57,-.61,134.36],
     [138.1,.24,1.48,.27,139.43],[142.89,.12,.53,2.51,145.18],[147.41,.24,.04,3.14,155]]
  ];
  const bass=lead.map((_,i)=>[[0,-3.57,.1,.28,4],[6.8,-3.16,.94,.48,10.8],[14.3,-3.91,.26,.35,20],
    [23.6,-3.04,.31,.49,29],[33.1,-3.84,1.2,.23,38],[42.38,-3.59,.22,.53,46],[48.6,-3.65,.51,.92,50],
    [53.23,-3.03,1.18,.44,58],[62.1,-3.89,.16,.32,69],[73.17,-3.09,.67,.63,79],[82.82,-3.52,.21,.71,86],
    [90.16,-3.27,1.34,.15,96],[100.21,-3.87,.39,.39,106],[110.89,-3.56,.25,.83,113.15],[117.3,-3.12,.93,.22,124],[128.21,-3.87,.37,.44,136],[140.32,-3.29,.58,.69,157]]);
  const gestureSets=[
    [[0,4,'low'],[4,7,'open'],[13,16,'chest'],[20,25,'reach'],[28,31,'open'],[36,39,'reach'],[46.3,48.35,'cue'],[48.44,49.6,'bow'],[49.68,51.12,'reach'],[51.18,52.28,'point'],[52.29,53.52,'up'],[53.58,54.61,'punch'],[54.66,55.74,'chest'],[59,64,'bow'],[66,71.1,'reach'],[73,78,'open'],[88,91,'point'],[92,96,'bow'],[102,105,'up'],[110,113,'cue'],[122,126,'point'],[130,134,'punch'],[142,146,'open'],[148,153,'bow']],
    [[0,7,'bow'],[7,13,'open'],[15,20,'cue'],[25,32,'chest'],[36,39,'point'],[48,52.45,'low'],[52.48,53.92,'point'],[54,55.16,'reach'],[55.21,56.54,'up'],[56.58,57.42,'bow'],[57.48,58.63,'point'],[58.66,60.73,'reach'],[60.78,62.42,'bow'],[64,68,'bow'],[71,76,'open'],[83,89,'point'],[97,101,'bow'],[107,113,'punch'],[116,120,'reach'],[123,126,'up'],[128,131,'open']],
    [[0,5,'bow'],[6,9,'low'],[12,17,'open'],[18,23,'bow'],[24,29,'reach'],[30,34,'up'],[40,44,'point'],[48,51,'open'],[57,60,'bow'],[64,68,'punch'],[76,81,'cue'],[84,90,'reach'],[98,104,'bow'],[106,110,'up'],[110,115,'point'],[121,124,'punch'],[130,136,'bow'],[138,145,'low']]
  ];
  if(LIVE_POSE.walk?.length){
    // Reserve a little depth for the opening bow. Bring the third planted
    // mark within reach of the stand, before building both footprints.
    lead[0]=LIVE_POSE.walk.map(mark=>{
      const [t,x,z,...rest]=mark;
      if(t===0)return [t,x,z-.115,...rest];
      if(t===9.14)return [t,x-.157,z+.226,...rest];
      return mark
    })
  }
  // Changes of depth in a handheld close-up do not imply another step on stage.
  lead[1]=[[0,.12,1.8,-.14,4],[6.1,-.21,1.61,-.22,10.1],[14.8,.15,.44,.35,15.32],[18.77,.98,.24,.86,20],[25,.21,1.62,-.33,29.26],[32.7,.17,1.39,.02,108.32,1],[110.84,.18,1.36,.04,112],[114.87,1.24,1.29,.61,116.44],[121.14,.02,1.86,-.18,124],[128.4,-.71,1.84,-.43,130],[132.74,.18,1.2,.46,134]];
  lead[2]=[[0,.11,1.4,.03,22.56,1],[24.43,.11,1.4,.09,25.01],[28.05,.36,1.74,.21,31.9],[36.03,-.84,1.64,-.41,39.56],[45.73,.17,1.28,.05,49],[54.13,.87,1.58,.42,56.33],[60.72,.19,1.91,-.23,62.26],[68.32,-.48,1.39,-.46,72.68],[79.31,.38,1.41,.35,85.4],[90.77,-.61,1.26,-.43,92.3],[97.6,.01,1.45,.04,109.9],[114.54,-.44,1.93,-.38,116.8],[122.7,.62,1.46,.29,124.4],[128.66,-.35,1.87,-.42,130.97],[136.22,.11,1.11,.28,137.65],[140.51,1.38,1.05,2.67,140.79],[142.28,1.47,1.01,-.13,143.15],[144.1,1.47,1.01,-.13,155,1]];
  for(let j=0;j<3;j++){
    const song=TRACKS[j],g=LIVE_POSE.cues.filter(a=>a[0]>=song.start&&a[0]<song.end).map(([a,b,n])=>[a-song.start,b-song.start,n]);
    if(g.length)gestureSets[j]=g
  }
  const footprints=new WeakMap();
  function pose(song,time,who,scale){
    const marks=who===0?lead[song]:bass[song],t=Math.max(0,time);
    let j=0;while(j+1<marks.length&&marks[j+1][0]<=t)j++;
    const a=marks[j],b=marks[Math.min(marks.length-1,j+1)];
    const duration=Math.max(.001,b[0]-a[4]),u=clamp((t-a[4])/duration);
    const distance=Math.hypot(b[1]-a[1],b[2]-a[2]);
    const steps=distance>.025?Math.max(2,Math.ceil(distance/(.315*scale))+1):0;
    const move=u>0&&u<1&&steps>0;
    const blend=x=>mix(x,ease(x),.24);
    const phase=u*steps, stride=Math.floor(phase),local=phase-stride,feet=[];
    const walk=move?Math.sin(Math.PI*clamp(Math.min(u,1-u)*steps)*.5):0;
    const sit=mix(a[5]||0,b[5]||0,ease(u));
    // Turn into a crossing before taking the long steps and unwind towards the next stage mark.
    // Do not wrap an angle through zero when a performer heads upstage for the final bow.
    const dx=b[1]-a[1],dz=b[2]-a[2],back=b[3]>1.65;
    let heading=back?Math.PI:Math.atan2(dx,Math.max(.054,dz));
    heading=back?heading:Math.max(-1.42,Math.min(1.42,heading));
    const facing=p=>{
      const anchor=mix(a[3],b[3],ease(p));
      return mix(anchor,heading,ease(Math.min(p,1-p)*2.55)*(who?.52:back?.23:.28))
    };
    const gait=move?clamp((phase-.5)/(steps-1)):u;
    const yaw=facing(u),f=blend(gait), x=mix(a[1],b[1],f),z=mix(a[2],b[2],f);
    const first=Math.sin(Math.atan2(dx,dz)-a[3])>0?1:0;
    let prints=footprints.get(a);
    if(steps&&!prints){
      // Cache contacts along the path. Adjacent shoes need room even in a side-step.
      prints=[];
      for(let k=-1;k<=steps;k++){
        const p=clamp(k/(steps-1)),dir=(k+first+1)%2?1:-1,rot=facing(p);
        const off=dir*.222,front=dir*.038;
        prints.push({x:mix(a[1],b[1],blend(p))/scale+Math.cos(rot)*off+Math.sin(rot)*front,
          z:mix(a[2],b[2],blend(p))/scale-Math.sin(rot)*off+Math.cos(rot)*front,rot,dir})
      }
      for(let pass=0;pass<6;pass++)for(let k=1;k<prints.length-2;k++){
        const left=prints[k],right=prints[k+1],ang=(left.rot+right.rot)/2;
        const X=Math.cos(ang)*right.dir,Z=-Math.sin(ang)*right.dir;
        const short=.394-((right.x-left.x)*X+(right.z-left.z)*Z);
        if(short<=0)continue;
        // On a two-step pivot both prints are endpoints. The in-flight toe
        // spacing is resolved by trackedSinger without moving the landing.
        if(who===0&&k===1&&k===prints.length-3)continue;
        const l=k===1?0:k===prints.length-3?1:.5;
        left.x-=short*X*l;left.z-=short*Z*l;right.x+=short*X*(1-l);right.z+=short*Z*(1-l)
      }
      footprints.set(a,prints)
    }
    for(let side=0;side<2;side++){
      const swing=move&&(stride+first)%2===side,dir=side?1:-1;
      const lift=swing?Math.sin(local*Math.PI)**1.4:0;
      let lx,lz,angle;
      if(move){
        const start=prints[swing?stride:stride+1],end=prints[swing?stride+2:stride+1],w=ease(local);
        const qx=mix(start.x,end.x,w)-x/scale,qz=mix(start.z,end.z,w)-z/scale;
        angle=mix(start.rot,end.rot,w)-yaw;
        lx=qx*Math.cos(yaw)-qz*Math.sin(yaw)+dir*.028*lift;
        lz=qx*Math.sin(yaw)+qz*Math.cos(yaw)
      }else{
        lx=dir*(.222+.065*sit);lz=sit*(side?.39:.55)+dir*.038;angle=0
      }
      feet.push({x:lx,z:lz,y:.122+.143*lift,yaw:angle+dir*.126,pitch:lift*.41*Math.cos(local*Math.PI),swing})
    }
    const gesture=gestureSets[song].find(([start,end])=>t>=start&&t<end);
    const strength=gesture?ease(Math.min(t-gesture[0],gesture[1]-t)/.49):0;
    return {x,z,yaw,sit,feet,walk,handCues:who===0?gestureSets[song]:[],step:Math.sin(phase*Math.PI)*walk*(first?-1:1),bob:Math.sin(phase*Math.PI)**2*walk,gesture:gesture?.[2]||'rest',strength}
  }
  return pose
}
