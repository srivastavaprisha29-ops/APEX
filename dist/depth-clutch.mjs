// Relative apparent palm scale, not metric camera depth.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export class DepthClutch {
 constructor(){this.reset()}
 reset(){this.samples=[];this.filtered=null;this.anchor=null;this.applied=0}
 update(size,active){
 if(!active||!Number.isFinite(size)||size<.025){this.reset();return {ratio:1,ready:false}}
 this.samples.push(Math.log(size));if(this.samples.length>5)this.samples.shift();
 if(this.samples.length<5)return {ratio:1,ready:false};
 const median=[...this.samples].sort((a,b)=>a-b)[2];
 this.filtered=this.filtered===null?median:this.filtered+.25*(median-this.filtered);
 if(this.anchor===null)this.anchor=this.filtered;
 const delta=this.filtered-this.anchor;
 const target=Math.abs(delta)<.045?0:Math.sign(delta)*(Math.abs(delta)-.045);
 const step=clamp(target-this.applied,-.025,.025);this.applied+=step;
 return {ratio:Math.exp(step),ready:true,relative:Math.exp(this.applied)};
 }
}
