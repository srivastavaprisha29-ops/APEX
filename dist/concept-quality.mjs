// Geometry quality and renderer quality are independent: mobile WebGL can load
// the surface-preserving fast asset without enabling desktop shadows or DPI.
export function conceptOptions({software=false,compact=false}={}) {
  return software ? ['proxy'] : compact ? ['fast','proxy'] : ['fast','full','proxy'];
}
export function initialConceptTier({software=false,compact=false,requested,saveData=false,effectiveType,deviceMemory,hardwareConcurrency}={}) {
  const options=conceptOptions({software,compact});
  if(software)return 'proxy';
  if(options.includes(requested))return requested;
  if(compact&&requested==='full')return 'fast';
  const constrained=saveData||['slow-2g','2g'].includes(effectiveType)||
    (Number.isFinite(deviceMemory)&&deviceMemory>0&&deviceMemory<=2)||
    (Number.isFinite(hardwareConcurrency)&&hardwareConcurrency>0&&hardwareConcurrency<=2);
  return constrained?'proxy':'fast';
}
export function conceptTierPlan({software=false,compact=false,requested,current=null,...hints}={}) {
  const tier=initialConceptTier({software,compact,requested,...hints});
  // Explicit swaps never discard an already loaded model because a download failed.
  if(current||tier==='proxy')return [tier];
  if(compact)return [tier,'proxy'];
  return [tier,tier==='fast'?'full':'fast','proxy'];
}
export const conceptTierName={proxy:'Lightweight',fast:'Fast detail',full:'Full detail'};
