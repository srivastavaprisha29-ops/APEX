import {conceptOptions,conceptTierPlan,conceptTierName} from './concept-quality.mjs';
import {initMobileLayout, viewerFovForAspect} from './mobile-layout.mjs?v=20270103';
import {createRenderer} from './renderer-factory.mjs';
import {reportFailure} from './resource-loader.mjs';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {disposeVehicleTree,eachMaterial} from './vehicle-lifecycle.mjs';
import {createQualityController} from './render-quality.mjs';
import {replicaCandidates} from './replica-quality.mjs';
import {loadVerifiedVehicle} from './vehicle-assets.mjs';
import {conceptMaterialSpec,studioMaterialSpec} from './vehicle-materials.mjs';
import {SVGRenderer} from 'three/addons/renderers/SVGRenderer.js';
import {technicalParts,references} from './parts-data.js';
import {schematic} from './schematics.js';
import {partFromHit,tooltipPosition} from './inspection.js';
import {cars} from './cars.js';
import {Manipulator} from './gestures.js';
import {DualHands} from './dual-hands.mjs';
import {handHUD,paintHUD,paintSkeleton} from './hand-hud.mjs';
import {HandRoles,observations,recordingSlots,cameraFit} from './hand-tracking.mjs';
let hudState=null;
const dualHands=new DualHands(),handRoles=new HandRoles();
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const mobileLayout=initMobileLayout();
let systems={body:['Bodywork & chassis','The survival cell forms the structural core. Removable bodywork directs airflow around the car and houses the simplified internal assemblies.','STRUCTURE / AERODYNAMICS'],aero:['Wings & floor','Front and rear wings redirect airflow to generate downforce. The floor is another major aerodynamic surface. These shapes illustrate the arrangement, not a regulation-specific design.','AERODYNAMICS'],power:['Power unit','A simplified engine, electric drive and transmission illustrate the powertrain layout behind the cockpit. This is conceptual geometry, not a team engine design.','PROPULSION'],cooling:['Cooling package','Side-mounted radiator assemblies exchange heat with passing air. Packaging and airflow paths balance cooling needs against aerodynamic performance.','THERMAL MANAGEMENT'],suspension:['Suspension','Links connect the wheels to the chassis, locating each wheel and transmitting forces. The displayed linkage is a simplified educational representation.','VEHICLE DYNAMICS'],wheels:['Wheels & tyres','Tyres provide the contact patches that transmit cornering, braking and acceleration forces. Grip depends on load, compound, temperature and track conditions.','MECHANICAL GRIP']};
const originalSystems={...systems};
let replica=false,selectionRevision=0,selectionAbort,conceptTier=null;
const conceptDetail=$('#model-detail');
let conceptDetailPreference=new URLSearchParams(location.search).get('detail');
function setDetailFeedback(message=''){const el=$('#detail-feedback');el.textContent=message;el.hidden=!message;}
function configureConceptDetail({busy=false}={}){const options=conceptOptions({software,compact:compactRenderer});for(const option of conceptDetail.options)option.disabled=!options.includes(option.value);conceptDetail.disabled=busy||software||!bundled;if(conceptTier)conceptDetail.value=conceptTier;}
function beginSelection(){selectionAbort?.abort();selectionAbort=new AbortController();$('#asset-loading').hidden=true;setDetailFeedback();configureConceptDetail();return ++selectionRevision;}
let hovered=null,hoverPointer=null,pointerDragging=false,hoverTick=0,finish='material';
let isolated=false,showLabels=false,bundled=false,tourIndex=-1,wireframe=false;
let scene,camera,renderer,controls,car,groups={},selected=null,paint=[],explode=0,auto=false;
let cameraActive=false,ground,gridLines,software=false,proxyGroups,customAsset=false,accentMesh;const manipulator=new Manipulator();
const compactRenderer = matchMedia('(pointer: coarse), (max-width: 800px)').matches;
const explodedOffsets = {body:[0,1.6,0],aero:[0,.1,0],power:[-.2,.75,0],
  cooling:[0,.75,0],suspension:[0,.25,0],wheels:[0,0,0]};

