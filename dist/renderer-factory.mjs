/** Dependency-injected renderer selection, shared by garage and track. */
export function createRenderer({THREE,SVGRenderer,compact=false,pixelRatio=1,shadows=false,fallbackColor}){
 let renderer;
 try{
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(pixelRatio,compact?1.5:2));
  if(shadows){renderer.shadowMap.enabled=!compact;renderer.shadowMap.type=THREE.PCFSoftShadowMap;}
  renderer.setClearColor(0,0);
  return {renderer,software:false};
 }catch(error){
  renderer?.dispose?.();
  renderer=new SVGRenderer();
  renderer.setQuality('low');
  if(fallbackColor!==undefined)renderer.setClearColor(fallbackColor,0);
  return {renderer,software:true};
 }
}
