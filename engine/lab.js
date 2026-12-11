import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {installBelt,lockGuide,applyMaps} from './finishes.js';
import {settleTape,tapePath,initialTapeLength,tapeRadius} from './tape-contact.js';
import {buildSetting} from './setting.js';
import {liveTidel} from './tidel-physics.js';
import {setupTidel} from './tidel.js';
import {handles} from './handles.js';
import * as T from 'three';
import * as C from 'cannon-es';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {titles,rig,vec,jacobian} from './rigs.js';
export function mountInspector(root,{embedded=false}={}){
const events=new AbortController(),listen={signal:events.signal};
let animationFrame=0,disposed=false;
const el=id=>root.querySelector('#'+id),stage=el('stage'),status=t=>el('status').textContent=t;
const render=new T.WebGLRenderer({antialias:true});render.setPixelRatio(Math.min(devicePixelRatio,embedded?1.25:1.75));stage.prepend(render.domElement);
let onScreen=true;
const visibility=embedded?new IntersectionObserver(([entry])=>{onScreen=entry.isIntersecting}):null;
visibility?.observe(stage);
const scene=new T.Scene();scene.background=new T.Color(0xcacac5);
const studio=new RoomEnvironment(),prefilter=new T.PMREMGenerator(render);const environment=prefilter.fromScene(studio,.04);scene.environment=environment.texture;scene.environmentIntensity=.75;studio.dispose();prefilter.dispose();
const camera=new T.PerspectiveCamera(39,1,.001,100),orbit=new OrbitControls(camera,render.domElement);orbit.enableDamping=true;
scene.add(new T.HemisphereLight(0xf2fff9,0xac9a85,2.3));const sun=new T.DirectionalLight(0xfff6df,2.6);sun.position.set(4,6,3);scene.add(sun);
const ray=new T.Raycaster(),loader=new GLTFLoader(),clock=new T.Clock();
const tether=new T.Line(new T.BufferGeometry().setFromPoints([vec(),vec()]),new T.LineBasicMaterial({color:0xe6e6de,depthTest:false}));scene.add(tether);tether.visible=false;tether.frustumCulled=false;
let lab=null,serial=0,drag=null,driveSign=0,flight=null,tracking=null,lag=0;
const toC=v=>new C.Vec3(v.x,v.y,v.z),toT=v=>vec(v.x,v.y,v.z);
const asBox=e=>new T.Box3(vec(...e[0]),vec(...e[1]));
function message(err){if(disposed)return;console.error(err);status('Could not open asset · '+err.message)}
function clear(){el("film").pause();release();observed=null;el('response').hidden=true;flight=tracking=null;if(!lab)return;for(const tex of lab.textures?.values()||[])tex.dispose();for(const d of lab.dots)d.button.remove();lab.objects.traverse(o=>{o.geometry?.dispose();if(o.material){for(const m of [].concat(o.material))m.dispose()}});if(lab.meta.inspectionParts){const textures=new Set();for(const mesh of lab.meshes)for(const material of [].concat(mesh.material||[]))for(const value of Object.values(material))if(value?.isTexture)textures.add(value);for(const t of textures)t.dispose()}scene.remove(lab.objects);lab=null}
function anchor(k,lab){const rows=lab.meta.boxes[k],best=rows.find(e=>/WorkingTop|OutsideJaw|Grip|DrawerFront|ToeBlade|HandGrip|Handwheel|OverlapPlate/i.test(e[2]));return best?asBox(best):lab.bounds[k]}
function worldPoint(key,point){return lab.rig.parts[key]?point.clone().applyMatrix4(lab.rig.parts[key].pose()):point.clone()}
function focus(key){if(!lab)return;const a=key?anchor(key,lab):lab.box,rest=a.getCenter(vec()),target=key?worldPoint(key,rest):rest;
 const direction=lab.direction;
 const range=key?Math.max(lab.size*.17,Math.min(lab.size*1.65,a.getSize(vec()).length()*1.95)):lab.size*1.9;
 flight={key,rest,direction,range,target,position:target.clone().addScaledVector(direction,range)};tracking=key?{key,rest,prev:target.clone()}:null;
}
function collider(k,rows){const l=lab,part=l.rig.parts[k],body=new C.Body({mass:0,type:part?C.Body.KINEMATIC:C.Body.STATIC});
 const preferred=/WorkingTop|OutsideJaw|JawPlate|FrontPlate|ToeBlade|ForkBlade|Loop|TrayBottom|DrawerBottom/i;
 const volume=e=>{const v=asBox(e).getSize(vec());return v.x*v.y*v.z};
 const ordered=rows.slice().sort((a,b)=>Number(preferred.test(b[2]))-Number(preferred.test(a[2]))||volume(b)-volume(a)).slice(0,k==='base'?36:14);
 for(const row of ordered){const b=asBox(row),s=b.getSize(vec()).multiplyScalar(.5);s.max(vec(1,1,1).multiplyScalar(l.size*.00018));body.addShape(new C.Box(toC(s)),toC(b.getCenter(vec())))}
  if(k===l.rig.belt){body.material=new C.Material({friction:0});body.position.y=.0015}
 body.labKey=k;body.collisionFilterGroup=2;body.collisionFilterMask=1;l.world.addBody(body);l.proxies[k]=body;
}
async function load(id){
 const token=++serial;clear();const url=new URL(location.href);url.searchParams.set("asset",id);history.replaceState(history.state,"",url);el('assets').value=id;el('views').replaceChildren();el('note').textContent='';el('values').textContent='';el('title').textContent=titles[id];status('Loading geometry…');
 const preview=embedded && id==='forklift';
 const [g,meta]=await Promise.all([loader.loadAsync('models/'+id+(preview?'-embed':'')+'.glb'),fetch('models/'+id+'.json').then(r=>{if(!r.ok)throw Error('Missing asset data');return r.json()})]);
 let winding=null;if(id==='roll-up-door'){const w=await (await fetch('models/winding.json')).json();const [name,file]=Object.entries(w.poses)[0];winding={name,data:new Float32Array(await (await fetch('models/'+file)).arrayBuffer()),height:w.height}}
 if(token!==serial){g.scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});return}
 const objects=new T.Group();scene.add(objects);objects.add(g.scene);const box=new T.Box3().setFromObject(g.scene),size=Math.max(...box.getSize(vec()).toArray()),r=rig(id,meta);
 lab={id,meta,objects,box,size,rig:r,bounds:{},proxies:{},meshes:[],dots:[],goods:[],world:new C.World({gravity:new C.Vec3(0,-9.81,0),allowSleep:false}),direction:(id==='tidel-paper-towel'?vec(-1.6,.28,.65):vec(.84,.6,1.55)).normalize(),winding};
 root.dataset.asset=id;
 const l=lab,inspection=Array.isArray(meta.inspectionParts);
 render.toneMapping=inspection?T.ACESFilmicToneMapping:T.NoToneMapping;
 render.toneMappingExposure=inspection?.85:1;
 for(const id of ['simulationPanel','jointPanel','gripsPanel'])el(id).hidden=inspection;
 el('tidelPanel').hidden=!inspection;
 el('filmLinkText').textContent=inspection?'Watch simulation':'Watch cinematic';
 el('filmTitle').textContent=inspection?'Isaac Sim recording':'Cinematic';
 l.world.solver.iterations=18;l.world.defaultContactMaterial.friction=.48;
 g.scene.traverse(o=>{if(!o.isMesh)return;const n=o.userData.name||o.name,k=n.split('__')[0].replaceAll('~','/');o.userData.key=k;o.matrixAutoUpdate=false;l.meshes.push(o);
 if(winding&&n===winding.name){winding.mesh=o;const attr=o.geometry.attributes.position;winding.rest=attr.array.slice();if(winding.data.length!==49*winding.rest.length)throw Error('Curtain topology mismatch');o.frustumCulled=false}});
 if(!inspection)applyMaps(l,preview);if(winding&&!winding.mesh)throw Error('Curtain winding geometry missing');
   if(id==='tape-dispenser')installTape(l);
 if(id==='tape-measure'){l.blade=new T.Mesh(new T.BoxGeometry(1,.00045,.0248),new T.MeshStandardMaterial({color:0xe3b747,roughness:.46}));l.objects.add(l.blade);l.blade.position.y=.004}
 for(const [k,rows] of Object.entries(meta.boxes)){const b=new T.Box3();for(const e of rows)b.union(asBox(e));l.bounds[k]=b;if(!/Curtain|HandChain|ReturnSpring|(?:Main|Free)(?:Link|Hub|Sheave)/.test(k))collider(k,rows)}
  if(winding){const rail=Object.keys(meta.boxes).find(k=>k.endsWith('/BottomAssembly')),rb=l.bounds[rail],mid=rb.getCenter(vec()),half=rb.getSize(vec()).multiplyScalar(.5);
 const shape=new C.Box(new C.Vec3(half.x,winding.height/2,Math.max(.004,half.z*.4))),b=new C.Body({mass:0,shape});b.position.set(mid.x,rb.max.y+winding.height/2,mid.z);b.labKey='curtainSurface';b.collisionFilterGroup=2;b.collisionFilterMask=1;l.world.addBody(b);winding.wall={b,shape,top:rb.max.y+winding.height}}
 l.setting=inspection?{kind:'Source geometry'}:buildSetting(l);el('setting').textContent=l.setting.kind;
 camera.near=size*.0005;camera.far=size*80;camera.updateProjectionMatrix();orbit.minDistance=size*.025;orbit.maxDistance=size*9;orbit.target.copy(box.getCenter(vec()));camera.position.copy(orbit.target).addScaledVector(l.direction,size*1.9);orbit.update();
 el('note').textContent=r.note;el('motor').hidden=(!r.drive&&id!=='bench-vise')||id==='conveyor';
 el('forward').textContent=id==='bench-vise'?'Hold to open':'Hold +';el('back').textContent=id==='bench-vise'?'Hold to close':'Hold −';
 el('beltSwitch').hidden=id!=='conveyor';el('beltSwitch').textContent='Start motor';el('beltSwitch').setAttribute('aria-pressed','false');el('calView').hidden=id!=='dial-caliper';el('calSelect').value='dial';
 el('film').pause();el('film').src='films/'+id+'.mp4';el('film').load();if(id==='conveyor')installBelt(l);if(id==='tape-measure')lockGuide(l);
 if(inspection){
   setupTidel(l,el,(bounds)=>{
     const target=bounds.getCenter(vec()),size=bounds.getSize(vec()).length();
     flight={target,position:target.clone().addScaledVector(l.direction,size*1.55)};
   });
   l.live=liveTidel(l);
   el('gripsPanel').hidden=false;
   el('tidelPlayback').hidden=id!=='tidel-sponge';
   el('tidelReplay').checked=false;
   const setPlayback=()=>{
     release();const replay=id==='tidel-sponge'&&el('tidelReplay').checked;
     l.live.playback(replay);
     for(const mesh of l.meshes)mesh.morphTargetInfluences?.fill(0);
     el('tidelSamples').hidden=!replay;
     if(replay)el('tidelStep').oninput();
     el('gripsPanel').hidden=replay;
     status(replay?'Recorded deformation':'Drag a grip or the visible surface');
   };
   el('tidelReplay').onchange=setPlayback;
   el('tidelReset').onclick=()=>{el('tidelReplay').checked=false;setPlayback();focus(null)};
   setPlayback();
   el('setting').textContent='Live physics';
   el('note').textContent={
     'tidel-sponge':'The bottom layer is held against the support. Press or pull the foam to deform the elastic lattice.',
     'tidel-cable':'Both plugs can move. Pull a plug or the jacket to bend the 30-segment cable against the support plane.',
     'tidel-towel':'Lift a corner of the cloth, then release it. Gravity, stretch, shear and bending constraints act on the fabric.',
     'tidel-paper-towel':'Pull the free end to unroll the paper. Release and grab again to draw out more.'
   }[id]+' This is a reduced browser model. Watch simulation shows the native Isaac run.';
 }
 for(const [index,h] of (inspection?l.live.grips:handles(l)).entries()){
   const dot=document.createElement('button'),row=document.createElement('button');
   dot.className='dot';dot.textContent=index+1;dot.title=h.label;row.className='handle';
   if(h.spin){dot.classList.add('turn-arrow');dot.textContent=h.spin>0?'↶':'↷'}
   const number=document.createElement('b');number.textContent=dot.textContent;row.append(number,h.label);
   for(const button of [dot,row]){button.setAttribute('aria-label',(h.spin?'Hold: ':'Grab ')+h.label);button.onpointerdown=e=>beginGrip(e,h);button.onkeydown=e=>{
     if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(!h.node)observe(h);const sign=['ArrowRight','ArrowUp'].includes(e.key)?1:-1;
     if(h.node){if(!l.live.paused)l.live.force(h.part,h.node.p,vec(sign*.06,.04,0));return}if(h.body)h.body.applyImpulse(new C.Vec3(sign*h.body.mass*.15,0,0));else h.coord.force+=(h.spin||sign)*h.coord.m*h.coord.rate*40;
   }}
   el('views').append(row);el('dots').append(dot);h.button=dot;l.dots.push(h);
 }
 status('Drag a grip to apply force');lag=0;sync();return l
}
function sync(){
 const l=lab;if(l.live){l.live.render();return}if(l.beltPhase)l.beltPhase.value=l.rig.drive.q*.0185;for(const o of l.meshes){const p=l.rig.parts[o.userData.key];if(p){o.matrix.copy(p.pose());o.matrixWorldNeedsUpdate=true}}
 if(l.tape){
   const t=l.tape,geometry=t.strip.geometry,positions=geometry.attributes.position,path=tapePath(t,l.setting.worktop);
   path.forEach((p,i)=>{positions.setXYZ(i*2,p.x,p.y,p.z-.02);positions.setXYZ(i*2+1,p.x,p.y,p.z+.02)});
   positions.needsUpdate=true;geometry.setDrawRange(0,6*(path.length-1));t.roll.rotation.z=l.rig.coords[0].q;
 } if(l.blade){const q=l.rig.coords[0].q;l.blade.scale.x=Math.max(.00001,q);l.blade.position.x=q/2-.001}const w=l.winding;if(w){const q=l.rig.coords[0].q;if(w.last!==q){const a=w.mesh.geometry.attributes.position,t=q/w.height*48,i=Math.min(47,Math.floor(t)),f=t-i,n=a.array.length;for(let j=0;j<n;j++)a.array[j]=w.rest[j]+(1-f)*w.data[i*n+j]+f*w.data[(i+1)*n+j];a.needsUpdate=true;w.last=q}}
 for(const g of l.goods){g.mesh.position.copy(g.body.position);g.mesh.quaternion.copy(g.body.quaternion)}
}
function spawnBlock(){
 if(!lab)return;const l=lab,k=l.rig.deck||l.rig.belt||Object.keys(l.rig.parts).find(k=>k.endsWith(l.id==='pallet-jack'?'/LiftFrame':'/ForkRight'));let a=k?anchor(k,l):l.box;
 if(l.id==='pallet-jack')a=asBox(l.meta.boxes[k].find(e=>e[2]==='FoldedChannel'));
 if(k?.endsWith('/Weighing'))a=asBox(l.meta.boxes[k].find(e=>e[2]==='WorkingTop'));
 const pos=a.getCenter(vec());pos.y=a.max.y;const where=k?worldPoint(k,pos):pos,h=l.size*(l.id==='conveyor'?.028:.046);
 if(l.id==='conveyor')where.x=-.55;where.y+=h*2.6;const mass=l.id==='platform-scale'?8:Math.max(.02,Math.min(8,h**3*2400));
 const body=new C.Body({mass,shape:new C.Box(new C.Vec3(h,h,h)),position:toC(where),material:new C.Material({friction:.48}),linearDamping:.04,angularDamping:.13});l.world.addBody(body);
 const mesh=new T.Mesh(new T.BoxGeometry(2*h,2*h,2*h),new T.MeshStandardMaterial({color:0xe0aa67,roughness:.8}));mesh.userData.cargo=body;l.objects.add(mesh);l.goods.push({mesh,body});status('Loose test block · '+mass.toFixed(2)+' kg');return body
}
function installTape(l){
 const key=Object.keys(l.rig.parts).find(k=>k.endsWith('Carrier')),center=vec(...l.meta.origins[key]);const rim=new T.Shape();rim.absarc(0,0,tapeRadius,0,Math.PI*2,false);const hole=new T.Path();hole.absarc(0,0,.039,0,Math.PI*2,true);rim.holes.push(hole);
 const roll=new T.Mesh(new T.ExtrudeGeometry(rim,{depth:.048,bevelEnabled:false,curveSegments:36}),new T.MeshStandardMaterial({color:0xb98646,roughness:.48}));roll.position.copy(center);roll.position.z-=.024;l.objects.add(roll);
 const rows=l.meta.boxes[Object.keys(l.rig.parts).find(k=>k.endsWith('PressureRoller'))],box=asBox(rows[0]),eye=box.getCenter(vec());eye.x=box.max.x;
 const body=new C.Body({mass:.008,fixedRotation:true,shape:new C.Box(new C.Vec3(.006,.0015,.02)),position:toC(eye.clone().add(vec(initialTapeLength,0,0))),linearDamping:.22});l.world.addBody(body);
 const tab=new T.Mesh(new T.BoxGeometry(.012,.003,.04),new T.MeshStandardMaterial({color:0xe2ac63,side:T.DoubleSide}));tab.userData.cargo=body;l.goods.push({mesh:tab,body});l.objects.add(tab);
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.BufferAttribute(new Float32Array(24),3));geom.setIndex([0,1,2,1,3,2,2,3,4,3,5,4,4,5,6,5,7,6]);const strip=new T.Mesh(geom,new T.MeshBasicMaterial({color:0xd2a56c,side:T.DoubleSide,transparent:true,opacity:.76}));strip.frustumCulled=false;l.objects.add(strip);l.tape={eye,body,strip,roll,center}
}
function projectForce(part,rest,force){for(const c of part.deps)c.force+=jacobian(part,c,rest).dot(force)}
function physics(dt){
 if(lab.live){lab.live.step(dt);return}
 const l=lab,r=l.rig;if(r.drive&&!(drag?.grip?.spin&&drag.grip.coord===r.drive))r.drive.force+=(l.motorOn?1:driveSign)*r.drive.m*r.drive.rate*12;
 const turn=drag?.grip?.spin?drag.grip:null;
 if(turn||(l.id==='bench-vise'&&driveSign)){
   const joint=turn?.coord||r.coords[0],speed=(turn?.spin||driveSign)*(turn?.speed||joint.rate);
   joint.force+=joint.m*(10*(speed-joint.v)+joint.drag*joint.v);
 }
 if(drag?.grip&&!drag.body){
   const h=drag.grip,c=h.coord,j=jacobian(r.parts[h.key],c,h.rest);
   const n=j.length();
   if(!h.spin&&n>1e-8){const stiffness=l.id==='locking-pliers'?(h.key.endsWith('ReleaseLever')?52000:2200):l.id==='tape-measure'&&h.key.endsWith('/FloatingHook')?2200:175;const torque=c.m*(stiffness*(drag.goal-c.q)-1.6*Math.sqrt(stiffness)*c.v);
     const pullLimit=h.key.endsWith('/MovingHandle')?8:drag.limit;const applied=T.MathUtils.clamp(torque/n,-drag.limit,pullLimit);
     if(l.id==='bench-vise')c.force+=n*applied;else projectForce(r.parts[h.key],h.rest,j.multiplyScalar(applied/n))}
 }else if(drag){if(drag.body){const b=drag.body,p=b.pointToWorldFrame(drag.local),vel=new C.Vec3();b.getVelocityAtWorldPoint(p,vel);const stiffness=drag.grip&&b===l.tape?.body?1450:140;const f=drag.target.clone().sub(toT(p)).multiplyScalar(stiffness).addScaledVector(toT(vel),-1.6*Math.sqrt(stiffness)).multiplyScalar(b.mass);b.applyForce(toC(f),p.vsub(b.position))}
 else {const part=r.parts[drag.key],point=drag.rest.clone().applyMatrix4(part.pose()),diff=drag.target.clone().sub(point);const velocity=vec();let inverseMass=0;for(const c of part.deps){const j=jacobian(part,c,drag.rest);inverseMass+=j.lengthSq()/c.m;velocity.addScaledVector(j,c.v)}if(inverseMass>1e-10){const force=diff.multiplyScalar(165).addScaledVector(velocity,-20).divideScalar(inverseMass);force.clampLength(0,l.size<.5?90:350);projectForce(part,drag.rest,force)}}}
 r.step(dt);if(l.winding){const w=l.winding,{b,shape,top}=w.wall,half=Math.max(.001,(w.height-r.coords[0].q)/2);if(Math.abs(shape.halfExtents.y-half)>1e-7){shape.halfExtents.y=half;shape.updateConvexPolyhedronRepresentation();shape.updateBoundingSphereRadius();b.updateBoundingRadius();b.position.y=top-half;b.aabbNeedsUpdate=true}}
 for(const [k,p] of Object.entries(r.parts)){const b=l.proxies[k];if(!b)continue;const pos=vec(),quat=new T.Quaternion();p.pose().decompose(pos,quat,vec());b.velocity.copy(toC(pos).vsub(b.position).scale(1/dt));const last=new T.Quaternion().copy(b.quaternion),delta=quat.clone().multiply(last.invert());if(delta.w<0)delta.set(-delta.x,-delta.y,-delta.z,-delta.w);const s=Math.sqrt(delta.x**2+delta.y**2+delta.z**2);b.angularVelocity.set(0,0,0);if(s>1e-9){const w=2*Math.atan2(s,delta.w)/(s*dt);b.angularVelocity.set(delta.x*w,delta.y*w,delta.z*w)}}
 const previousTab=l.tape && toT(l.tape.body.position);
 l.world.step(dt);
 if(previousTab)settleTape(l.tape,r.coords[0],l.setting,previousTab,drag?.body===l.tape.body,dt);
 for(const ct of l.world.contacts){const first=ct.bi.labKey!==undefined,b=first?ct.bi:ct.bj,other=first?ct.bj:ct.bi;if(!other.mass)continue;const k=b.labKey,part=r.parts[k],f=Math.max(0,ct.multiplier||0);
 if(k===r.belt){const speed=r.drive.v*.0185;const force=T.MathUtils.clamp(other.mass*(speed-other.velocity.x)*12,-.65*f,.65*f);other.force.x+=force;r.drive.contact-=force*.0185}
 if(part&&f){const pt=toT(b.position.vadd(first?ct.ri:ct.rj)),rest=pt.clone().applyMatrix4(part.pose().invert()),force=toT(ct.ni).multiplyScalar((first?-1:1)*f);for(const c of part.deps)c.contact+=force.dot(jacobian(part,c,rest))}
 }
}
function release(){lab?.live?.release();if(drag||driveSign)expiry=performance.now()+1800;drag=null;driveSign=0;tether.visible=false;orbit.enabled=true}
function pointerRay(ev){const rect=render.domElement.getBoundingClientRect();ray.setFromCamera(new T.Vector2(2*(ev.clientX-rect.left)/rect.width-1,1-2*(ev.clientY-rect.top)/rect.height),camera)}
function hits(ev){pointerRay(ev);return ray.intersectObjects([...lab.meshes,...lab.goods.map(g=>g.mesh)],false)}
const cv=render.domElement;
cv.addEventListener('pointerdown',ev=>{if(!lab||ev.button!==0||ev.shiftKey)return;const hit=hits(ev)[0];if(!hit)return;
 if(lab.live){
   if(lab.live.paused)return;
   const visibleHit=hits(ev).find(h=>h.object.visible);
   if(!visibleHit)return;
   const part=visibleHit.object.userData.partLabel,node=lab.live.nearest(part,visibleHit.point);
   if(!node)return;
   ev.stopImmediatePropagation();beginGrip(ev,{part,node,label:part});return;
 }
 const k=hit.object.userData.key,body=hit.object.userData.cargo,part=lab.rig.parts[k];if(!body&&!part)return;
 if((lab.id==='bench-vise'&&k?.endsWith('/SlidingBar'))||(lab.id==='locking-pliers'&&k?.endsWith('/MovingHandle'))){ev.stopImmediatePropagation();beginGrip(ev,lab.dots[0]);return}ev.stopImmediatePropagation();cv.setPointerCapture(ev.pointerId);flight=null;orbit.enabled=false;
 const plane=new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(vec()),hit.point);
 drag={plane,target:hit.point.clone(),body,key:k,pointer:ev.pointerId};
 if(body){drag.local=body.pointToLocalFrame(toC(hit.point));tracking={body,prev:toT(body.position)}}else{drag.rest=hit.point.clone().applyMatrix4(part.pose().invert());tracking={key:k,rest:drag.rest.clone(),prev:hit.point.clone()}}
 observe(body?lab.dots.find(h=>h.body===body)||effectFor('cargo',body):effectFor(k));status(body?'Moving loose part':part.c.name);
},true);
window.addEventListener('pointermove',ev=>{if(!drag||ev.pointerId!==drag.pointer)return;
 if(lab.id==='tidel-paper-towel' && !(ev.buttons&1)){release();return}
 if(drag.grip?.node){pointerRay(ev);const p=ray.ray.intersectPlane(drag.plane,vec());if(p)drag.target.copy(p).add(drag.offset);return}
 if(drag.grip&&drag.body){const d=drag,travel=(ev.clientX-d.x)*d.dx+(ev.clientY-d.y)*d.dy;d.target.copy(d.start).addScaledVector(vec(1,0,0),travel*d.units)}else if(drag.grip&&!drag.body){
   const d=drag,amount=(ev.clientX-d.x)*d.dx+(ev.clientY-d.y)*d.dy;
   if(d.grip.spin)return;const c=d.grip.coord,travel=c.hi-c.lo,extra=lab.id==='locking-pliers'?travel*.8:0;d.goal=T.MathUtils.clamp(d.initial+amount*(extra?travel/105:d.units),c.lo-extra,c.hi+extra);
   const p=worldPoint(d.key,d.rest),j=jacobian(lab.rig.parts[d.key],d.grip.coord,d.rest);
   d.target.copy(p).addScaledVector(j,d.goal-d.grip.coord.q);
 }else{pointerRay(ev);const pt=ray.ray.intersectPlane(drag.plane,vec());if(pt)drag.target.copy(pt).add(drag.offset||vec())}
},listen);
for(const event of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(event,e=>{
 if(drag?.pointer!==e.pointerId)return;
 // A paper grab can lose DOM capture while the primary button is still
 // down. Window-level movement continues to drive this same contact.
 if(event==='lostpointercapture' && lab?.id==='tidel-paper-towel' && (e.buttons&1))return;
 release();
},listen);
window.addEventListener('blur',()=>{if(drag&&lab?.id==='tidel-paper-towel')release()},listen);
window.addEventListener('blur',release,listen);orbit.addEventListener('start',()=>{flight=null});
for(const [id,sign] of [['forward',1],['back',-1]]){const b=el(id);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);driveSign=sign;if(lab){const d=lab.dots.find(d=>d.coord===lab.rig.drive)||lab.dots[0];observe(d);tracking={key:d.key,rest:d.rest,prev:worldPoint(d.key,d.rest)}}};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{driveSign=0;expiry=performance.now()+1800}}

