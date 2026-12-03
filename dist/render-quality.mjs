export function createQualityController({maxRatio=2,minRatio=.75,windowSize=60,cooldown=3}={}){
 if(!Number.isFinite(maxRatio)||maxRatio<=0||!Number.isFinite(minRatio)||minRatio<=0||!Number.isInteger(windowSize)||windowSize<2)throw Error('Invalid quality limits');
 const floor=Math.min(minRatio,maxRatio);let ratio=maxRatio,last=null,samples=[],wait=0,fast=0;
 return {reset(){last=null;samples=[];fast=0;},sample(now){
  if(!Number.isFinite(now))return null;
  const dt=last===null?0:now-last;last=now;
  if(dt<=0||dt>250){samples=[];fast=0;return null;}
  samples.push(dt);if(samples.length<windowSize)return null;
  const sorted=samples.sort((a,b)=>a-b),p90=sorted[Math.ceil(sorted.length*.9)-1];samples=[];
  if(wait>0){wait--;return null;}
  let next=ratio;
  if(p90>40){next=Math.max(floor,ratio-.25);fast=0;}
  else if(p90<20){if(++fast>=3){next=Math.min(maxRatio,ratio+.25);fast=0;}}
  else fast=0;
  if(next===ratio)return null;ratio=next;wait=cooldown;return ratio;
 },get ratio(){return ratio;}};
}
