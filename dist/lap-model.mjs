import {finite,validateLapLength,validateSimulationSample} from './contracts.mjs';
import {aero,forceEnvelope,lapVehicle} from './lap-forces.mjs';
import {samplePath} from './track-math.js';

export function simulateLap(path, length) {
  validateLapLength(length);
  const count = 480, step = length / count;
  const wrap = i => (i + count) % count;
  const points = Array.from({length:count}, (_,i) => samplePath(path,i/count));
  const curvature = points.map((p,i) => {
    const a = points[wrap(i-3)], b = points[wrap(i+3)];
    const turn = Math.atan2(b.z-p.z,b.x-p.x)-Math.atan2(p.z-a.z,p.x-a.x);
    return Math.atan2(Math.sin(turn),Math.cos(turn))/(3*step);
  });
  const speeds = curvature.map((k,i) => Math.min(88,Math.sqrt(22/Math.max(
    Math.abs(k),Math.abs(curvature[wrap(i-1)]),1e-6))));
  // Conservative segment envelope: evaluate the whole speed interval using
  // minimum grip, maximum lateral demand and maximum drag for acceleration.
  const limits=(lo,hi,k)=>{
    const low=forceEnvelope(lo,0),high=forceEnvelope(hi,k);
    const available=Math.sqrt(Math.max(0,low.grip**2-high.lateral**2));
    return {accel:Math.max(0,Math.min(5,(Math.min(available,lapVehicle.wheelPower/Math.max(hi,1))-high.drag)/lapVehicle.mass)),brake:Math.min(12,(available+low.drag)/lapVehicle.mass)};
  };
  // Reduce speeds monotonically until every segment meets its conservative bound.
  for(let pass=0;pass<count*2;pass++){
    let changed=false;
    for(let i=0;i<count;i++){
      const j=wrap(i+1),a=speeds[i],b=speeds[j],k=curvature[i];
      const cap=limits(Math.min(a,b),Math.max(a,b),k);
      if(b*b>a*a+2*step*cap.accel+1e-7){speeds[j]=Math.sqrt(a*a+2*step*cap.accel);changed=true}
      else if(a*a>b*b+2*step*cap.brake+1e-7){speeds[i]=Math.sqrt(b*b+2*step*cap.brake);changed=true}
    }
    if(!changed)break;
    if(pass===count*2-1)throw Error('Lap force envelope did not converge');
  }
  let duration=0;
  const segments=points.map((point,i)=>{
    const speed=speeds[i], exit=speeds[wrap(i+1)];
    const seconds=2*step/(speed+exit);
    const segment={...point,speed,acceleration:(exit-speed)/seconds,curvature:curvature[i],
      start:duration,distance:i*step};
    duration+=seconds;
    return segment;
  });
  return {segments,duration,step,length};
}

export function sampleLap(lap,time) {
  finite(time,'time');
  const t=((time%lap.duration)+lap.duration)%lap.duration;
  let lo=0,hi=lap.segments.length;
  while (hi-lo>1) {
    const mid=(lo+hi)>>1;
    if (lap.segments[mid].start>t) hi=mid;
    else lo=mid;
  }
  const a=lap.segments[lo], b=lap.segments[(lo+1)%lap.segments.length];
  const dt=t-a.start, speed=a.speed+a.acceleration*dt;
  const travelled=a.speed*dt+.5*a.acceleration*dt**2, fraction=travelled/lap.step;
  const {drag,downforce}=aero(speed);
  return validateSimulationSample({x:a.x+(b.x-a.x)*fraction,z:a.z+(b.z-a.z)*fraction,
    angle:Math.atan2(b.z-a.z,b.x-a.x),distance:a.distance+travelled,speed,
    lateral:speed**2*a.curvature,acceleration:a.acceleration,drag,downforce,power:drag*speed});
}