function init(){scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(35,1,.1,100);camera.position.set(-9,6,10);const chosen=createRenderer({THREE,SVGRenderer,compact:compactRenderer,pixelRatio:devicePixelRatio,shadows:true,fallbackColor:0xcbd1c1});renderer=chosen.renderer;const fallback=chosen.software;software=fallback;if(!fallback){const room=new RoomEnvironment();const pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(room,.04).texture;scene.environmentIntensity=.8;room.dispose();pmrem.dispose();renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;}if(fallback)$('#mode').textContent='SOFTWARE 3D · POINTER CONTROL';$('#scene').append(renderer.domElement);controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.minDistance=4;controls.maxDistance=17;controls.maxPolarAngle=Math.PI*.49;controls.target.set(0,.6,0);scene.add(new THREE.HemisphereLight(0xe4efff,0x8796a5,2.0));const light=new THREE.DirectionalLight(0xf3f6ff,2.2);light.position.set(4,9,4);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-7,right:7,top:7,bottom:-7});scene.add(light);const fill=new THREE.DirectionalLight(0xffffff,1.8);fill.position.set(-5,4,-6);scene.add(fill);const rimLight=new THREE.DirectionalLight(0xc9e8ff,1.5);rimLight.position.set(0,6,-8);scene.add(rimLight);const studioKey=new THREE.DirectionalLight(0xffe4cf,.65);studioKey.position.set(-7,5,3);scene.add(studioKey);const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.13}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;floor.position.y=-.01;ground=floor;if(!fallback)scene.add(floor);const grid=new THREE.GridHelper(30,30,0x546471,0x465762);grid.material.transparent=true;grid.material.opacity=.10;scene.add(grid);gridLines=grid;car=new THREE.Group();scene.add(car);for(const id of Object.keys(systems)){groups[id]=new THREE.Group();groups[id].userData.system=id;car.add(groups[id]);}
const red=new THREE.MeshStandardMaterial({color:0xed392e,roughness:.35,metalness:.28});paint.push(red);const dark=new THREE.MeshStandardMaterial({color:0x202923,roughness:.6,metalness:.25}),metal=new THREE.MeshStandardMaterial({color:0x89948b,metalness:.75,roughness:.3}),rubber=new THREE.MeshStandardMaterial({color:0x171b18,roughness:.95});
function box(id,x,y,z,sx,sy,sz,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;groups[id].add(m);return m}
function rod(id,a,b,r,mat){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),d=bv.clone().sub(av);const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),10),mat);m.position.copy(av.add(bv).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());m.castShadow=true;groups[id].add(m);return m}
// Car faces +X. Deliberately simplified, original educational geometry.
function loft(id,sections,mat){const positions=[],indices=[],n=12;for(const [x,y,w,h]of sections)for(let j=0;j<n;j++){const a=j/n*Math.PI*2;positions.push(x,y+Math.sin(a)*h,Math.cos(a)*w)}for(let i=0;i<sections.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n,c=(i+1)*n+j,d=(i+1)*n+(j+1)%n;indices.push(a,c,b,b,c,d)}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();const m=new THREE.Mesh(geo,mat);m.castShadow=true;groups[id].add(m);return m}
loft('body',[[-2,.65,.12,.1],[-1.2,.78,.4,.25],[-.3,.7,.44,.25],[.7,.65,.32,.2],[1.7,.55,.17,.12],[2.75,.4,.14,.07]],red);
for(const side of [-1,1]){const pod=loft('body',[[-1.8,.55,.13,.08],[-1.1,.58,.34,.24],[0,.65,.38,.24],[.6,.64,.24,.15]],red);pod.position.z=side*.5;}
loft('body',[[-1.8,.85,.08,.08],[-1.15,1.04,.22,.36],[-.65,1.04,.24,.3],[-.4,.88,.16,.12]],red);box('body',.2,.94,0,.8,.13,.65,dark);box('body',.28,1.01,0,.45,.1,.4,dark);
accentMesh=box('body',2.45,.46,0,.45,.055,.3,new THREE.MeshStandardMaterial({color:0xf7c931,roughness:.4}));
for(const z of [-.35,.35]){rod('body',[.65,.98,z],[-.2,1.38,z],.035,dark);rod('body',[-.2,1.38,z],[-.65,1.06,z],.035,dark)}rod('body',[-.2,1.38,-.35],[-.2,1.38,.35],.035,dark);rod('body',[.65,.98,0],[.5,1.3,0],.035,dark);
box('aero',0,.25,0,4.9,.08,1.67,dark);for(let i=0;i<3;i++)box('aero',2.7+i*.14,.27+i*.065,0,.2,.055,2.55,i===0?red:dark);for(const z of [-1.27,1.27])box('aero',2.8,.37,z,.65,.35,.045,red);box('aero',-2.42,1.18,0,.62,.08,1.88,red);box('aero',-2.38,1.38,0,.42,.06,1.88,dark);for(const z of [-.94,.94])box('aero',-2.42,1.18,z,.66,.5,.045,red);for(const z of [-.4,.4])box('aero',-2.15,.8,z,.08,.7,.06,dark);
box('power',-1,.85,0,1.05,.6,.63,metal);box('power',-1.8,.65,0,.65,.35,.4,dark);for(let i=0;i<4;i++){box('power',-.65-i*.23,1.17,-.2,.13,.1,.18,dark);box('power',-.65-i*.23,1.17,.2,.13,.1,.18,dark)}box('power',-.2,.57,0,.42,.25,.6,metal);
for(const z of [-.7,.7]){box('cooling',-.65,.77,z,1.35,.4,.12,metal);for(let i=0;i<12;i++)box('cooling',-1.24+i*.108,.78,z*1.08,.025,.33,.035,dark);}
for(const x of [-1.8,1.85])for(const z of [-1.12,1.12]){for(const y of [.43,.7]){rod('suspension',[x-.48,y,z*.25],[x,.5,z],.022,metal);rod('suspension',[x+.4,y,z*.25],[x,.5,z],.022,metal)}rod('suspension',[x-.25,.9,z*.2],[x,.45,z],.025,dark);const tyre=new THREE.Mesh(new THREE.CylinderGeometry(.49,.49,.43,48),rubber);tyre.rotation.x=Math.PI/2;tyre.position.set(x,.5,z);tyre.castShadow=true;groups.wheels.add(tyre);for(const side of [-1,1]){const rim=new THREE.Mesh(new THREE.CylinderGeometry(.29,.29,.015,32),metal);rim.rotation.x=Math.PI/2;rim.position.set(x,.5,z+side*.223);groups.wheels.add(rim);const ring=new THREE.Mesh(new THREE.TorusGeometry(.395,.012,6,48),new THREE.MeshBasicMaterial({color:0xe4dc73}));ring.position.set(x,.5,z+side*.224);groups.wheels.add(ring)}}
proxyGroups={...groups};Object.values(proxyGroups).forEach(g=>g.visible=true);car.traverse(o=>{if(o.isMesh){o.userData.basePosition=o.position.clone();o.userData.explodeOffset=new THREE.Vector3(o.parent.userData.system==='aero'?Math.sign(o.position.x)*.7:0,0,['wheels','cooling'].includes(o.parent.userData.system)?Math.sign(o.position.z)*1.2:0)}});
car.traverse(o=>{if(o.isMesh)o.material=fallback?new THREE.MeshLambertMaterial({color:o.material.color}):o.material.clone()});paint=[];groups.body.traverse(o=>{if(o.isMesh&&o.material.color.getHex()===0xed392e)paint.push(o.material)});groups.aero.traverse(o=>{if(o.isMesh&&o.material.color.getHex()===0xed392e)paint.push(o.material)});
const resize=()=>{const r=$('#scene').getBoundingClientRect();if(!r.width||!r.height)return;renderer.setSize(r.width,r.height);camera.aspect=r.width/r.height;camera.fov=mobileLayout.isMobile()?viewerFovForAspect(camera.aspect):35;camera.updateProjectionMatrix()};new ResizeObserver(resize).observe($('#scene'));resize();let tap;
const surface = renderer.domElement;
surface.addEventListener('pointermove', event => {
  if (tap?.id === event.pointerId && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) >= 5) {
    tap = null;
    pointerDragging = true;
    clearHover();
  }
  if (event.pointerType !== 'touch') {
    hoverPointer = {x:event.clientX,y:event.clientY,dirty:true};
  }
});
surface.addEventListener('pointerleave', () => {hoverPointer=null;clearHover()});
surface.addEventListener('pointerdown', event => {
  tap = event.isPrimary && event.button === 0
    ? {id:event.pointerId,x:event.clientX,y:event.clientY} : null;
  pointerDragging = !tap;
  clearHover();
});
surface.addEventListener('pointerup', event => {
  if (tap?.id === event.pointerId && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 5) {
    pick(event.clientX,event.clientY);
  }
  tap = null;
  pointerDragging = false;
});
surface.addEventListener('pointercancel', () => {tap=null;pointerDragging=false});
const quality=createQualityController({maxRatio:Math.min(devicePixelRatio,compactRenderer?1.5:2)});function animate(){requestAnimationFrame(animate);if(document.hidden||$('#explore').hidden){quality.reset();return;}if(!software){const next=quality.sample(performance.now());if(next!==null)renderer.setPixelRatio(next);}controls.autoRotate=auto;controls.autoRotateSpeed=.6;controls.update();for(const [id,g]of Object.entries(groups)){g.position.lerp(new THREE.Vector3(...(g.userData.offset||explodedOffsets[id]||[0,0,0])).multiplyScalar(explode),.09);g.traverse(o=>{if(o.isMesh){const active=hovered||selected;const target=finish==='xray'?(active===id?1:.25):(active&&active!==id?.38:1);o.visible=!(isolated&&selected&&selected!==id);eachMaterial(o.material,m=>{if(replica&&finish==='material'){if(m.wireframe!==undefined)m.wireframe=wireframe;return;}if(m.color)styleMaterial(m,id,active===id);if(m.wireframe!==undefined)m.wireframe=wireframe;m.transparent=target<1;m.opacity=target;});if(o.userData.basePosition)o.position.lerp(o.userData.basePosition.clone().addScaledVector(o.userData.explodeOffset,explode),.09)}})}renderer.render(scene,camera);updateLabels();if(hoverPointer&&(hoverPointer.dirty||auto||cameraActive)&&!pointerDragging&&performance.now()-hoverTick>140){hoverTick=performance.now();inspectHover(hoverPointer.x,hoverPointer.y);hoverPointer.dirty=false}}animate();}
function choose(id){if(!systems[id])id=null;selected=selected===id?null:id;hovered=null;$('#hover-tip').hidden=true;showInspector(selected);mobileLayout.revealInspector(selected,selected?systems[selected][0]:'');all('#components button').forEach(b=>b.classList.toggle('selected',b.dataset.id===selected));}
function showInspector(id){const link=$('#atlas-brake-link');if(link){const system=id?.includes('suspension')?'suspension':id?.includes('wheel')?'brakes':'';link.hidden=!system;link.dataset.system=system;link.textContent=system==='suspension'?'Explore suspension and steering ↗':'Explore brake assembly ↗';}$('#part-title').textContent=id?systems[id][0]:'The whole machine.';$('#part-copy').textContent=id?systems[id][1]:(bundled?'Hover over the car to identify a component. Click to pin its engineering notes and sectional schematic.':'Select a system to inspect its role.');$('#part-meta').textContent=id?systems[id][2]:Object.keys(systems).length+' EXPLORABLE SYSTEMS';renderTechnical(id);}
function hitAt(x,y){const rect=renderer.domElement.getBoundingClientRect(),p=new THREE.Vector2((x-rect.left)/rect.width*2-1,-(y-rect.top)/rect.height*2+1),ray=new THREE.Raycaster();scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);ray.setFromCamera(p,camera);for(const hit of ray.intersectObjects(car.children,true)){const id=partFromHit(hit);if(id)return {id,hit}}return null;}
function pick(x,y){const hit=hitAt(x,y);if(hit)choose(hit.id)}
function clearHover(){hovered=null;$('#hover-tip').hidden=true;renderer?.domElement?.style&&(renderer.domElement.style.cursor='grab');if(systems)showInspector(selected)}
function inspectHover(x,y){const result=hitAt(x,y);if(cameraActive){const panel=$('#spatial-target'),detail=$('#spatial-detail'),reticle=$('#spatial-reticle');panel.textContent=result?(technicalParts[result.id]?.title||systems[result.id][0]):'NO TARGET';detail.textContent=result?'Pinch to pin technical notes':'Point at a component to inspect';reticle.hidden=!result;if(result){const r=$('#viewport').getBoundingClientRect();reticle.style.left=(x-r.left)+'px';reticle.style.top=(y-r.top)+'px';}}if(!result){if(hovered)clearHover();return}const id=result.id;if(hovered!==id){hovered=id;showInspector(id);const data=technicalParts[id];$('#hover-title').textContent=data?.title||systems[id][0];$('#hover-category').textContent=systems[id][2];$('#hover-summary').textContent=data?.role||systems[id][1]}const tip=$('#hover-tip');tip.hidden=false;const pos=tooltipPosition(x,y,tip.offsetWidth,tip.offsetHeight,innerWidth,innerHeight);tip.style.left=pos.left+'px';tip.style.top=pos.top+'px';renderer.domElement.style.cursor='pointer';}
function renderTechnical(id){const root=$('#technical-notes'),data=technicalParts[id];root.hidden=!data;root.replaceChildren();if(!data)return;const hint=document.createElement('div');hint.className='inspection-state';hint.textContent=selected===id?'PINNED TECHNICAL NOTES':'PREVIEW · CLICK CAR OR LIST TO PIN';root.append(hint);for(const [title,text]of [['FUNCTION',data.role],['ENGINEERING PRINCIPLE',data.principle],['DESIGN TRADEOFF',data.tradeoff],['INTERACTS WITH',data.coupling]]){const section=document.createElement('section'),h=document.createElement('h3'),p=document.createElement('p');h.textContent=title;p.textContent=text;section.append(h,p);root.append(section)}const details=document.createElement('details');details.open=true;const summary=document.createElement('summary');summary.textContent='Subcomponents / what to inspect';const ul=document.createElement('ul');data.inspect.forEach(text=>{const li=document.createElement('li');li.textContent=text;ul.append(li)});details.append(summary,ul);root.append(details);const drawing=document.createElement('div');drawing.className='technical-drawing';drawing.innerHTML=schematic(data.diagram);const caption=document.createElement('p');caption.textContent='ILLUSTRATIVE SECTION · NOT TO SCALE · NOT TEAM CAD';drawing.append(caption);root.append(drawing);const scope=document.createElement('section');scope.className='model-scope';const h=document.createElement('h3'),p=document.createElement('p');h.textContent='WHAT THIS ASSET ACTUALLY CONTAINS';p.textContent=data.scope;scope.append(h,p);root.append(scope);const refs=document.createElement('section'),heading=document.createElement('h3');heading.textContent='TECHNICAL READING / GENERAL CONTEXT';refs.append(heading);const explore=document.createElement('button');explore.className='engineering-link';explore.textContent='Explore formulas & vehicle dynamics ↗';explore.onclick=()=>window.dispatchEvent(new CustomEvent('apex-engineering',{detail:{topic:data.diagram==='wheel'||data.diagram==='suspension'?'tyres':data.diagram==='exhaust'?'slip':'aero'}}));root.append(explore);for(const [label,url]of references(data)){const a=document.createElement('a');a.textContent=label+' ↗';a.href=url;a.target='_blank';a.rel='noopener';refs.append(a)}root.append(refs);}
function styleMaterial(mat,id,active){if(!mat.userData.studyOriginal)mat.userData.studyOriginal={color:mat.color.getHex(),emissive:mat.emissive?.getHex()||0,metalness:mat.metalness,roughness:mat.roughness};const original=mat.userData.studyOriginal;const rubber=/wheel|tyre|wheels/.test(id),structural=/suspension|halo|exhaust/.test(id),shell=/chassis|sidepod|cover|body/.test(id);const colour=rubber?0x232c33:structural?0xb4c3cb:shell?0x879ba5:0x526775;mat.color.setHex(finish==='material'?original.color:colour);if(mat.emissive)mat.emissive.setHex(active?0x185361:(finish==='material'?(bundled?mat.color.getHex():original.emissive):0x000000));if(mat.metalness!==undefined){mat.metalness=finish==='material'?original.metalness:(rubber?0:structural?.65:.25);mat.roughness=finish==='material'?original.roughness:(rubber?.94:.6)}}
function renderComponents(){ $('#components').replaceChildren();for(const [id,s]of Object.entries(systems)){const b=document.createElement('button');b.dataset.id=id;b.textContent=s[0];b.insertAdjacentHTML('beforeend','<span>↗</span>');b.onclick=()=>choose(id);b.onpointerenter=()=>{hovered=id;showInspector(id)};b.onpointerleave=clearHover;b.onfocus=()=>showInspector(id);$('#components').append(b)}buildLabels();}renderComponents();
try{init()}catch(e){$('#scene-error').hidden=false;reportFailure('viewer','initialize',e);$('#scene-error').textContent='3D could not start. Reload the page to retry.'}
function setExplode(v){if(customAsset&&Object.values(groups).filter(g=>g.children.length).length<2){$('#asset-status').textContent='This asset has no separable named systems. Exploded internals are unavailable.';v=0}explode=THREE.MathUtils.clamp(+v,0,1);if(explode<1e-6)explode=0;else if(explode>1-1e-6)explode=1;v=explode;const percent=Math.round(v*100);$('#explode').value=v;$('#amount').textContent=percent+'%';$('#assembled').classList.toggle('selected',percent===0);$('#exploded').classList.toggle('selected',percent>0)}$('#explode').oninput=e=>setExplode(e.target.value);$('#assembled').onclick=()=>setExplode(0);$('#exploded').onclick=()=>setExplode(1);$('#reset').onclick=()=>{endTour();isolated=false;$('#isolate-part').classList.remove('selected');setExplode(0);selected=null;choose(null);car.rotation.set(0,0,0);car.position.set(0,0,0);car.scale.setScalar(cameraActive?.8:1.2);manipulator.reset();resetDual();camera.position.set(-9,6,10);controls.target.set(0,.6,0);auto=false;$('#auto').textContent='↻ Auto orbit'};$('#auto').onclick=()=>{$('#auto').textContent=(auto=!auto)?'Ⅱ Pause orbit':'↻ Auto orbit'};all('.swatch').forEach(b=>b.onclick=()=>{if(replica)return;finish='material';$('#finish').value='material';paint.forEach(m=>{m.color.set(b.dataset.color);if(m.userData.studyOriginal)m.userData.studyOriginal.color=m.color.getHex()});all('.swatch').forEach(a=>a.classList.toggle('selected',a===b))});all('[data-tab]').forEach(b=>b.onclick=()=>{if(['track','engineering','physics-lap','race-engineering','atlas'].includes(b.dataset.tab)&&(enabled||cameraPending))stop();$('.experience-heading h1').textContent=b.dataset.tab==='explore'?'Explore F1 engineering.':b.dataset.tab==='track'?'Compare cars. Explore circuits.':b.dataset.tab==='engineering'?'From component to equation.':b.dataset.tab==='physics-lap'?'Follow the physics of a lap.':b.dataset.tab==='race-engineering'?'Read the timing data.':'Inspect the engineering.';all('.tab').forEach(t=>t.hidden=t.id!==b.dataset.tab);all('[data-tab]').forEach(a=>a.classList.toggle('active',a.dataset.tab===b.dataset.tab));mobileLayout.updateActiveTab(b.dataset.tab)});
let cameraAttempt=0,landmarker,landmarkerPromise,stream,enabled=false,cameraPending=false,busy=false,trackFrame=0,lastTime=-1,lastProcessed=-Infinity,lastSample=-Infinity,lastFrameAt=-Infinity,stalled=false,trackingErrors=0,lastPinch=null,lastSpread=null,recording=null,records=[],windowFrames=[],service=null,serviceBusy=false,prediction=null,predictionAt=0,lastSelect=0;
const trackingStatus=$('#tracking-status');
function resetTracking(){handRoles.reset();manipulator.reset();resetDual();lastPinch=lastSpread=null;windowFrames=[];prediction=null;}
function clearTracking(message){resetTracking();draw([],[]);trackingStatus.textContent=message;$('#gesture-state').textContent='Hands released / waiting';}
function abortCapture(message){if(recording){recording=null;$('#record-status').textContent=message;}}
function norm(hands){const out=[];for(let i=0;i<2;i++){const h=hands[i];if(!h){out.push(...Array(63).fill(0));continue}const w=h[0],scale=Math.max(Math.hypot(h[9].x-w.x,h[9].y-w.y,h[9].z-w.z),1e-4);out.push(w.x,w.y,w.z);for(const p of h.slice(1))out.push((p.x-w.x)/scale,(p.y-w.y)/scale,(p.z-w.z)/scale)}return out}
function stop(message='Camera stopped. Mouse and touch controls are available.'){
 cameraAttempt++;enabled=false;cameraPending=false;cancelAnimationFrame(trackFrame);trackFrame=0;
 stream?.getTracks().forEach(t=>t.stop());stream=null;
 $('#video').srcObject=null;$('#stage-video').srcObject=null;setCameraScene(false);
 $('#camera').textContent='Enable camera ↗';$('#camera').disabled=false;$('#camera-placeholder').hidden=false;
 resetTracking();draw([],[]);lastTime=-1;lastProcessed=lastSample=lastFrameAt=-Infinity;stalled=false;trackingErrors=0;
 abortCapture('Recording cancelled: camera stopped.');trackingStatus.textContent='Camera off';
 $('#camera-status').textContent=message;$('#mode').textContent=software?'SOFTWARE 3D · POINTER CONTROL':'POINTER CONTROL';
}
async function getLandmarker(){
 if(landmarker)return landmarker;
 if(!landmarkerPromise)landmarkerPromise=(async()=>{
  const {HandLandmarker,FilesetResolver}=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs');
  const files=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm');
  return HandLandmarker.createFromOptions(files,{
   baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'},
   runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.5,minHandPresenceConfidence:.5,minTrackingConfidence:.5
  });
 })().then(value=>landmarker=value).catch(error=>{landmarkerPromise=null;throw error});
 return landmarkerPromise;
}
$('#camera').onclick=async()=>{
 if(enabled||cameraPending){stop();return}
 const button=$('#camera'),status=$('#camera-status'),attempt=++cameraAttempt;
 cameraPending=true;button.textContent='Cancel camera setup';status.textContent='Waiting for camera permission…';
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera access requires HTTPS and a supported browser.');
  const cameraStream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:360},frameRate:{ideal:30}},audio:false});
  if(attempt!==cameraAttempt){cameraStream.getTracks().forEach(track=>track.stop());return}
  stream=cameraStream;
  stream.getVideoTracks()[0]?.addEventListener('ended',()=>{if(attempt===cameraAttempt)stop('Camera disconnected. Reconnect it or continue with mouse and touch.')});
  status.textContent='Loading hand tracking…';
  await getLandmarker();
  if(attempt!==cameraAttempt)return;
  for(const video of [$('#video'),$('#stage-video')]){
   video.srcObject=stream;await video.play();if(attempt!==cameraAttempt)return;
  }
  cameraPending=false;enabled=true;lastTime=-1;lastProcessed=lastSample=-Infinity;lastFrameAt=performance.now();stalled=false;trackingErrors=0;
  resetTracking();setCameraScene(true);mobileLayout.bringViewerIntoView();
  $('#camera-placeholder').hidden=true;button.textContent='Stop camera ■';
  status.textContent='Camera ready. Show your navigation hand or choose a two-hand operation.';
  trackingStatus.textContent='Waiting for hands';
  $('#mode').textContent='HAND CONTROL';
  trackFrame=requestAnimationFrame(now=>track(now,attempt));
 }catch(error){
  if(attempt!==cameraAttempt)return;
  const messages={NotAllowedError:'Camera permission was denied. Allow camera access in your browser to retry.',NotFoundError:'No camera was found. Connect a camera to retry.',NotReadableError:'The camera is unavailable. Close other apps using it and retry.'};
  stop((messages[error.name]||'Camera or hand tracking could not start.')+' You can still explore with mouse or touch.');
 }
};
function track(now,attempt){
 if(!enabled||attempt!==cameraAttempt)return;
 trackFrame=requestAnimationFrame(t=>track(t,attempt));
 const video=$('#video');
 if(document.hidden||video.readyState<2||video.currentTime===lastTime){
  if(!stalled&&now-lastFrameAt>250){stalled=true;clearTracking('Video paused · waiting for a new frame');abortCapture('Recording cancelled: video frame gap. Retry capture.');}
  return;
 }
 if(busy||now-lastProcessed<33)return;
 if(now-lastFrameAt>250||stalled){resetTracking();abortCapture('Recording cancelled: video frame gap. Retry capture.');}
 stalled=false;lastFrameAt=lastProcessed=now;lastTime=video.currentTime;busy=true;
 try{
  const items=observations(landmarker.detectForVideo(video,now));
  const roles=handRoles.update(items,now),hands=items.map(x=>x.points),recognized=roles.filter(Boolean).length;
  const message=hands.length===0?'No hands detected':recognized!==hands.length?'Hand detected · role uncertain':recognized===2?'2 hands tracked':'1 hand tracked · '+roles.find(Boolean);
  if(trackingStatus.textContent!==message)trackingStatus.textContent=message;
  // Keep training and inference at their existing ~15 Hz sample rate. The
  // interactive control and graphics update at up to 30 Hz on fresh frames.
  if(now-lastSample>=60){
   lastSample=now;const slots=recordingSlots(items),frame=norm(slots);windowFrames.push(frame);if(windowFrames.length>32)windowFrames.shift();
   if(recording){
    const elapsed=Math.round(now-(recording.startedAt??=now)),previous=recording.frame_ms.at(-1);
    if(previous!==undefined&&elapsed-previous>250){abortCapture('Recording cancelled: sample gap. Retry capture.');}
    else{recording.frames.push(frame);recording.frame_ms.push(elapsed);recording.hand_masks.push(slots.map(Boolean));$('#record-status').textContent=`Recording ${recording.frames.length}/32 frames…`;
     if(recording.frames.length===32){const {startedAt,...sample}=recording;records.push(sample);recording=null;$('#record-status').textContent=`${records.length} sequences recorded. Export before closing.`}}
   }
  }
  if(service&&windowFrames.length===32&&!serviceBusy&&now-(track.sent||0)>180){track.sent=now;infer()}
  if($('#manipulation').value==='dual')applyDual(hands,roles);
  else if($('#manipulation').value==='natural'){const known=items.map((x,i)=>({points:x.points,side:roles[i]})).filter(x=>x.side).sort((a,b)=>a.side.localeCompare(b.side));applyNatural(known.map(x=>x.points),known.map(x=>x.side));}
  else{
   const known=items.map((x,i)=>({points:x.points,side:roles[i]})).filter(x=>x.side).sort((a,b)=>a.side.localeCompare(b.side)),tracked=known.map(x=>x.points);
   const gate=!service?null:prediction&&now-predictionAt<700&&prediction.confidence>=.8?prediction.label:'idle';
   if(tracked.length===2&&(!service||gate==='zoom')){
    lastPinch=null;const spread=Math.hypot(tracked[0][0].x-tracked[1][0].x,tracked[0][0].y-tracked[1][0].y);
    if(lastSpread!==null){const offset=camera.position.clone().sub(controls.target);offset.multiplyScalar(THREE.MathUtils.clamp(1-(spread-lastSpread)*2,.9,1.1));offset.clampLength(4,17);camera.position.copy(controls.target).add(offset)}lastSpread=spread
   }else{
    lastSpread=null;const h=tracked[0];if(h){const size=Math.hypot(h[9].x-h[0].x,h[9].y-h[0].y),pinch=Math.hypot(h[4].x-h[8].x,h[4].y-h[8].y)<size*.35;
     if(pinch&&(!service||gate==='rotate')){if(lastPinch)car.rotation.y+=(h[8].x-lastPinch.x)*5;lastPinch=h[8]}else lastPinch=null;
     if(service&&gate==='select'&&now-lastSelect>1500){const rect=renderer.domElement.getBoundingClientRect();pick(rect.left+(1-h[8].x)*rect.width,rect.top+h[8].y*rect.height);lastSelect=now}
    }else lastPinch=null;
   }
  }
  draw(hands,roles);trackingErrors=0;
 }catch(error){
  clearTracking('Tracking interrupted · retrying');abortCapture('Recording cancelled: tracking interrupted.');
  if(++trackingErrors>=3)stop('Hand tracking stopped. Retry the camera or continue with mouse and touch.');
 }finally{busy=false}
}
function draw(hands,sides){
 const canvas=$('#hands'),video=$('#video'),w=video.videoWidth||640,h=video.videoHeight||360;
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,w,h);
 if(enabled&&$('#overlay-hands').checked)for(const hand of hands)paintSkeleton(ctx,hand,p=>({x:p.x*w,y:p.y*h}),{width:2});
 drawStage(hands,sides);
}
$('#record').onclick=()=>{if(!enabled){$('#record-status').textContent='Enable the camera in Explore first.';return}if(recording)return;const participant=$('#participant').value.trim(),session=$('#session').value.trim();if(!participant||!session){$('#record-status').textContent='Enter participant and session IDs.';return}recording={participant,session,label:$('#label').value,frames:[],frame_ms:[],hand_masks:[],timestamp:new Date().toISOString(),
  capture:{version:2,width:$('#video').videoWidth,height:$('#video').videoHeight,
    device:$('#capture-device').value,lighting:$('#capture-lighting').value}};$('#record-status').textContent='Recording…'};$('#clear').onclick=()=>{records=[];recording=null;$('#record-status').textContent='Recordings cleared.'};$('#download').onclick=()=>{if(!records.length){$('#record-status').textContent='Record at least one sequence first.';return}const blob=new Blob([JSON.stringify({schema_version:2,features:126,sequence_length:32,normalization:'fixed Left/Right slots; wrist xyz absolute; remaining landmarks wrist-relative / wrist-to-middle-mcp distance; missing hand zero',records})],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='apex-gestures.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
$('#connect').onclick=async()=>{if(service){service=null;prediction=null;$('#connect').textContent='Connect trained model';$('#model-status').textContent='Disconnected · rule controls active';return}try{const url=$('#endpoint').value.replace(/\/$/,'');const res=await fetch(url+'/health',{signal:AbortSignal.timeout(5000)});if(!res.ok)throw Error('Service returned '+res.status);const info=await res.json();if(!info.model_loaded)throw Error('Service has no model loaded');service=url;$('#manipulation').value='trained';resetDual();manipulator.reset();lastPinch=lastSpread=null;$('#connect').textContent='Disconnect model';$('#model-status').textContent=`Connected · ${info.architecture} · landmark sequences sent to this endpoint`;}catch(e){$('#model-status').textContent='Connection failed: '+e.message+' Browser security may block local HTTP from a hosted page; run the viewer locally or use HTTPS.'}};
async function infer(){serviceBusy=true;const attempt=cameraAttempt,endpoint=service;try{const res=await fetch(endpoint+'/predict',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({frames:windowFrames.map(f=>[...f])}),signal:AbortSignal.timeout(2000)});if(!res.ok)throw Error('Inference '+res.status);const next=await res.json();if(attempt!==cameraAttempt||service!==endpoint||!enabled)return;prediction=next;predictionAt=performance.now();$('#model-status').textContent=`${prediction.label} · ${(prediction.confidence*100).toFixed(1)}% confidence`;}catch(e){if(attempt===cameraAttempt&&service===endpoint&&enabled){prediction=null;$('#model-status').textContent='Model unavailable; gestures paused. '+e.message}}finally{serviceBusy=false}}
window.addEventListener('pagehide', () => stop());

function resetDual(){hudState=null;dualHands.reset();resetInspection();}
function applyDual(hands,sides){const {action,cursor,select,waiting}=hudState=dualHands.update(hands,sides,$('#navigation-hand').value,Number($('#gesture-sensitivity').value),$('#spatial-operation').value);applyMotion(action);if(waiting)$('#gesture-state').textContent=waiting==='zoom'?'Show two open palms to zoom':'Pinch both hands to open / close assembly';const marker=$('#hand-cursor');if(!cursor){if(!marker.hidden)resetInspection();return;}const r=renderer.domElement.getBoundingClientRect(),v=$('#viewport').getBoundingClientRect(),vw=$('#video').videoWidth||640,vh=$('#video').videoHeight||360,fit=cameraFit(v.width,v.height,vw,vh);const x=v.left+fit.x+cursor.x*fit.w,y=v.top+fit.y+cursor.y*fit.h;if(x<r.left||x>r.right||y<r.top||y>r.bottom){resetInspection();return;}marker.hidden=false;marker.style.left=(x-v.left)+'px';marker.style.top=(y-v.top)+'px';hoverPointer={x,y,dirty:true};if(select)pick(x,y);else if(performance.now()-hoverTick>70){hoverTick=performance.now();inspectHover(x,y);hoverPointer.dirty=false;}}
function resetInspection(){$('#spatial-reticle').hidden=true;$('#spatial-target').textContent='NO TARGET';$('#spatial-detail').textContent='Point at a component to inspect';$('#hand-cursor').hidden=true;hoverPointer=null;clearHover();}
function setCameraScene(active){$('#spatial-tools').hidden=!active;$('#spatial-panel').hidden=!active;$('#spatial-reticle').hidden=true;$('#viewport').classList.toggle('spatial-studio',active&&$('#spatial-background').getAttribute('aria-pressed')==='true');resetDual();cameraActive=active;$('#viewport').classList.toggle('camera-active',active);$('#stage-video').hidden=!active;$('#stage-hands').hidden=!active;ground.visible=!active;gridLines.visible=!active;car.scale.setScalar(active?.8:1.2);car.position.set(0,0,0);manipulator.reset();controls.enablePan=!active;$('#stage-caption').textContent=active?'CAMERA OVERLAY · '+(bundled?'QVIST CONCEPT':'EDUCATIONAL MODEL'):(bundled?(conceptTier==='fast'?'FAST DETAIL · QVIST 2026 CONCEPT · CC BY 4.0':conceptTier==='proxy'?'LIGHTWEIGHT MODEL · QVIST 2026 CONCEPT':'QVIST 2026 CONCEPT · CC BY 4.0'):'EDUCATIONAL MODEL');$('#gesture-state').textContent=active?'Show your hands · pinch to grab':'Enable camera to bring the car into your view';if(software)renderer.domElement.style.backgroundColor='transparent';}
function applyNatural(hands,sides){applyMotion(manipulator.update(hands,sides));}
function applyMotion(action){const names={idle:'Hands released / waiting',grab:'GRABBED · move your pinched hand',rotate:'ROTATE · move or turn your open palm',scale:'SCALE · move open hands apart / together',explode:'PULL APART · separate or bring pinches together'};$('#gesture-state').textContent=names[action.mode];if(action.mode!=='idle'){auto=false;$('#auto').textContent='↻ Auto orbit';}if(action.dx!==undefined){const h=2*camera.position.distanceTo(controls.target)*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),r=$('#viewport').getBoundingClientRect(),vw=$('#video').videoWidth||640,vh=$('#video').videoHeight||360,fit=Math.min(r.width/vw,r.height/vh),xf=vw*fit/r.width,yf=vh*fit/r.height;const right=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1);car.position.addScaledVector(right,action.dx*h*camera.aspect*xf).addScaledVector(up,action.dy*h*yf);car.position.clampLength(0,6)}if(action.yaw!==undefined){car.rotation.y+=action.yaw;car.rotation.x=THREE.MathUtils.clamp(car.rotation.x+action.pitch,-1.1,1.1);car.rotation.z=THREE.MathUtils.clamp(car.rotation.z+action.roll,-1.4,1.4)}if(action.scaleRatio)car.scale.setScalar(THREE.MathUtils.clamp(car.scale.x*action.scaleRatio,.25,3));if(action.explodeDelta)setExplode(explode+action.explodeDelta);if(action.mode==='scale'||action.mode==='grab'&&action.depthReady)$('#gesture-state').textContent+=' · '+Math.round(car.scale.x/.8*100)+'% scale';}
function drawStage(hands,sides){
 const canvas=$('#stage-hands'),r=$('#viewport').getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),cw=Math.round(r.width*dpr),ch=Math.round(r.height*dpr);
 if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
 const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,r.width,r.height);
 if(!$('#overlay-hands').checked||!enabled)return;
 const fit=cameraFit(r.width,r.height,$('#video').videoWidth||640,$('#video').videoHeight||360);
 const project=p=>({x:fit.x+(1-p.x)*fit.w,y:fit.y+p.y*fit.h});
 const hud=$('#manipulation').value==='dual'&&$('#hand-display').value==='hud';
 hands.forEach((hand,i)=>{paintSkeleton(c,hand,project,{width:hud?2.2:2.8});if(hud)paintHUD(c,handHUD(hand,sides[i],$('#navigation-hand').value,project),hudState)});
}
$('#overlay-hands').onchange=()=>{if(!$('#overlay-hands').checked)draw([],[]);};
$('#navigation-hand').onchange=resetDual;
$('#manipulation').onchange=()=>{resetDual();manipulator.reset();lastPinch=lastSpread=null;$('#gesture-state').textContent=$('#manipulation').value==='trained'?'Trained mode: connect a model in ML Workspace':'Natural controls ready'};
const selector=$('#car-select');for(const c of cars){const option=document.createElement('option');option.value=c.id;option.textContent=c.name+' · '+c.year;selector.append(option)}
function selectCar(id){const c=cars.find(c=>c.id===id);$('#car-name').textContent=c.name;$('#car-team').textContent=c.team+' / '+c.year;$('#car-tag').textContent=c.id.toUpperCase()+' / '+c.year;$('#car-summary').textContent=c.summary;$('#car-source').href=c.source;$('#car-facts').replaceChildren();for(const [name,value]of c.facts){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=value;$('#car-facts').append(dt,dd)}if(!replica&&(!customAsset||bundled)){paint.forEach(m=>{m.color.set(c.color);if(m.userData.studyOriginal)m.userData.studyOriginal.color=m.color.getHex()});if(!customAsset&&accentMesh)accentMesh.material.color.set(c.accent)}all('.swatch').forEach(b=>b.classList.remove('selected'));}
selector.onchange=()=>{selectCar(selector.value);void selectVehicleGeometry(selector.value);};selectCar('qvist');
function disposeCustom(){conceptTier=null;conceptDetail.disabled=true;replica=false;all('.swatch').forEach(b=>b.disabled=false);if(!customAsset)return;disposeVehicleTree(Object.values(groups));for(const g of Object.values(groups))car.remove(g);customAsset=false;bundled=false;systems={...originalSystems};renderComponents();groups={...proxyGroups};Object.values(groups).forEach(g=>{g.visible=true});$('#proxy').hidden=true;$('#model-file').value='';}
$('#proxy').onclick=()=>{beginSelection();disposeCustom();setExplode(0);$('#asset-status').textContent='Restored educational assembly.';$('#asset-note').textContent='Verified car data. Shared educational 3D proxy; not exact team geometry or internal CAD.';selectCar(selector.value)};
$('#model-file').onchange=async e=>{const file=e.target.files[0];if(!file)return;const revision=beginSelection();if(file.size>30*1024*1024){$('#asset-status').textContent='Choose a GLB smaller than 30 MB.';return}$('#asset-status').textContent='Loading local model…';try{const data=await file.arrayBuffer();const manager=new THREE.LoadingManager();manager.setURLModifier(url=>{if(url.startsWith('data:')||url.startsWith('blob:'))return url;throw Error('Only self-contained GLB assets are supported')});const gltf=await new GLTFLoader(manager).parseAsync(data,'');if(revision!==selectionRevision){disposeVehicleTree([gltf.scene]);return;}let invalid=false;gltf.scene.traverse(o=>{if(o.isSkinnedMesh||o.isInstancedMesh)invalid=true});if(invalid)throw Error('Use a static mesh GLB, without skeletal or instanced meshes');const bounds=new THREE.Box3().setFromObject(gltf.scene),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3()),factor=6/Math.max(size.x,size.y,size.z);if(!Number.isFinite(factor)||factor<=0)throw Error('Asset has no valid geometry');const modelRoot=new THREE.Group();modelRoot.add(gltf.scene);modelRoot.scale.setScalar(factor);modelRoot.position.set(-center.x*factor,-bounds.min.y*factor,-center.z*factor);modelRoot.updateMatrixWorld(true);const next={};for(const id of Object.keys(originalSystems)){next[id]=new THREE.Group();next[id].userData.system=id}gltf.scene.traverse(o=>{if(!o.isMesh)return;let names='',parent=o;while(parent){names+=' '+parent.name;parent=parent.parent}names=names.toLowerCase();const id=/wheel|tyre|tire|rim/.test(names)?'wheels':/suspension|wishbone|damper/.test(names)?'suspension':/radiator|cooling/.test(names)?'cooling':/engine|powerunit|gearbox|motor/.test(names)?'power':/wing|floor|diffuser/.test(names)?'aero':'body';const geo=o.geometry.clone().applyMatrix4(o.matrixWorld),src=Array.isArray(o.material)?o.material[0]:o.material;const mat=software?new THREE.MeshLambertMaterial({color:src.color||0xdddddd}):src.clone();next[id].add(new THREE.Mesh(geo,mat))});if(!Object.values(next).some(g=>g.children.length))throw Error('No static mesh found');disposeCustom();Object.values(proxyGroups).forEach(g=>g.visible=false);groups=next;Object.values(groups).forEach(g=>car.add(g));customAsset=true;$('#proxy').hidden=false;setExplode(0);selected=null;choose(null);$('#asset-note').textContent='Your local GLB. Car archive data describes the selected profile; asset accuracy is not verified.';const n=Object.values(groups).filter(g=>g.children.length).length;$('#asset-status').textContent=file.name+' · '+n+' named system groups. '+(n<2?'No separable internals in this asset.':'Component assignment inferred from mesh names; inspect before relying on it.');}catch(err){if(revision===selectionRevision)$('#asset-status').textContent='Could not load asset: '+err.message}};

