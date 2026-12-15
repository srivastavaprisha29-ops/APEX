import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
const parts=[["disc","Brake disc","Rotating carbon-carbon friction surface","disc"],["caliper","Caliper","Hydraulic clamping assembly","caliper"],["pads","Pads","Friction elements on either side of disc","pads"],["hub","Hub","Transfers braking torque to wheel","hub"],["duct","Cooling duct","Directs air toward brake assembly","duct"]];
const host=document.querySelector('#atlas-view'), select=document.querySelector('#atlas-part'), detail=document.querySelector('#atlas-detail'), spread=document.querySelector('#atlas-spread');
let renderer,scene,camera,controls,groups=[];
function describe(){const p=parts.find(x=>x[0]===select.value);detail.textContent=p[2];groups.forEach(g=>g.traverse(o=>{if(o.isMesh)o.material.emissive.setHex(g.name===p[0]?0x442211:0)}))}
function init(){if(renderer)return;try{renderer=new THREE.WebGLRenderer({antialias:true});}catch{host.textContent='3D requires WebGL; component descriptions remain available.';return}renderer.setSize(host.clientWidth||600,360);renderer.setPixelRatio(Math.min(devicePixelRatio,2));host.append(renderer.domElement);scene=new THREE.Scene();scene.background=new THREE.Color(0x161b23);camera=new THREE.PerspectiveCamera(40,(host.clientWidth||600)/360,.1,100);camera.position.set(5,4,6);controls=new OrbitControls(camera,renderer.domElement);scene.add(new THREE.HemisphereLight(0xffffff,0x333333,2));const light=new THREE.DirectionalLight(0xffffff,3);light.position.set(4,6,5);scene.add(light);
function mesh(g,geo,color,x=0,y=0,z=0){const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.65}));m.position.set(x,y,z);g.add(m);return m}
for(const [id] of parts){const g=new THREE.Group();g.name=id;scene.add(g);groups.push(g);
if(id==='disc'){const shape=new THREE.Shape();shape.absarc(0,0,1.25,0,Math.PI*2,false);const hole=new THREE.Path();hole.absarc(0,0,.55,0,Math.PI*2,true);shape.holes.push(hole);const m=mesh(g,new THREE.ExtrudeGeometry(shape,{depth:.18,bevelEnabled:false,curveSegments:64}),0x44474a,0,0,-.09);}
if(id==='hub'){const m=mesh(g,new THREE.CylinderGeometry(.48,.48,.5,48),0x9aa3ae);m.rotation.x=Math.PI/2;for(let i=0;i<5;i++){const a=i*2*Math.PI/5;const bolt=mesh(g,new THREE.CylinderGeometry(.065,.065,.65,12),0xc9c9c9,.34*Math.cos(a),.34*Math.sin(a),0);bolt.rotation.x=Math.PI/2}}
if(id==='caliper'){for(const z of [-.35,.35])mesh(g,new THREE.BoxGeometry(.55,.8,.3),0xc93c27,1.1,0,z);mesh(g,new THREE.BoxGeometry(.24,.8,.8),0xc93c27,1.46,0,0)}
if(id==='pads')for(const z of [-.16,.16])mesh(g,new THREE.BoxGeometry(.32,.65,.09),0x806a45,1.05,0,z);
if(id==='duct')mesh(g,new THREE.BoxGeometry(.55,.4,.7),0x333c48,-1.5,0,0);
}
spread.oninput=()=>{const v=Number(spread.value);groups.forEach((g,i)=>g.position.z=(i-2)*v*.65)};describe();renderer.setAnimationLoop(()=>{if(!host.getClientRects().length)return;controls.update();renderer.render(scene,camera)})}
for(const [id,name] of parts){const o=document.createElement('option');o.value=id;o.textContent=name;select.append(o)}select.onchange=describe;document.querySelector('[data-tab="atlas"]').addEventListener('click',()=>requestAnimationFrame(init));describe();
