import {DepthClutch} from './depth-clutch.mjs';
import {Manipulator} from './gestures.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const valid=h=>Array.isArray(h)&&h.length>=21&&h.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
export class DualHands {
 constructor(){this.navigation=new Manipulator();this.depth=new DepthClutch();this.reset()}
 reset(){this.navigation.reset();this.depth.reset();this.pair=new Manipulator();this.pairFrames=0;this.pairMode=null;this.cursor=null;this.armed=false;this.size=null;this.side=null;this.navPoint=null;this.openFrames=0;this.closeFrames=0;this.navFrames=0;this.anchor=null}
 update(hands,sides,nav='Left',sensitivity=.65,operation='independent'){
 if(this.side!==nav){this.reset();this.side=nav}
 const unique=side=>{const h=sides.filter(s=>s===side).length===1?hands[sides.indexOf(side)]:null;return valid(h)?h:null};
 const n=unique(nav),h=unique(nav==='Left'?'Right':'Left');
 const isOpen=k=>k&&[8,12,16,20].filter(i=>distance(k[i],k[0])>distance(k[i-2],k[0])*1.12).length>=3;
 const isPinch=(k,side)=>k&&distance(k[4],k[8])/Math.max(.025,distance(k[0],k[9]))<(this.pair.pinches.get(side)?.48:.30);
 const other=nav==='Left'?'Right':'Left';const candidate=n&&h?(isPinch(n,nav)&&isPinch(h,other)?'assembly':isOpen(n)&&isOpen(h)&&!isPinch(n,nav)&&!isPinch(h,other)?'zoom':null):null;
 if(operation==='auto'){if(candidate!==this.pairMode){this.pair.reset();this.pairFrames=0;this.pairMode=candidate}if(candidate){this.pairFrames++;operation=candidate;}else operation='independent';}
 if(operation!=='independent'){this.navigation.reset();this.depth.reset();this.cursor=null;this.armed=false;this.openFrames=this.closeFrames=0;this.anchor=null;const validPair=n&&h;const a=validPair?this.pair.update([n,h],[nav,nav==='Left'?'Right':'Left']):this.pair.update([],[]);const expected=operation==='zoom'?'scale':'explode';return {action:a.mode===expected?a:{mode:'idle'},cursor:null,select:false,armed:false};}this.pair.reset();
 const open=n&&[8,12,16,20].filter(i=>distance(n[i],n[0])>distance(n[i-2],n[0])*1.12).length>=3;
 const pinch=n&&distance(n[4],n[8])/Math.max(.025,distance(n[0],n[9]))<(this.navigation.pinches.get(nav)?.48:.30);
 const usable=n&&(open||pinch);this.navFrames=usable?this.navFrames+1:0;
 const action=this.navigation.update(this.navFrames>=2?[n]:[],this.navFrames>=2?[nav]:[]);
 const gain=Number.isFinite(sensitivity)?clamp(sensitivity,.25,1.2):.65;
 for(const key of ['dx','dy','yaw','pitch','roll'])if(action[key]!==undefined)action[key]=Math.abs(action[key])<.003?0:action[key]*gain;
 const depth=this.depth.update(n?distance(n[9],n[0]):0,Boolean(usable&&action.mode==='grab'));action.depthReady=depth.ready;if(depth.ready){action.scaleRatio=depth.ratio;action.relativeDepth=depth.relative}
 if(!h){this.cursor=null;this.armed=false;this.openFrames=this.closeFrames=0;this.anchor=null;return {action,cursor:null,select:false,armed:false}}
 const ratio=distance(h[4],h[8])/Math.max(.025,distance(h[9],h[0]));
 const p={x:clamp(1-h[8].x,0,1),y:clamp(h[8].y,0,1)};
 if(!this.cursor)this.cursor=p;
 if(ratio<.30&&this.armed){if(!this.closeFrames)this.anchor={...this.cursor};this.closeFrames++}else{this.closeFrames=0;this.anchor=null}
 if(!this.anchor){const d=distance(p,this.cursor),alpha=clamp(.18+d*5,.18,.8);if(d>.003)this.cursor={x:this.cursor.x+alpha*(p.x-this.cursor.x),y:this.cursor.y+alpha*(p.y-this.cursor.y)}}
 this.openFrames=ratio>.48?this.openFrames+1:0;if(this.openFrames>=2)this.armed=true;
 let select=false;if(this.closeFrames>=2&&this.armed){select=true;this.armed=false;this.cursor=this.anchor;this.anchor=null;this.closeFrames=0}
 return {action,cursor:this.cursor,select,armed:this.armed};
 }
}