function buildLabels(){const root=$('#component-labels');if(!root)return;root.replaceChildren();for(const [id,s]of Object.entries(systems)){const b=document.createElement('button');b.textContent=s[0];b.dataset.part=id;b.onclick=()=>choose(id);root.append(b)}}
function updateLabels(){if(!$('#component-labels'))return;for(const el of $('#component-labels').children){const g=groups[el.dataset.part];if(!showLabels||!g?.children.length){el.hidden=true;continue}if(!g.userData.labelCenter)g.userData.labelCenter=new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3()).applyMatrix4(g.matrixWorld.clone().invert());const p=g.localToWorld(g.userData.labelCenter.clone()).project(camera);el.hidden=p.z>1||Math.abs(p.x)>1||Math.abs(p.y)>1;el.style.left=(p.x*.5+.5)*100+'%';el.style.top=(-p.y*.5+.5)*100+'%';el.classList.toggle('selected',selected===el.dataset.part)}}
function flyTo(position,target){camera.position.copy(position);controls.target.copy(target);controls.update()}
all('[data-view]').forEach(b=>b.onclick=()=>{car.rotation.set(0,0,0);car.position.set(0,0,0);car.scale.setScalar(cameraActive?.8:1.2);const poses={perspective:[-9,6,10],side:[0,3,13],top:[0,14,.01]};flyTo(new THREE.Vector3(...poses[b.dataset.view]),new THREE.Vector3(0,.6,0));all('[data-view]').forEach(x=>x.classList.toggle('selected',x===b))});
$('#finish').onchange=e=>{finish=replica?'material':e.target.value;$('#finish').value=finish;all('.swatch').forEach(b=>b.classList.remove('selected'))};
$('#labels').onclick=()=>{showLabels=!showLabels;$('#labels').classList.toggle('selected',showLabels)};
$('#wireframe').onclick=()=>{wireframe=!wireframe;$('#wireframe').classList.toggle('selected',wireframe)};
$('#isolate-part').onclick=()=>{if(!selected){$('#part-copy').textContent='Select a component first, then isolate it.';return}isolated=!isolated;$('#isolate-part').classList.toggle('selected',isolated)};
$('#show-all').onclick=()=>{endTour();isolated=false;selected=null;choose(null);$('#isolate-part').classList.remove('selected')};
$('#focus-part').onclick=()=>{if(!selected&&hovered){selected=hovered;showInspector(selected)}if(!selected)return;const g=groups[selected];const box=new THREE.Box3().setFromObject(g),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()).length(),direction=camera.position.clone().sub(controls.target).normalize();flyTo(center.clone().addScaledVector(direction,Math.max(4,size*1.4)),center)};
const expandButton = $('#fullscreen');
const viewport = $('#viewport');
const isExpanded = () => document.fullscreenElement === viewport
  || document.body.classList.contains('viewer-expanded');

