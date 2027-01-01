const EDGES=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]];
export function paintSkeleton(c,hand,project,{color='#e7ef65',width=2.2,joints=true}={}){
 c.save();c.lineCap='round';c.lineJoin='round';
 // Dark under-strokes keep yellow lines legible in bright camera scenes.
 for(const [stroke,lineWidth] of [['rgba(8,15,22,.85)',width+2.5],[color,width]]){
  c.strokeStyle=stroke;c.lineWidth=lineWidth;
  for(const chain of EDGES){c.beginPath();chain.forEach((v,i)=>{const p=project(hand[v]);c[i?'lineTo':'moveTo'](p.x,p.y)});c.stroke()}
 }
 if(joints){c.fillStyle='#f8ffe4';c.strokeStyle='#203039';c.lineWidth=.8;for(const q of hand){const p=project(q);c.beginPath();c.arc(p.x,p.y,2.7,0,Math.PI*2);c.fill();c.stroke()}}
 c.restore();
}
export function handHUD(hand,side,nav,project){
 const p=project(hand[9]),w=project(hand[0]),tip=project(hand[8]),thumb=project(hand[4]);
 const size=Math.hypot(p.x-w.x,p.y-w.y),ratio=Math.hypot(hand[4].x-hand[8].x,hand[4].y-hand[8].y)/Math.max(.025,Math.hypot(hand[9].x-hand[0].x,hand[9].y-hand[0].y));
 return {x:(p.x+w.x)/2,y:(p.y+w.y)/2,r:Math.max(22,Math.min(85,size*1.35)),tip,thumb,role:!side?'UNASSIGNED':side===nav?'NAVIGATION':'INSPECTION',strength:Math.max(0,Math.min(1,(.48-ratio)/.18))};
}
export function paintHUD(c,h,state){
 const color=h.role==='NAVIGATION'?'#53e5ef':h.role==='INSPECTION'?'#d5f478':'#f7cb78';
 const mode=state?.action?.mode,paired=mode==='scale'||mode==='explode';
 const label=h.role==='UNASSIGNED'?'ROLE UNCERTAIN':paired?(mode==='scale'?'TWO-HAND ZOOM':'ASSEMBLY'):state?.waiting?(state.waiting==='zoom'?'HOLD TWO OPEN PALMS':'HOLD TWO PINCHES'):h.role==='NAVIGATION'?(mode==='grab'?(state.action.depthReady?'GRAB / SCALE':'GRAB / CALIBRATING'):mode==='rotate'?'ROTATE':'WAITING'):(state?.armed?'POINT / SELECT':'RELEASE TO ARM');
 c.save();c.translate(h.x,h.y);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=1.5;
 c.shadowColor='#081820';c.shadowBlur=4;
 c.globalAlpha=.9;c.beginPath();c.arc(0,0,h.r,0,Math.PI*2);c.stroke();
 c.setLineDash([3,6]);c.globalAlpha=.8;c.beginPath();c.arc(0,0,h.r+8,0,Math.PI*2);c.stroke();c.setLineDash([]);
 c.globalAlpha=1;c.lineWidth=4;c.beginPath();c.arc(0,0,h.r,-Math.PI/2,-Math.PI/2+Math.PI*2*h.strength);c.stroke();
 c.lineWidth=1;for(let i=0;i<4;i++){const a=i*Math.PI/2;c.beginPath();c.moveTo(Math.cos(a)*(h.r+10),Math.sin(a)*(h.r+10));c.lineTo(Math.cos(a)*(h.r+16),Math.sin(a)*(h.r+16));c.stroke()}
 c.font='600 11px monospace';c.textAlign='center';c.fillText(h.role,0,h.r+28);c.font='10px monospace';c.fillText(label,0,h.r+41);c.restore();
 c.save();c.strokeStyle=color;c.lineWidth=1.5;c.globalAlpha=.9;c.beginPath();c.moveTo(h.thumb.x,h.thumb.y);c.lineTo(h.tip.x,h.tip.y);c.stroke();c.beginPath();c.arc(h.tip.x,h.tip.y,6,0,Math.PI*2);c.stroke();c.restore();
}
