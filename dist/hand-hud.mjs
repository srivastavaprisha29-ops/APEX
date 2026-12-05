export function handHUD(hand,side,nav,project){
 const p=project(hand[9]),w=project(hand[0]),tip=project(hand[8]),thumb=project(hand[4]);
 const size=Math.hypot(p.x-w.x,p.y-w.y),ratio=Math.hypot(hand[4].x-hand[8].x,hand[4].y-hand[8].y)/Math.max(.025,Math.hypot(hand[9].x-hand[0].x,hand[9].y-hand[0].y));
 return {x:(p.x+w.x)/2,y:(p.y+w.y)/2,r:Math.max(22,Math.min(85,size*1.35)),tip,thumb,role:side===nav?'NAVIGATION':'INSPECTION',strength:Math.max(0,Math.min(1,(.48-ratio)/.18))};
}
export function paintHUD(c,h,state){
 const color=h.role==='NAVIGATION'?'#53e5ef':'#d5f478',active=h.role==='NAVIGATION'?state?.action?.mode==='grab':state?.armed===false;
 c.save();c.translate(h.x,h.y);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=1.5;
 c.globalAlpha=.8;c.beginPath();c.arc(0,0,h.r,0,Math.PI*2);c.stroke();
 c.setLineDash([3,6]);c.globalAlpha=.65;c.beginPath();c.arc(0,0,h.r+8,0,Math.PI*2);c.stroke();c.setLineDash([]);
 c.globalAlpha=1;c.lineWidth=4;c.beginPath();c.arc(0,0,h.r,-Math.PI/2,-Math.PI/2+Math.PI*2*h.strength);c.stroke();
 c.lineWidth=1;for(let i=0;i<4;i++){const a=i*Math.PI/2;c.beginPath();c.moveTo(Math.cos(a)*(h.r+10),Math.sin(a)*(h.r+10));c.lineTo(Math.cos(a)*(h.r+16),Math.sin(a)*(h.r+16));c.stroke()}
 c.font='600 10px monospace';c.textAlign='center';c.fillText(h.role,0,h.r+28);c.font='10px monospace';c.fillText(h.role==='NAVIGATION'?(state?.action?.mode==='grab'?(state.action.depthReady?'GRAB / SCALE':'GRAB / CALIBRATING'):state?.action?.mode==='rotate'?'ROTATE':'WAITING'):(active?'PINCH / RELEASE':'POINT / SELECT'),0,h.r+41);c.restore();
 c.save();c.strokeStyle=color;c.lineWidth=1;c.globalAlpha=.8;c.beginPath();c.moveTo(h.thumb.x,h.thumb.y);c.lineTo(h.tip.x,h.tip.y);c.stroke();c.beginPath();c.arc(h.tip.x,h.tip.y,5,0,Math.PI*2);c.stroke();c.restore();
}