el('beltSwitch').onclick=()=>{if(lab?.id!=='conveyor')return;lab.motorOn=!lab.motorOn;el('beltSwitch').textContent=lab.motorOn?'Stop motor':'Start motor';el('beltSwitch').setAttribute('aria-pressed',String(lab.motorOn));observe(lab.dots[0])};
el('calSelect').onchange=()=>{if(lab?.id==='dial-caliper')observe(lab.dots[0])};

el('frameAsset').onclick=()=>focus(null);
el('assets').onchange=e=>load(e.target.value).catch(message);el('reset').onclick=()=>load(el('assets').value).catch(message);el('block').onclick=spawnBlock;
const resize=new ResizeObserver(()=>{const w=stage.clientWidth,h=stage.clientHeight;render.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()});resize.observe(stage);
let observed=null,expiry=0,baseline=null;
const responseCamera=new T.PerspectiveCamera(34,1,.001,100);
function handlePoint(h){if(h.node)return h.node.p.clone();return h.body?toT(h.body.position):worldPoint(h.key,h.rest)}
function effectFor(key,body){
 if(body)return {body,effect:null,caption:'Loose block'};
 const p=lab.rig.parts[key];
 return lab.dots.find(h=>h.key===key)||lab.dots.find(h=>h.coord===p?.c)||lab.dots[0];
}
function observe(h){
  if(!h)return;
 const now=performance.now(),panel=el('response');
 if(observed!==h||now>expiry||drag||driveSign){
   baseline=null;
   const contact=h.node||h.body||h.rest?handlePoint(h):null;
   panel.classList.toggle('left',contact&&contact.project(camera).x>.12);
 }
 observed=h;expiry=now+1800;el('responseLabel').textContent=h.caption;panel.hidden=false;
}
function beginGrip(ev,h){
 if(ev.button!==0||drag||lab.live?.paused)return;ev.preventDefault();ev.currentTarget.setPointerCapture(ev.pointerId);flight=null;orbit.enabled=false;
 const pt=handlePoint(h),plane=new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(vec()),pt);
 if(h.node){
   pointerRay(ev);const pointer=ray.ray.intersectPlane(plane,vec())||pt;
   drag={grip:h,pointer:ev.pointerId,plane,target:pt.clone(),offset:pt.clone().sub(pointer)};
   drag.liveNode=h.node;lab.live.grab(drag.liveNode,drag.target);observe({...h,node:drag.liveNode});status(h.label+' · release to let go');return;
 }
 drag={grip:h,body:h.body,key:h.key,pointer:ev.pointerId,plane,target:pt.clone(),rest:h.rest};
  if(h.body){const start=pt.clone().project(camera),end=pt.clone().add(vec(.01,0,0)).project(camera),dx=(end.x-start.x)*stage.clientWidth/2,dy=(start.y-end.y)*stage.clientHeight/2,length=Math.hypot(dx,dy);Object.assign(drag,{start:pt.clone(),x:ev.clientX,y:ev.clientY,dx:length>1?dx/length:1,dy:length>1?dy/length:0,units:length>1?.01/length:lab.size/stage.clientHeight});pointerRay(ev);const hit=ray.ray.intersectPlane(plane,vec())||pt;drag.offset=pt.clone().sub(hit);drag.local=new C.Vec3();tracking={body:h.body,prev:pt.clone()}}
 else{
   const c=h.coord,j=jacobian(lab.rig.parts[h.key],c,h.rest),dist=pt.distanceTo(camera.position),mpp=2*dist*Math.tan(T.MathUtils.degToRad(camera.fov/2))/stage.clientHeight;
   const start=pt.clone().project(camera),end=pt.clone().addScaledVector(j,.0001).project(camera);
   let dx=(end.x-start.x)*stage.clientWidth,dy=(start.y-end.y)*stage.clientHeight,m=Math.hypot(dx,dy);
   if(m<.00001||m*mpp/.0002<j.length()*.15){dx=1;dy=0;m=1}
   const units=Math.min(mpp/Math.max(j.length(),1e-8),(c.hi-c.lo)/85);
   Object.assign(drag,{x:ev.clientX,y:ev.clientY,dx:dx/m,dy:dy/m,units,initial:c.q,goal:c.q,limit:lab.size<.5?90:350});
   tracking=h.paired?null:{key:h.key,rest:h.rest,prev:pt.clone()};
 }
 observe(h);const dir=drag.body?'':Math.abs(drag.dx)>.75?' · drag left or right':Math.abs(drag.dy)>.75?' · drag up or down':' · drag diagonally';status(h.spin?h.label+' · release to stop':h.label+dir);
}
function drawResponse(){
 const panel=el('response');
 if(!observed||(!drag&&!driveSign&&!lab.motorOn&&performance.now()>expiry)){panel.hidden=true;return}
 panel.hidden=false;
 if(observed.node){
   const n=observed.node;
   el('responseLabel').textContent=observed.part+' · '+(1000*n.p.distanceTo(n.rest)).toFixed(1)+' mm from rest';
   responseCamera.position.copy(n.p).addScaledVector(vec(-.5,.35,1).normalize(),lab.size*(lab.id==='tidel-cable'?.24:.85));
   responseCamera.lookAt(n.p);
   renderDetail(panel,[]);return;
 }
  const l=lab,h=observed,size=l.size,beltView=h.caption==='Belt and load';
 const cargo=beltView?l.goods.at(-1)?.body:null;
 const rollerView=l.id==='dial-caliper'&&el('calSelect').value==='roller',key=rollerView?Object.keys(l.bounds).find(k=>k.endsWith('/ThumbRoll')):beltView&&!cargo?h.key:h.effect,box=key&&l.bounds[key];
 let target=box?worldPoint(key,box.getCenter(vec())):toT(h.body.position);
 const axle=box&&l.meta.origins[key]&&(l.id==='dial-caliper'||l.id==='tape-dispenser');
 if(axle){const center=key.endsWith('/PressureRoller')?box.getCenter(vec()):vec(...l.meta.origins[key]);target=worldPoint(key,center)}
 // Keep some stationary geometry in view for judging displacement.
  const body=cargo||(!box&&h.body),subject=body||key,point=body?toT(body.position):target.clone();
 const rotation=body?new T.Quaternion().copy(body.quaternion):l.rig.parts[key]?new T.Quaternion().setFromRotationMatrix(l.rig.parts[key].pose()):new T.Quaternion();
 if(!baseline||baseline.subject!==subject)baseline={subject,point:point.clone(),rotation:rotation.clone()};
 const mm=1000*point.distanceTo(baseline.point),deg=T.MathUtils.radToDeg(rotation.angleTo(baseline.rotation));
 const title=rollerView?'Toothed thumb roller':beltView&&!cargo?(key.includes('TensionEnd')?'Return roller':'Drive roller'):h.caption;
 el('responseLabel').textContent=title+'  ·  '+(deg>.05?deg.toFixed(1)+'°':'')+(deg>.05&&mm>.05?' / ':'')+(deg<=.05||mm>.05?mm.toFixed(mm<10?2:1)+' mm':'');
 if(!axle&&box&&l.rig.parts[key])target.lerp(box.getCenter(vec()),.16);
 let width=box?box.getSize(vec()).length():size*.3;
 if(h.caption==='Dial indicator')width=rollerView?.022:size*.20;
 if(h.caption==='Curtain winding'){target.x=l.box.max.x*.72;width=size*.37}
 if(h.caption==='Belt and load'&&l.goods.length){target=toT(l.goods.at(-1).body.position);width=size*.40}
 const angle=h.caption==='Moving jaw'?vec(.35,.31,1):h.caption==='Dial indicator'?vec(.02,.06,1):h.caption==='Curtain winding'?vec(1,.4,.55):h.caption==='Moving jaw'||h.caption==='Jaw opening'?vec(.12,.28,1):vec(-.38,.50,1);
 if(h.caption==='Chain and sheave'){target.z+=.085;width=.31}
 if(h.caption==='Moving jaw'){
   const face=l.meta.boxes[h.effect].find(row=>row[2]==='FrontForging'),b=asBox(face),rest=b.getCenter(vec());rest.y=b.max.y-.012;rest.x=b.min.x+.003;
   target=worldPoint(h.effect,rest);width=.135;
 }
 const range=Math.max(size*.10,Math.min(size*2,width*1.68));
 responseCamera.position.copy(target).addScaledVector(angle.normalize(),range);responseCamera.lookAt(target);
  const casing=l.id==='tool-drawer'&&h.caption!=='Wheel rotation'?l.meshes.filter(mesh=>mesh.userData.key==='base'&&mesh.visible):[];
 renderDetail(panel,casing);
}
function renderDetail(panel,casing){
 const size=lab.size;
 const w=stage.clientWidth,height=stage.clientHeight,pw=panel.clientWidth,ph=panel.clientHeight;
 responseCamera.aspect=pw/ph;responseCamera.near=size*.0005;responseCamera.far=size*80;responseCamera.updateProjectionMatrix();
 render.setScissorTest(true);render.setViewport(panel.offsetLeft+1,height-panel.offsetTop-ph-1,pw,ph);render.setScissor(panel.offsetLeft+1,height-panel.offsetTop-ph-1,pw,ph);
 for(const mesh of casing)mesh.visible=false;
 render.render(scene,responseCamera);
 for(const mesh of casing)mesh.visible=true;
 render.setScissorTest(false);render.setViewport(0,0,w,height);
}
let ticks=0;
function frame(){animationFrame=requestAnimationFrame(frame);const dt=Math.min(clock.getDelta(),.06);if(!lab||!onScreen||(embedded&&document.hidden))return;lag+=dt;while(lag>=1/120){physics(1/120);lag-=1/120}sync();
 if(flight){if(flight.key){flight.target.copy(worldPoint(flight.key,flight.rest));flight.position.copy(flight.target).addScaledVector(flight.direction,flight.range);if(tracking)tracking.prev.copy(flight.target)}const f=1-Math.exp(-8*dt);orbit.target.lerp(flight.target,f);camera.position.lerp(flight.position,f);if(camera.position.distanceTo(flight.position)<lab.size*.001)flight=null}
 else if(tracking){const stable=lab.id==='dial-caliper'&&(tracking.key?.endsWith('/Pointer')||tracking.key?.endsWith('/ThumbRoll'))||lab.id==='tape-dispenser'&&tracking.key?.endsWith('/Carrier')||lab.id==='bench-vise'&&tracking.key?.endsWith('/SlidingBar');
 const now=tracking.body?toT(tracking.body.position):worldPoint(tracking.key,stable?vec(...lab.meta.origins[lab.id==='bench-vise'?tracking.key.replace('/SlidingBar',''):tracking.key]):tracking.rest);
 if(stable&&!tracking.centered){tracking.prev.copy(now);tracking.centered=true}if(el('follow').checked){const shift=now.clone().sub(tracking.prev);camera.position.add(shift);orbit.target.add(shift)}tracking.prev.copy(now)}
 orbit.update();const width=stage.clientWidth,height=stage.clientHeight;
 for(const d of lab.dots){const pos=handlePoint(d).project(camera);let x=(.5+.5*pos.x)*width,y=(.5-.5*pos.y)*height;
 if(d.paired){x+=d.spin*20}
 else if(d.spin){
   const other=lab.dots.find(h=>h.spin===-d.spin),end=handlePoint(other).project(camera);
   const dx=(pos.x-end.x)*width,dy=(end.y-pos.y)*height,len=Math.hypot(dx,dy);
   x+=38*(len>1?dx/len:d.spin);y+=38*(len>1?dy/len:0);
 }
 d.button.style.left=x+'px';d.button.style.top=y+'px';d.button.hidden=lab.live?.paused||(d.node&&el('tidelPart').value&&el('tidelPart').value!==d.part)||(!!drag&&d!==drag.grip)||Math.abs(pos.z)>1;d.button.classList.toggle('active',drag?.grip===d)}
 if(drag){const pos=drag.liveNode?drag.liveNode.p:drag.body?toT(drag.body.pointToWorldFrame(drag.local)):worldPoint(drag.key,drag.rest);tether.geometry.setFromPoints([pos,drag.target]);tether.visible=true}
 if(++ticks%10===0)el('values').textContent=(lab.id==='locking-pliers'?(lab.rig.coords[0].q<0?'Over center · ':'Open side · '):'')+lab.rig.coords.map(c=>c.name+'  '+(c.angular?(c.q*180/Math.PI).toFixed(1)+'°':(c.q*1000).toFixed(1)+' mm')).join('  ·  ');
 render.render(scene,camera);drawResponse()}