function syncExpandButton() {
  expandButton.textContent = isExpanded() ? 'Exit expanded view' : '⛶ Expand';
  expandButton.setAttribute('aria-pressed', String(isExpanded()));
}

function closeExpandedViewer() {
  document.body.classList.remove('viewer-expanded');
  syncExpandButton();
}

expandButton.addEventListener('click', async () => {
  if (document.fullscreenElement === viewport) {
    await document.exitFullscreen();
    return;
  }
  if (isExpanded()) {
    closeExpandedViewer();
    return;
  }
  if (document.fullscreenEnabled && viewport.requestFullscreen) {
    try {
      await viewport.requestFullscreen();
      return;
    } catch {
      // Use the in-page layout when native fullscreen is denied.
    }
  }
  document.body.classList.add('viewer-expanded');
  syncExpandButton();
});
document.addEventListener('fullscreenchange', syncExpandButton);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.body.classList.contains('viewer-expanded')) {
    closeExpandedViewer();
    expandButton.focus();
  }
});
for (const button of document.querySelectorAll('[data-tab]')) {
  button.addEventListener('click', closeExpandedViewer);
}
syncExpandButton();
$('#camera-launch').onclick=()=>{$('nav [data-tab=explore]').click();$('#camera-settings').open=true;$('#camera').focus()};
const tourOrder=['front-wing','chassis','left-sidepod','engine-cover','floor','rear-wing'];
function advanceTour(){const ids=bundled?tourOrder:Object.keys(systems);tourIndex=(tourIndex+1)%ids.length;selected=null;choose(ids[tourIndex]);setExplode(.45);$('#tour-step').hidden=false;$('#tour-next').hidden=false;$('#tour-step').textContent='GUIDED EXPLORATION / '+(tourIndex+1)+' OF '+ids.length;}
function endTour(){tourIndex=-1;$('#tour-step').hidden=true;$('#tour-next').hidden=true;$('#tour').textContent='Guided tour ↗'}
$('#tour').onclick=()=>{if(tourIndex>=0){endTour();return}tourIndex=-1;advanceTour();$('#tour').textContent='Exit tour ×'};$('#tour-next').onclick=advanceTour;
const descriptions={
'front-wing':['Front wing','Layered wing elements redirect the incoming airflow. Inspect how the curved surfaces meet the nose and endplates.','AERODYNAMICS',[-1.4,.15,0]],
'chassis':['Nose & chassis','The central structure ties the nose, cockpit and rear body together. The model illustrates its outer form rather than its structural laminate.','STRUCTURE',[0,.2,0]],
'front-left-wheel':['Front left wheel','The tyre contact patch transmits braking and cornering forces. The visible mesh is an exterior assembly.','RUNNING GEAR',[-.15,.1,1.1]],
'front-right-wheel':['Front right wheel','Explore the wheel and tyre exterior. Tyre compound and temperature influence grip; this viewer does not simulate them.','RUNNING GEAR',[-.15,.1,-1.1]],
'front-suspension':['Front suspension','Links locate the front wheels and transfer forces to the chassis. Individual suspension settings are not provided by this concept asset.','VEHICLE DYNAMICS',[-.1,.6,0]],
'left-sidepod':['Left sidepod','This outer bodywork guides airflow beside the cockpit. Its display separation cut is illustrative; no full radiator assembly is included.','BODYWORK',[0,.5,1.1]],
'right-sidepod':['Right sidepod','The sidepod exterior is separable for inspection. It does not expose verified team cooling hardware.','BODYWORK',[0,.5,-1.1]],
'floor':['Floor & diffuser','Explore the underbody surface and rear diffuser shape. The actual pressure distribution would require aerodynamic analysis.','UNDERBODY',[0,-.25,0]],
'halo':['Halo','The cockpit protection structure surrounds the driver opening. This mesh illustrates its shape, not its certified material properties.','COCKPIT',[0,1.2,0]],
'engine-cover':['Airbox & engine cover','The raised air intake and removable outer cover form the visible powertrain enclosure. The source does not contain a complete engine underneath.','BODYWORK',[.3,1.5,0]],
'rear-suspension':['Rear suspension','The rear linkage connects the chassis and rear wheel assemblies. Inspect the relationship of its visible members.','VEHICLE DYNAMICS',[.2,.5,0]],
'rear-left-wheel':['Rear left wheel','Rear tyre and wheel exterior, displayed as one assembly. Pull it outward to inspect the surrounding running gear.','RUNNING GEAR',[.2,.1,1.1]],
'rear-right-wheel':['Rear right wheel','Rear wheel assembly. Exploded positions are educational display offsets rather than service instructions.','RUNNING GEAR',[.2,.1,-1.1]],
'rear-wing':['Rear wing','Layered rear wing surfaces provide an aerodynamic load. Inspect the elements and endplates from the side and top.','AERODYNAMICS',[1.3,.8,0]],
'mirrors':['Mirrors','Small exterior mirror housings sit alongside the cockpit. Their supports also interact with the passing airflow.','COCKPIT',[0,.7,.1]],
'exhaust':['Exhaust outlet','The visible outlet marks the rearward path of exhaust gases. There is no complete internal engine model attached to it.','POWERTRAIN EXTERIOR',[1.1,.4,0]]};

