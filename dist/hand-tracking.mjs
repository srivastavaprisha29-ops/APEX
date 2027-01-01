// Validate detector output, keep short-lived wrist continuity for control roles.
// No inferred landmark positions and no role guessing when matching is ambiguous.
const SIDES=['Left','Right'];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const validHand=h=>Array.isArray(h)&&h.length===21&&h.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z));
export function observations(result){
 return (Array.isArray(result?.landmarks)?result.landmarks:[]).slice(0,2).flatMap((points,i)=>{
  if(!validHand(points))return [];
  const label=result.handedness?.[i]?.[0];
  const side=SIDES.includes(label?.categoryName)&&(!Number.isFinite(label.score)||label.score>=.55)?label.categoryName:null;
  return [{points,side}];
 });
}
export function recordingSlots(items){
 // Keep the training schema tied to actual, unique detector handedness labels.
 return SIDES.map(side=>items.filter(x=>x.side===side).length===1?items.find(x=>x.side===side).points:null);
}
export class HandRoles {
 constructor(){this.reset()}
 reset(){this.previous=new Map()}
 update(items,now){
  const prior=SIDES.map(s=>{const p=this.previous.get(s);return p&&now-p.time<=200?p:null});
  const options=items.length===2?[[0,1],[1,0]]:items.length===1?[[0],[1]]:[];
  // Prefer a clear spatial assignment when labels flicker or swap. If hands
  // cross or the evidence is insufficient, don't issue conflicting commands.
  const scored=options.map(ids=>({ids,score:ids.reduce((sum,k,i)=>sum+(prior[k]?distance(prior[k].wrist,items[i].points[0]):10),0)})).sort((a,b)=>a.score-b.score);
  let roles=items.map(()=>null);
  const best=scored[0],second=scored[1];
  const clearlyMatched=best&&best.ids.every((k,i)=>prior[k]&&distance(prior[k].wrist,items[i].points[0])<=.20)&&second&&second.score-best.score>=.055;
  if(clearlyMatched)roles=best.ids.map(k=>SIDES[k]);
  else {
   for(let i=0;i<items.length;i++){
    const side=items[i].side;
    if(!side||items.filter(x=>x.side===side).length!==1)continue;
    const k=SIDES.indexOf(side),other=1-k,w=items[i].points[0];
    // If the assigned label suddenly contradicts a nearby prior wrist, wait
    // for unambiguous observations instead of jumping to a different role.
    if(prior[other]&&distance(prior[other].wrist,w)<.10&&(!prior[k]||distance(prior[k].wrist,w)>.20))continue;
    roles[i]=side;
   }
  }
  // At a close crossing suspend both controls for this frame. Visuals remain.
  if(items.length===2&&distance(items[0].points[0],items[1].points[0])<.055&&prior.every(Boolean)){roles=[null,null]}
  for(let i=0;i<items.length;i++)if(roles[i])this.previous.set(roles[i],{wrist:{...items[i].points[0]},time:now});
  for(const side of SIDES)if(this.previous.has(side)&&now-this.previous.get(side).time>200)this.previous.delete(side);
  return roles;
 }
}
export function cameraFit(width,height,videoWidth,videoHeight){
 const scale=Math.min(width/Math.max(1,videoWidth),height/Math.max(1,videoHeight));
 const w=videoWidth*scale,h=videoHeight*scale;
 return {w,h,x:(width-w)/2,y:(height-h)/2};
}
