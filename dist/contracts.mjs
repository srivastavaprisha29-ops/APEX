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