const conceptFiles={fast:'models/car-surface-preview.glb.gz',full:'models/car.glb.gz',proxy:'models/car-preview.glb'};
function prepareConcept(source){
  const next={},nextSystems={};
  try{
    const box=new THREE.Box3().setFromObject(source),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()),factor=6.3/Math.max(size.x,size.y,size.z);
    if(!Number.isFinite(factor)||factor<=0||!Number.isFinite(center.x+center.y+center.z))throw Error('Invalid concept bounds');
    const root=new THREE.Group();root.add(source);root.scale.setScalar(factor);root.position.set(-center.x*factor,-box.min.y*factor,-center.z*factor);root.updateMatrixWorld(true);
    for(const [id,d]of Object.entries(descriptions)){next[id]=new THREE.Group();next[id].userData={system:id,offset:d[3]};nextSystems[id]=d.slice(0,3)}
    source.traverse(o=>{
      if(!o.isMesh)return;let ancestor=o;while(ancestor&&!next[ancestor.name])ancestor=ancestor.parent;
      if(!ancestor)throw Error('Unmapped concept mesh '+o.name);
      const geo=o.geometry.clone();if(!software&&!geo.getAttribute('normal'))geo.computeVertexNormals();geo.applyMatrix4(o.matrixWorld);
      const spec=studioMaterialSpec(ancestor.name),m=software?new THREE.MeshBasicMaterial({color:spec.color}):new THREE.MeshPhysicalMaterial({...spec,emissive:spec.color,toneMapped:true});
      m.vertexColors=false;m.side=THREE.DoubleSide;const mesh=new THREE.Mesh(geo,m);mesh.castShadow=true;next[ancestor.name].add(mesh);
    });
    if(Object.values(next).some(g=>!g.children.length))throw Error('Concept missing named assembly');
    return {next,nextSystems};
  }catch(error){disposeVehicleTree(Object.values(next));throw error;}
  finally{disposeVehicleTree([source]);}
}
function conceptCaption(tier){
  if(selector.value!=='qvist')return 'PROFILE DATA ONLY · SHARED EDUCATIONAL GEOMETRY';
  return tier==='proxy'?'LIGHTWEIGHT MODEL · QVIST 2026 CONCEPT':tier==='fast'?'FAST DETAIL · QVIST 2026 CONCEPT · CC BY 4.0':'QVIST 2026 CONCEPT · CC BY 4.0';
}
async function loadConcept(revision=selectionRevision){
  const signal=selectionAbort?.signal;
  const current=bundled?conceptTier:null,connection=navigator.connection;
  const tiers=conceptTierPlan({software,compact:compactRenderer,requested:conceptDetailPreference,current,saveData:connection?.saveData,effectiveType:connection?.effectiveType,deviceMemory:navigator.deviceMemory,hardwareConcurrency:navigator.hardwareConcurrency});
  const requested=tiers[0];
  configureConceptDetail({busy:true});
  $('#asset-loading').hidden=false;$('#asset-loading').textContent='Loading '+conceptTierName[requested].toLowerCase()+'…';
  setDetailFeedback(current||customAsset?'Loading '+conceptTierName[requested].toLowerCase()+'… current car stays visible.':'');
  if(!customAsset){Object.values(proxyGroups).forEach(g=>g.visible=true);$('#stage-caption').textContent='EDUCATIONAL ASSEMBLY · LOADING CONCEPT';}
  let lastError,prepared,tier;
  try{
    for(const candidate of tiers){
      if(revision!==selectionRevision)return;
      let source;
      try{
        const response=await fetch(conceptFiles[candidate],{signal});
        if(!response.ok||!response.body)throw Error('Concept asset '+response.status);
        const bytes=candidate==='proxy'?await response.arrayBuffer():await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        if(revision!==selectionRevision)return;
        const loaded=await new GLTFLoader().parseAsync(bytes,'');source=loaded.scene;
        if(revision!==selectionRevision){disposeVehicleTree([source]);return;}
        prepared=prepareConcept(source);source=null;tier=candidate;break;
      }catch(error){lastError=error;if(revision!==selectionRevision)return;}
    }
    if(!prepared)throw lastError||Error('Concept unavailable');
    if(revision!==selectionRevision){disposeVehicleTree(Object.values(prepared.next));return;}
    // Commit only once validation and independent geometry preparation have succeeded.
    const pinned=current&&prepared.nextSystems[selected]?selected:null;
    const wasIsolated=Boolean(pinned&&isolated);
    const studyColour=$('#liveries .swatch.selected')?.dataset.color;
    const priorColour=current&&paint.length?(paint[0].userData.studyOriginal?.color??paint[0].color.getHex()):null;
    const profileColour=selector.value!=='qvist'?cars.find(c=>c.id===selector.value)?.color:null;
    disposeCustom();
    Object.values(proxyGroups).forEach(g=>g.visible=false);
    groups=prepared.next;systems=prepared.nextSystems;customAsset=true;bundled=true;
    Object.values(groups).forEach(g=>{car.add(g);g.position.set(...g.userData.offset).multiplyScalar(explode);});
    paint=[];for(const g of Object.values(groups))g.traverse(o=>{if(o.isMesh&&['chassis','left-sidepod','right-sidepod','engine-cover'].includes(g.userData.system))paint.push(o.material)});
    const colour=studyColour??priorColour??profileColour;
    if(colour!==null&&colour!==undefined)paint.forEach(m=>m.color.set(colour));
    isolated=wasIsolated;$('#isolate-part').classList.toggle('selected',isolated);
    renderComponents();selected=null;choose(pinned);
    if(!current&&!cameraActive)car.scale.setScalar(1.2);
    $('#proxy').hidden=true;
    $('#asset-note').textContent='Qvist 2026 concept. Detailed exterior; illustrative seams. No complete internal engine. Team profiles change reference data, not this geometry.';
    conceptTier=tier;configureConceptDetail();
    $('#asset-status').textContent=tier==='proxy'?'Lightweight model: simplified surfaces and small details.':tier==='fast'?'Fast-detail licensed model loaded. Simplified surfaces; '+(compactRenderer?'switch to Lightweight to reduce rendering cost.':'switch to Full detail for fine geometry.'):'Full-detail licensed model loaded.';
    $('#stage-caption').textContent=conceptCaption(tier);
    setDetailFeedback(tier!==requested?conceptTierName[requested]+' unavailable. '+conceptTierName[tier]+' loaded instead.':'');
  }catch(error){
    if(revision!==selectionRevision)return;
    reportFailure('viewer','asset',error);
    if(bundled&&conceptTier){
      configureConceptDetail();
      setDetailFeedback(conceptTierName[requested]+' unavailable. '+conceptTierName[conceptTier]+' retained; retry when ready.');
      $('#asset-status').textContent='Requested detail unavailable; previous concept retained.';
    }else{
      if(!customAsset)Object.values(proxyGroups).forEach(g=>g.visible=true);
      $('#stage-caption').textContent='EDUCATIONAL GEOMETRY · CONCEPT UNAVAILABLE';
      $('#asset-status').textContent='Model unavailable. Educational assembly remains available.';
      setDetailFeedback('Concept unavailable; educational assembly remains visible.');
      // Allow retry in WebGL even when the first concept download failed.
      configureConceptDetail();if(!software&&!customAsset){conceptDetail.disabled=false;conceptDetail.value='';}
    }
  }finally{if(revision===selectionRevision)$('#asset-loading').hidden=true;}
}
conceptDetail.onchange=()=>{const requested=conceptDetail.value;if(!conceptOptions({software,compact:compactRenderer}).includes(requested)||requested===conceptTier)return;conceptDetailPreference=requested;void loadConcept(beginSelection());};
async function selectVehicleGeometry(id){
 const revision=beginSelection(),signal=selectionAbort.signal;
 try{
  const response=await fetch('models/vehicle-catalog.json',{signal});
  if(!response.ok)throw Error('Catalog unavailable');
  const catalog=await response.json();
  if(revision!==selectionRevision)return;
  const entry=catalog.vehicles.find(v=>v.id===id);
  if(entry?.status!=='verified-replica'){
   if(replica){disposeCustom();await loadConcept(revision);}else if(!customAsset){await loadConcept(revision);}
   if(revision===selectionRevision&&bundled)$('#stage-caption').textContent=conceptCaption(conceptTier);
   return;
  }
  if(software)throw Error('Textured replica requires WebGL');
  let loaded,lastError;
  for(const candidate of replicaCandidates(entry,{compact:compactRenderer,saveData:navigator.connection?.saveData})){try{loaded=await loadVerifiedVehicle(candidate,{loader:new GLTFLoader(),fetcher:url=>fetch(url,{signal}),onProgress:({received,total})=>{if(revision===selectionRevision)$('#asset-status').textContent=total?'Loading vehicle '+Math.min(100,Math.round(received/total*100))+'%':'Loading vehicle '+(received/1048576).toFixed(1)+' MB';}});break;}catch(error){lastError=error;if(revision!==selectionRevision)return;}}
  if(!loaded)throw lastError||Error('No reviewed asset available');
  if(revision!==selectionRevision){disposeVehicleTree([loaded.scene]);return;}
  const root=loaded.scene;
  const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  const factor=6.3/Math.max(size.x,size.y,size.z);
  if(!Number.isFinite(factor)||factor<=0){disposeVehicleTree([root]);throw Error('Invalid replica bounds');}
  root.scale.multiplyScalar(factor);root.position.sub(center.multiplyScalar(factor));root.position.y+=size.y*factor/2;
  const group=new THREE.Group();group.userData.system='body';group.add(root);
  disposeCustom();Object.values(proxyGroups).forEach(g=>g.visible=false);
  groups={body:group};systems={body:['Vehicle exterior','Original mapped replica exterior; internal systems not verified.','EXTERIOR']};
  car.add(group);customAsset=true;replica=true;bundled=false;paint=[];finish='material';$('#finish').value='material';
  all('.swatch').forEach(b=>b.disabled=true);setExplode(0);renderComponents();choose(null);
  $('#stage-caption').textContent=id.toUpperCase()+' · REVIEWED REPLICA';
  $('#asset-status').textContent='Original mapped livery loaded';
  $('#asset-note').textContent=entry.creator+' · '+entry.license+' · '+entry.livery.variant;
  $('#proxy').hidden=false;
 }catch(error){
  if(revision!==selectionRevision)return;
  if(replica){disposeCustom();await loadConcept(revision);}
  if(revision!==selectionRevision)return;
  $('#stage-caption').textContent='REPLICA UNAVAILABLE · EDUCATIONAL GEOMETRY';
  $('#asset-status').textContent='Replica unavailable; original team geometry not displayed.';
 }
}
loadConcept(beginSelection());

$('#spatial-background').onclick=()=>{const button=$('#spatial-background'),studio=button.getAttribute('aria-pressed')!=='true';button.setAttribute('aria-pressed',String(studio));button.textContent=studio?'Studio background':'Camera background';$('#viewport').classList.toggle('spatial-studio',cameraActive&&studio);};
$('#spatial-exit').onclick=()=>stop();

$('#spatial-operation').onchange=()=>{resetDual();$('#gesture-state').textContent=$('#spatial-operation').value==='zoom'?'Show two open palms · spread to zoom':$('#spatial-operation').value==='assembly'?'Pinch both hands · pull apart to open assembly':$('#spatial-operation').value==='auto'?'Automatic gestures ready':'Navigation / inspection ready';};

if($('#atlas-brake-link'))$('#atlas-brake-link').onclick=()=>{const system=$('#atlas-brake-link').dataset.system;if(!system)return;const picker=$('#atlas-system');picker.value=system;picker.dispatchEvent(new Event('change'));$('nav [data-tab=atlas]').click();};
$('#atlas-return').onclick=()=>$('nav [data-tab=explore]').click();
