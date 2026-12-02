import {validateProvenance} from './contracts.mjs';
export function timingProvenance(provider,revision) {
 if(provider!=='fixture'&&provider!=='OpenF1') throw new TypeError('Unrecognized timing provider');
 return validateProvenance({kind:provider==='fixture'?'fixture':'measured',provider,revision});
}
export function validateTimingInventory(inventory,provider,revision) {
 timingProvenance(provider,revision);
 if(inventory.revision!==revision||!Array.isArray(inventory.laps)) throw new TypeError('Invalid timing inventory revision');
 const keys=new Set();
 for(const lap of inventory.laps){
  if(!Number.isSafeInteger(lap.driver_number)||!Number.isSafeInteger(lap.lap)||lap.lap<1||lap.lap>53) throw new TypeError('Invalid lap identity');
  const key=lap.driver_number+':'+lap.lap;
  if(keys.has(key)) throw new TypeError('Duplicate lap');
  keys.add(key);
  if(lap.provider!==undefined&&lap.provider!==provider||lap.revision!==undefined&&lap.revision!==revision) throw new TypeError('Mixed timing provenance');
 }
 return inventory;
}
