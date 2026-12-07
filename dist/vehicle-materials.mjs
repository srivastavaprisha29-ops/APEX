// Educational concept palette only; never override authentic mapped liveries.
export function conceptMaterialSpec(id){
 if(/wheel/.test(id))return {color:0x30343b,metalness:0,roughness:.92};
 if(/floor|halo/.test(id))return {color:0x343b44,metalness:.12,roughness:.58};
 if(/suspension|exhaust/.test(id))return {color:0x929da8,metalness:.72,roughness:.32};
 return {color:0xd82d36,metalness:.18,roughness:.28};
}

export function studioMaterialSpec(id){const base=conceptMaterialSpec(id);const rubber=/wheel/.test(id),metal=/suspension|exhaust/.test(id),carbon=/floor|halo/.test(id);return {...base,clearcoat:rubber||metal?0:carbon?.25:.85,clearcoatRoughness:carbon?.45:.22,envMapIntensity:rubber?.25:metal?1.15:.85,emissiveIntensity:rubber?.06:.12};}
