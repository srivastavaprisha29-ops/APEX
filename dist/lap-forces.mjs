import {dynamicsAssumptions} from './lap-dynamics.mjs';
export const lapVehicle=Object.freeze({...dynamicsAssumptions,airDensity:1.225,dragArea:1.5,downforceArea:4.5,wheelPower:550000});
export function aero(speed,v=lapVehicle){const q=.5*v.airDensity*speed**2;return {drag:q*v.dragArea,downforce:q*v.downforceArea}}
export function forceEnvelope(speed,curvature,v=lapVehicle){const {drag,downforce}=aero(speed,v),grip=v.mu*(v.mass*v.gravity+downforce),lateral=v.mass*speed**2*Math.abs(curvature),longitudinal=Math.sqrt(Math.max(0,grip**2-lateral**2));return {drag,downforce,grip,lateral,accel:Math.min(5,(Math.min(longitudinal,v.wheelPower/Math.max(speed,1))-drag)/v.mass),brake:Math.min(12,(longitudinal+drag)/v.mass)}}
