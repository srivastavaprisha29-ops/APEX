// Educational concept palette only; never override authentic mapped liveries.
export function conceptMaterialSpec(id){
 if(/wheel/.test(id))return {color:0x30343b,metalness:0,roughness:.92};
 if(/floor|halo/.test(id))return {color:0x343b44,metalness:.12,roughness:.58};
 if(/suspension|exhaust/.test(id))return {color:0x929da8,metalness:.72,roughness:.32};
 return {color:0xd82d36,metalness:.18,roughness:.28};
}