window.workbench={
 get asset(){return lab?.id},
 get parts(){if(lab?.live)return lab.meta.inspectionParts;return Object.keys(lab?.rig.parts||{})},
 loadAsset:async id=>{if(!(id in titles))throw Error('Unknown asset');await load(id)},
 applyForce(key,pointMeters,forceNewtons){if(![pointMeters,forceNewtons].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)))throw Error('Expected two finite XYZ vectors');if(lab?.live){if(!lab.meta.inspectionParts.includes(key))throw Error('Unknown part');lab.live.force(key,vec(...pointMeters),vec(...forceNewtons));return}const p=lab?.rig.parts[key];if(!p)throw Error('Select a movable part');observe(effectFor(key));projectForce(p,vec(...pointMeters).applyMatrix4(p.pose().invert()),vec(...forceNewtons))},
 readJoints(){if(lab?.live)return lab.live.readings();return lab?.rig.coords.map(c=>({name:c.name,position:c.q,velocity:c.v}))||[]}
};
const requestedAsset=new URLSearchParams(location.search).get('asset');load(Object.hasOwn(titles,requestedAsset)?requestedAsset:'locking-pliers').catch(message);frame();
return ()=>{
  disposed=true;serial++;cancelAnimationFrame(animationFrame);events.abort();resize.disconnect();visibility?.disconnect();
  clear();orbit.dispose();environment.dispose();tether.geometry.dispose();tether.material.dispose();
  render.dispose();render.domElement.remove();delete window.workbench;
};
}
