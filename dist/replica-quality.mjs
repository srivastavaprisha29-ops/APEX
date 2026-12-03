// Only independently reviewed variants may override the original asset.
export function replicaCandidates(entry,{compact=false,saveData=false}={}){
 const order=compact||saveData?['mobile','desktop']:['desktop','mobile'];
 const variants=order.flatMap(key=>{
  const v=entry.variants?.[key];
  if(!v||v.visualReviewed!==true||!v.asset||!/^[a-f0-9]{64}$/.test(v.sha256||''))return [];
  return [{...entry,asset:v.asset,sha256:v.sha256}];
 });
 return [...variants,entry].filter((v,i,all)=>all.findIndex(x=>x.asset===v.asset&&x.sha256===v.sha256)===i);
}
