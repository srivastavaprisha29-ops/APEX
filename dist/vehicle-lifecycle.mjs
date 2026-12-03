export function eachMaterial(material,visit){for(const m of Array.isArray(material)?material:[material])if(m)visit(m);}
export function disposeVehicleTree(roots){
 const geometries=new Set(),materials=new Set(),textures=new Set();
 for(const root of roots)root.traverse(o=>{if(!o.isMesh)return;if(o.geometry)geometries.add(o.geometry);eachMaterial(o.material,m=>{materials.add(m);for(const value of Object.values(m))if(value?.isTexture)textures.add(value);});});
 for(const t of textures)t.dispose();
 for(const m of materials)m.dispose();
 for(const g of geometries)g.dispose();
 return {geometries:geometries.size,materials:materials.size,textures:textures.size};
}
