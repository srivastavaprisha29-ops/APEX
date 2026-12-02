/** @typedef {{speed:number,acceleration:number,lateral:number,drag:number,downforce:number,power:number}} DynamicsInput SI: m/s, m/s², N, W. */
export function finite(value,name,min=-Infinity,max=Infinity) {
  if (!Number.isFinite(value)) throw new TypeError(name+' must be finite');
  if (value<min || value>max) throw new RangeError(name+' outside allowed range');
  return value;
}
/** @param {DynamicsInput} input */
export function validateDynamics(input) {
  for(const key of ['speed','drag','downforce','power']) finite(input[key],key,0);
  for(const key of ['acceleration','lateral']) finite(input[key],key);
  return input;
}
export function validateVehicle(v) {
  for(const key of ['mass','gravity','wheelbase','track','mu']) {
    finite(v[key],key,0);
    if(v[key]===0) throw new RangeError(key+' must be positive');
  }
  finite(v.height,'height',0);
  finite(v.frontShare,'frontShare',0,1);
  return v;
}
export function validateLapLength(length) {
  finite(length,'length',0);
  if(length===0) throw new RangeError('length must be positive');
  return length;
}
export function validateSimulationSample(sample) {
  validateDynamics(sample);
  for(const key of ['x','z','angle']) finite(sample[key],key);
  finite(sample.distance,'distance',0);
  return sample;
}

/** GeoJSON longitude/latitude in degrees; display coordinates are not metres. */
export function validateCircuit(feature) {
 const g=feature?.geometry;
 if(g?.type!=='LineString'||!Array.isArray(g.coordinates)||g.coordinates.length<3) throw new TypeError('A circuit LineString is required');
 for(const point of g.coordinates){
  if(!Array.isArray(point)||point.length<2) throw new TypeError('Invalid coordinate');
  finite(point[0],'longitude',-180,180); finite(point[1],'latitude',-90,90);
 }
 if(new Set(g.coordinates.map(p=>p.slice(0,2).join(','))).size<3) throw new RangeError('Circuit requires three distinct points');
 return feature;
}
export function validateTiming(row) {
 for(const key of ['s1','s2','s3','total']){
  if(row[key]===null) continue;
  if(!Number.isSafeInteger(row[key])) throw new TypeError(key+' must be integer milliseconds or null');
  finite(row[key],key,1,3600000);
 }
 return row;
}
export function validateTelemetrySeries(samples) {
 if(!Array.isArray(samples)||!samples.length) throw new TypeError('Expected telemetry samples');
 let previous=-Infinity;
 for(const sample of samples){
  finite(sample.time,'elapsed seconds',0);
  if(sample.time<=previous) throw new RangeError('Timestamps must strictly increase');
  finite(sample.speed,'speed m/s',0);
  if(sample.curvature!==undefined) finite(sample.curvature,'curvature 1/m');
  previous=sample.time;
 }
 return samples;
}
export function validateProvenance(source) {
 if(!['fixture','simulation','measured'].includes(source.kind)) throw new TypeError('Unknown source kind');
 if(typeof source.provider!=='string'||!source.provider.trim()) throw new TypeError('Provider required');
 if(typeof source.revision!=='string'||!source.revision.trim()) throw new TypeError('Revision required');
 return source;
}
