import {Manipulator} from './gestures.js';
export class DualHands {
 constructor(){this.navigation=new Manipulator();this.reset()}
 reset(){this.navigation.reset();this.cursor=null;this.armed=false;this.size=null;this.side=null;this.navPoint=null}
 update(hands,sides,nav='Left'){
 if(this.side!==nav){this.reset();this.side=nav}
 const unique=side=>sides.filter(s=>s===side).length===1?hands[sides.indexOf(side)]:null;
 const n=unique(nav), h=unique(nav==='Left'?'Right':'Left');
 const action=this.navigation.update(n?[n]:[],n?[nav]:[]);if(action.dx!==undefined){action.dx*=.65;action.dy*=.65}if(action.yaw!==undefined){action.yaw*=.65;action.pitch*=.65;action.roll*=.65}
 if(n){const size=Math.hypot(n[9].x-n[0].x,n[9].y-n[0].y);if(action.mode==='grab'&&this.size&&size>.025)action.scaleRatio=Math.max(.94,Math.min(1.06,size/this.size));this.size=action.mode==='grab'?size:null}else this.size=null;
 if(!h){this.cursor=null;this.armed=false;return {action,cursor:null,select:false}}
 const size=Math.max(.025,Math.hypot(h[9].x-h[0].x,h[9].y-h[0].y)),ratio=Math.hypot(h[4].x-h[8].x,h[4].y-h[8].y)/size;
 const p={x:Math.max(0,Math.min(1,1-h[8].x)),y:Math.max(0,Math.min(1,h[8].y))};
 this.cursor=this.cursor?{x:.45*p.x+.55*this.cursor.x,y:.45*p.y+.55*this.cursor.y}:p;
 let select=false;if(ratio>.48)this.armed=true;else if(ratio<.30&&this.armed){select=true;this.armed=false}
 return {action,cursor:this.cursor,select,armed:this.armed};
 }
}
