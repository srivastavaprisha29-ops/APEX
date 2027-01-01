import {DepthClutch} from './depth-clutch.mjs';
import {Manipulator} from './gestures.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const valid=h=>Array.isArray(h)&&h.length===21&&h.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y));
const palm=h=>Math.max(.025,distance(h[0],h[9]));
const ratio=h=>distance(h[4],h[8])/palm(h);
const isOpen=h=>Boolean(h&&[8,12,16,20].filter(i=>distance(h[i],h[0])>distance(h[i-2],h[0])*1.12).length>=3);
export class DualHands {
 constructor(){this.navigation=new Manipulator();this.depth=new DepthClutch();this.pair=new Manipulator();this.reset()}
 reset(){this.navigation.reset();this.depth.reset();this.pair.reset();this.pairFrames=0;this.pairMode=null;this.cursor=null;this.armed=false;this.side=null;this.operation=null;this.openFrames=0;this.closeFrames=0;this.navFrames=0;this.navPose=null;this.anchor=null;this.residual={}}
 resetIndependent(){this.navigation.reset();this.depth.reset();this.cursor=null;this.armed=false;this.openFrames=this.closeFrames=this.navFrames=0;this.navPose=null;this.anchor=null;this.residual={}}
 update(hands,sides,nav='Left',sensitivity=.65,operation='independent'){
  if(this.side!==nav||this.operation!==operation){this.reset();this.side=nav;this.operation=operation}
  const unique=side=>{const h=sides.filter(s=>s===side).length===1?hands[sides.indexOf(side)]:null;return valid(h)?h:null};
  const other=nav==='Left'?'Right':'Left',n=unique(nav),h=unique(other);
  const isPinch=(k,side)=>Boolean(k&&ratio(k)<(this.pair.pinches.get(side)?.48:.30));
  const candidate=n&&h?(isPinch(n,nav)&&isPinch(h,other)?'assembly':isOpen(n)&&isOpen(h)&&!isPinch(n,nav)&&!isPinch(h,other)?'zoom':null):null;
  const requested=operation==='auto'?candidate:operation==='independent'?null:operation;
  // Automatic pair gestures require three consecutive frames and an anchor.
  // Explicit pair modes require two valid poses and never act on relaxed fists.
  if(requested){
   this.resetIndependent();
   if(this.pairMode!==requested||candidate!==requested){this.pair.reset();this.pairFrames=0;this.pairMode=requested}
   if(candidate!==requested)return {action:{mode:'idle'},cursor:null,select:false,armed:false,waiting:requested};
   this.pairFrames++;
   const a=this.pair.update([n,h],[nav,other]),expected=requested==='zoom'?'scale':'explode';
   if(operation==='auto'&&this.pairFrames<=3)return {action:{mode:'idle'},cursor:null,select:false,armed:false,waiting:requested};
   return {action:this.pairFrames>=2&&a.mode===expected?a:{mode:'idle'},cursor:null,select:false,armed:false,waiting:this.pairFrames<2?requested:null};
  }
  if(this.pairMode){this.pair.reset();this.pairFrames=0;this.pairMode=null;this.resetIndependent()}
  const pinch=n&&ratio(n)<(this.navigation.pinches.get(nav)?.48:.30);
  const pose=pinch?'grab':isOpen(n)?'rotate':null;
  if(pose!==this.navPose){this.navigation.reset();this.depth.reset();this.navFrames=0;this.navPose=pose;this.residual={}}
  this.navFrames=pose?this.navFrames+1:0;
  const action=this.navigation.update(this.navFrames>=2?[n]:[],this.navFrames>=2?[nav]:[]);
  const gain=Number.isFinite(sensitivity)?clamp(sensitivity,.25,1.2):.65;
  // Accumulate sub-threshold displacement instead of losing all slow movement.
  for(const key of ['dx','dy','yaw','pitch','roll'])if(action[key]!==undefined){
   const total=(this.residual[key]||0)+action[key]*gain;
   if(Math.abs(total)<.002){this.residual[key]=total;action[key]=0}else{this.residual[key]=0;action[key]=total}
  }
  const depth=this.depth.update(n?palm(n):0,Boolean(pose==='grab'&&action.mode==='grab'));action.depthReady=depth.ready;if(depth.ready){action.scaleRatio=depth.ratio;action.relativeDepth=depth.relative}
  if(!h){this.cursor=null;this.armed=false;this.openFrames=this.closeFrames=0;this.anchor=null;return {action,cursor:null,select:false,armed:false}}
  const pinchRatio=ratio(h),p={x:clamp(1-h[8].x,0,1),y:clamp(h[8].y,0,1)};
  if(!this.cursor)this.cursor=p;
  if(pinchRatio<.30&&this.armed){if(!this.closeFrames)this.anchor={...this.cursor};this.closeFrames++}else{this.closeFrames=0;this.anchor=null}
  if(!this.anchor){const d=distance(p,this.cursor),alpha=clamp(.33+d*5,.33,.9);if(d>.001)this.cursor={x:this.cursor.x+alpha*(p.x-this.cursor.x),y:this.cursor.y+alpha*(p.y-this.cursor.y)}}
  this.openFrames=pinchRatio>.48?this.openFrames+1:0;if(this.openFrames>=2)this.armed=true;
  let select=false;if(this.closeFrames>=2&&this.armed){select=true;this.armed=false;this.cursor=this.anchor;this.anchor=null;this.closeFrames=0}
  return {action,cursor:this.cursor,select,armed:this.armed};
 }
}
