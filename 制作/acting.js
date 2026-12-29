// Eye movements are short fixations with a delayed head turn. Use the song clock so that pausing,
// returning to a cue and replaying the same phrase all result in the same expression.
function makeActing(){
  const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(n,max)),ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  const mix=(a,b,x)=>a+(b-a)*x;
  const cue=(t,a,b,d=.25)=>ease((t-a)/d)*ease((b-t)/d);
  const angle=(x,z,r)=>{
    const a=Math.atan2(x,z)-r,co=Math.cos(a);
    // A target moving behind the singer drops out of view before crossing the rear meridian.
    return Math.atan2(Math.sin(a),co)*ease((co+1)/.49)
  };
  const blinkSheet=[
    [1.84,5.22,8.95,9.27,13.30,18.11,21.72,24.92,29.17,32.83,35.1],
    [2.72,5.92,8.21,12.86,16.04,16.36,20.87,23.35,27.49,30.17,34.94],
    [1.39,3.82,7.92,11.54,14.12,17.27,20.05,20.38,24.12,28.25,33.54],
    [3.15,6.95,10.14,13.83,17.74,21.02,23.66,23.96,26.86,30.95,34.16],
    [1.23,4.67,7.61,10.92,12.33,12.64,16.94,20.37,24.69,29.12,34.25]
  ];
  const phrases=[
    // Fixed targets within a phrase, each with its own length and a quick saccade to the next.
    [[0,0,.04],[2.48,-.55,.03],[3.61,-.11,-.36],[4.62,0,.12],[6.5,.47,.04],[8.13,.09,-.15],[10.48,0,.08],[12.38,-.31,.03],[14.12,-.08,-.31]],
    [[0,.1,-.09],[1.47,.53,-.78],[3.61,.07,-.11],[4.86,.69,.02],[6.51,.34,-.68],[8.72,-.21,-.41],[9.93,.08,.03],[11.4,.61,-.63],[14.11,.05,.06]],
    [[0,-.33,-.35],[1.31,.06,.07],[2.75,.68,-.39],[4.18,.09,-.51],[6.09,-.68,-.28],[7.3,.05,.05],[9.15,.54,.09],[10.28,-.26,-.55],[12.52,-.56,-.19],[14.58,.05,-.03]],
    [[0,-.27,-.64],[1.92,-.57,.02],[3.12,-.32,-.73],[5.25,.43,-.71],[6.56,.11,.07],[8.37,-.65,-.05],[10.07,.51,-.54],[11.6,-.39,-.75],[13.38,.04,-.09],[15,-.43,-.58]],
    [[0,.27,-.64],[2.24,.63,-.41],[3.76,-.48,-.43],[5.32,-.224,.13],[8.07,.52,-.65],[10.24,-.28,-.44],[12.65,-.49,.06],[14.24,.3,-.74]]
  ];
  function sample(j,beats,delay,speed){
    const phase=((beats+32-delay)%16+16)%16,list=phrases[j];
    let k=0;while(k+1<list.length&&phase>=list[k+1][0])k++;
    const [t,x,y]=list[k],prev=list[(k+list.length-1)%list.length],r=ease((phase-t)/speed);
    return [mix(prev[1],x,r),mix(prev[2],y,r)]
  }
  return function act(actor,j,marks,time,beats,expression,accent,focus,showing,camera,song,pitch,voice,absolute){
    const lead=marks[0],bass=marks[1];
    const singer=j===0,cat=j===1,drums=j===2,keys=j===3;
    const [x,z,r]=singer?[lead.x,lead.z,lead.yaw]:cat?[bass.x,bass.z,bass.yaw]:drums?[-1.97,-3.91,.075]:keys?[4.40,-.11,-.32]:[actor.a.position.x,actor.a.position.z,-.18];
    const fromPerformer=angle(camera.position.x-x,camera.position.z-z-1.42,r);
    const seesBass=ease((3.22-Math.hypot(lead.x-bass.x,lead.z-bass.z))/1.11);
    const seesKeys=ease((2.94-Math.hypot(lead.x-4.4,lead.z+.11))/1.17);
    const cueing=(lead.gesture==='cue'?lead.strength:0);
    const reaching=(['reach','point','open'].includes(lead.gesture)?lead.strength:0);
    const lower=lead.gesture==='bow'?lead.strength:0;
    let connection=0,partnerAngle=0,partnerElevation=0;
    if(cat){
      connection=seesBass;partnerAngle=angle(lead.x-x,lead.z-z,r);partnerElevation=.23
    }else if(singer){
      const left=Math.max(seesBass,cueing*(.08+.81*ease((.41-lead.x)/.82)));
      connection=Math.max(left,seesKeys*.84)*(1-.85*reaching);
      partnerAngle=mix(angle(4.40-x,-.11-z,r),angle(bass.x-x,bass.z-z,r),ease(.5+(left-seesKeys*.84)*2.75));
      partnerElevation=-.18
    }else if(keys){
      connection=seesKeys*.96;partnerAngle=angle(lead.x-x,lead.z-z,r);partnerElevation=.17
    }else{
      connection=.77*cue(time%12.4,2.24,4.78,.44)+.69*cue(time%12.4,9.02,10.54,.36);
      partnerAngle=angle(lead.x-x,lead.z-z,r);partnerElevation=-.09
    }
    if(!showing)connection=0;
    const engage=clamp((showing?1:.6)*(singer?.23+.66*reaching:.02)+focus*(showing?.33:.87)+accent*.42)*(1-connection*.92);
    const target=(delay,speed)=>{
      let [gx,gy]=sample(j,beats,delay,speed);
      const mark=absolute!=null&&absolute>=0?actor.instrumentLook?.(absolute-delay*60/TRACKS[song].bpm):null;
      if(mark){
        const weight=clamp(mark.weight)*(1-connection);
        gx=mix(gx,mark.x,weight);gy=mix(gy,mark.y,weight)
      }
      gx=mix(gx,clamp(fromPerformer*1.1,-1,1),engage);
      gy=mix(gy,0,engage);
      gx=mix(gx,clamp(partnerAngle*1.25,-1,1),connection);
      gy=mix(gy,partnerElevation,connection);
      if(singer)gy-=lower*.55;
      return [gx,gy]
    };
    const [tx,ty]=target(0,.23),[hx,hy]=target(.27,.88);
    const tiny=(Math.sin(time*4.95+j*3)+Math.sin(time*2.45))*.017;
    const phase=(time+song*6.82)%36.3;
    let close=0;
    for(const at of blinkSheet[j]){
      const d=phase-at;
      if(d>-.086&&d<.147)close=Math.max(close,ease((d+.086)/.068)*(1-ease((d-.013)/.134)))
    }
    // The face settles into a relaxed or concentrated resting pose. A smile is a brief exchange.
    const motion=singer?lead.walk:cat?bass.walk:0;
    const emphatic=clamp(expression*.64+accent*.31+(singer?.22*voice.drive+.17*voice.attack:0));
    const word=showing?lead.gesture:'rest',g=showing?lead.strength:0;
    const on=(...names)=>names.includes(word)?g:0;
    const cycle=((beats+64+j*3.85)%32+32)%32;
    const listen=clamp(.79*cue(cycle,5.08,8.24,.56)+.91*cue(cycle,22.8,26.39,.73)+.31*connection);
    const smileMoment=song===0?cue(time,47.79,49.61,.38)+cue(time,110.83,112.05,.28)+cue(time,142.11,143.4,.32):
      song===1?cue(time,13.58,14.73,.32)+cue(time,115.10,116.74,.36):
      cue(time,33.73,35.46,.41)+cue(time,61.28,62.82,.37)+cue(time,111.67,113.22,.35);
    const smile=showing?clamp(smileMoment*(singer?.87:connection*1.19)):0;
    const quiet=clamp((singer?.83*on('bow','chest')+.62*on('low')+(song===1?.38*lead.sit:0):
      .48*cue(cycle,17,21.8,.94)+.31*Math.max(0,-hy))+.13*(1-expression))*(1-smile);
    const drive=singer?on('punch','point','up')+.51*on('reach'):.58*cue(cycle,9,14.9,1.05)+.53*cue(cycle,26.9,30.82,.83);
    const effort=clamp((singer?.132:.23)+.53*drive+.29*emphatic+.18*accent-.21*listen-.32*quiet+(singer?.22*voice.drive-.17*voice.breath:0))*(1-smile);
    const emphaticClose=singer?(song===0?
      cue(time,21.02,21.59,.13)+cue(time,53.97,54.76,.13)+cue(time,62.02,62.73,.19)+cue(time,103.4,104.01,.14)+cue(time,130.77,131.62,.18):
      song===1?cue(time,3.54,4.01,.12)+cue(time,27.04,28.12,.19)+cue(time,55.08,55.86,.14)+cue(time,65.27,66.36,.21)+cue(time,98.21,98.95,.19):
      cue(time,3.03,3.68,.13)+cue(time,20.56,21.53,.21)+cue(time,44.08,44.66,.13)+cue(time,64.75,65.49,.14)+cue(time,99.72,100.61,.19)):
      cue(cycle,12.37,13.64,.37)*.98;
    if(showing)close=Math.max(close,emphaticClose);
    const concentration=singer?quiet:clamp(.78*Math.max(0,-hy)+.42*effort);
    const asym=clamp(.57*tx+.52*listen-.24*effort,-1,1);
    const headTilt=showing?.095*quiet+.091*concentration-.17*emphaticClose-.067*effort:0;
    actor.head.rotation.y+=hx*(singer?.252:.349)+.088*connection*hx;
    actor.head.rotation.x+=-.236*hy+.023*close-.035*emphatic+headTilt;
    actor.head.rotation.z+=-.055*hx+.051*connection+.02*motion+.084*listen-.067*quiet;
    const gazeX=clamp(.85*tx+.34*(tx-hx)+tiny,-1,1),gazeY=clamp(.95*ty+.37*(ty-hy)+tiny,-1,1);
    const bright=clamp(.38*emphatic+.46*connection+.27*focus+.34*listen);
    for(const eye of actor.gaze){
      const {root,iris,brow,side,baseY,browY,browTilt}=eye;
      const asymmetry=side*(.047*asym+.016*Math.sin(.83*time+j));
      const aperture=clamp(.976+.11*listen-.23*smile-.22*effort-.24*concentration+asymmetry,.58,1.09);
      const closure=clamp(close*(1+.025*side));
      eye.lids(aperture,smile,closure,effort);
      root.position.y=baseY-.004*closure+.003*hy;
      iris.position.x=.019*gazeX-side*(.001+.002*connection);
      iris.position.y=.012*gazeY-.0018*closure;
      const dilation=1+.036*bright+.009*Math.sin(time*1.15);
      iris.scale.set(dilation,dilation,1);
      brow.position.y=browY+(singer?.014*voice.breath+.018*voice.attack:0)+.026*listen+.021*side*asym+.016*smile-.021*closure-.018*quiet-.042*effort;
      brow.rotation.z=browTilt+side*(.419*effort-.135*smile-.26*quiet-.047*listen)+.108*asym;
      brow.position.z=eye.browZ+.009*effort+.005*quiet-.006*listen
    }
    const open=singer?voice.jaw:clamp(.143*listen+.046*effort+.24*smile+.085*accent+.08*emphaticClose-.082);
    const round=singer?voice.round:clamp(.42*listen+.06*concentration);
    const curve=.039*smile-.012*effort-.011*quiet-.0018-.005*concentration;
    const spread=singer?voice.spread:.08*smile;
    const vocal=singer?voice:null;
    actor.shapeMouth({open,round,curve,asym,effort,smile,listen,spread,vocal})
  };
}
