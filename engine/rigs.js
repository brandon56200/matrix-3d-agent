import {jawSection} from './jaw-section.js';
import {linkage} from './jack-linkage.js';
import * as T from 'three';
export { titles } from './catalog.js';
export const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const X=vec(1),Y=vec(0,1),Z=vec(0,0,1);
const tr=(axis,n)=>new T.Matrix4().makeTranslation(axis.x*n,axis.y*n,axis.z*n);
const rot=(axis,p,n)=>tr(p,1).multiply(new T.Matrix4().makeRotationAxis(axis,n)).multiply(tr(p,-1));
const product=(...m)=>m.reduce((a,b)=>a.multiply(b),new T.Matrix4());
export function rig(id,meta){
 const parts={},coords=[],orig=meta.origins;
 const find=s=>Object.keys(orig).find(k=>k.endsWith('/'+s));
 const pivot=s=>vec(...orig[find(s)]);
 const define=(name,lo,hi,m,rate,drag=6)=>{const angular=rate>=2||['Toggle knee','Mast tilt','Release paddle','Beam angle'].includes(name);const c={name,angular,lo,hi,m,rate,drag,q:0,v:0,force:0,contact:0,restore:()=>0};coords.push(c);return c};
 function bind(s,c,pose,other=[]){const k=find(s);if(!k)throw Error('Missing part '+s);parts[k]={c,pose,deps:[c,...other]};return k}
 const slide=(s,c,a,k=1)=>bind(s,c,()=>tr(a,c.q*k));
 const spin=(s,c,a,k=1,p=pivot(s))=>bind(s,c,()=>rot(a,p,c.q*k));
 function center(path,feature){
   const row=meta.boxes[find(path)].find(r=>r[2]===feature);
   return vec(...row[0]).lerp(vec(...row[1]),.5);
 }
 function wheel(path,feature,parent=()=>new T.Matrix4(),deps=[]){
   const axle=define(path+' axle',-1e8,1e8,.12,5,5),hub=center(path,feature);
   bind(path,axle,()=>parent().multiply(rot(Z,hub,axle.q)),deps);
 }
 let note='',drive=null,belt=null,deck=null,couple=()=>{};
 if(id==='locking-pliers'){
 const c=define('Toggle knee',-.045,.91,.004,1.8,15),r=define('Release paddle',-.033,.009,.002,2,14);c.q=.62;
 const j=pivot('LowerJaw'),h=pivot('MovingHandle'),t=pivot('ToggleLink'),l=pivot('ReleaseLever'),d=vec(150*.25/393,32*.25/393);
 const u=t.distanceTo(h),v=t.distanceTo(d),side=Math.sign((d.x-h.x)*(t.y-h.y)-(d.y-h.y)*(t.x-h.x));
 // Signed knee angle allows the links to pass through dead center without changing a latch flag.
 const seat=d.clone().addScaledVector(X,jawSection.adjusterOffset);
 function jawAngle(k){
   const reach2=u*u+v*v+2*u*v*Math.cos(k);
   return Math.atan2(seat.y,seat.x)-Math.atan2(h.y,h.x)-Math.acos(T.MathUtils.clamp((seat.lengthSq()+h.lengthSq()-reach2)/(2*seat.length()*h.length()),-1,1));
 }
 function solve(){const jaw=rot(Z,j,jawAngle(c.q)),hp=h.clone().applyMatrix4(jaw),dir=seat.clone().sub(hp),dist=dir.length();dir.normalize();
 const along=(u*u-v*v+dist*dist)/(2*dist),height=u*v*Math.sin(c.q)/dist;
 const tp=hp.clone().addScaledVector(dir,along).addScaledVector(vec(-dir.y,dir.x),side*height);
 const angle=(from,to)=>Math.atan2(from.x*to.y-from.y*to.x,from.dot(to));
 return {jaw,handle:product(tr(hp.clone().sub(h),1),rot(Z,h,angle(t.clone().sub(h),tp.clone().sub(hp)))),link:product(tr(X,jawSection.adjusterOffset),rot(Z,d,angle(t.clone().sub(d),tp.clone().sub(seat))))}}
  const hook=vec(11*.25/393,-30*.25/393),fixed=vec(84*.25/393,7*.25/393),axis=fixed.clone().sub(hook),baseAngle=Math.atan2(axis.y,axis.x);
 bind('ReturnSpring',c,()=>{const hp=hook.clone().applyMatrix4(solve().jaw),line=fixed.clone().sub(hp);return product(tr(hp,1),new T.Matrix4().makeRotationZ(Math.atan2(line.y,line.x)),new T.Matrix4().makeScale(line.length()/axis.length(),1,1),new T.Matrix4().makeRotationZ(-baseAngle),tr(hook,-1))});
 bind('LowerJaw',c,()=>solve().jaw);bind('MovingHandle',c,()=>solve().handle);bind('ToggleLink',c,()=>solve().link);bind('ReleaseLever',r,()=>solve().handle.multiply(rot(Z,l,r.q)),[c]);r.restore=()=>-r.q*.05;
 couple=()=>{
   const angle=jawAngle(c.q),derivative=(jawAngle(c.q+.00001)-jawAngle(c.q-.00001))/.00002;
   // Jaw compliance under screw preload and the jaw return spring both do work through the actual linkage.
   const reaction=.11+Math.max(0,jawSection.preloadAngle-angle)*1050;
   c.force+=reaction*derivative;
   const camRatio=1.9,penetration=-.047-r.q*camRatio-c.q;
   if(penetration>0){const normal=Math.max(0,145*penetration-.10*(camRatio*r.v+c.v));c.force+=normal;r.force+=normal*camRatio}
 };
 note='Squeeze past dead center and let go. Jaw preload seats the toggle against its stop. Press the red paddle to push the knee back across center. Holding force is illustrative.';
 }else if(id==='bench-vise'){
 const c=define('Turn the spindle',0,170,.00055,2.4,18),b=define('Slide the handle bar',-.085,.023,.16,.5);const s='MovingJaw/Spindle',p=pivot(s),a=pivot(s+'/SlidingBar').sub(p).normalize();
 const screw=()=>product(tr(X,c.q*.004/(2*Math.PI)),rot(X,p,c.q));slide('MovingJaw',c,X,.004/(2*Math.PI));bind(s,c,screw);bind(s+'/SlidingBar',c,()=>screw().multiply(tr(a,b.q)),[b]);note='Drag either numbered grip to slide the crossbar. Hold a curved arrow to turn the screw and release to stop. Each full turn moves the jaw 4 mm.';
 }else if(id==='dial-caliper'){
 const carriage=define('Slide the carriage',0,.15,.24,.4);
 const hub=pivot('ThumbRoll'),rack=meta.boxes.base.find(row=>row[2]==='Teeth');
 // Approximate the pitch line halfway through the rack tooth depth.
 // At the upper contact, +Z rotation cancels the carriage's +X translation.
 const pitchRadius=(rack[0][1]+rack[1][1])/2-hub.y;
 slide('Carriage',carriage,X);
 bind('ThumbRoll',carriage,()=>product(tr(X,carriage.q),rot(Z,hub,carriage.q/pitchRadius)));
 bind('Pointer',carriage,()=>product(tr(X,carriage.q),rot(Z,pivot('Pointer'),-carriage.q*Math.PI*2/.00254)));
 note='Drag the moving jaw or the exposed lower edge of the thumb roller. Both drive the carriage. The dial makes one revolution per 0.1 inch of jaw travel.';
 }else if(id==='tool-drawer'){
 for(const name of ['A1','A2','B','C','D','E','F','G']){
   const path=(name==='A1'?'Drawers/':'ParkedDrawers/')+name;
   const drawer=define('Drawer '+name,0,.48,9,1.2);
   slide(path,drawer,Z);
   for(const side of ['Left','Right']){
     slide(name+'_'+side+'/Middle',drawer,Z,.5);
     slide(path+'/Slides/'+side+'Inner',drawer,Z);
   }
 }
 for(const end of ['LeftFront','LeftRear','RightFront','RightRear'])wheel('Casters/'+end+'/Wheel','Tire');
 note='Pull any drawer to see its paired telescoping rails. Hold a curved arrow to spin a caster.';
 }else if(id==='roll-up-door'){
 const c=define('Raise the bottom rail',0,3.048,22,1.8);slide('BottomAssembly',c,Y);spin('Drum',c,X,-1/.18);spin('DriveWheel',c,X,-1/.11);note='Lift the bottom rail or turn the wheel. Rail height determines how much curtain winds onto the drum. The hanging hand chain is a fixed visual reference.';
 }else if(id==='conveyor'){
 const c=define('Turn the head roller',-1e8,1e8,.0015,35,1.5);spin('Head/Spindle',c,Z,-1);spin('TensionEnd/Spindle',c,Z,-1);drive=c;belt=find('Belt/Loop');note='Start the motor, then drop a block onto the moving belt. The belt surface and both rollers share the same travel. Friction carries the block.';
 }else if(id==='platform-scale'){
 const c=define('Press the weighing deck',-.012,0,4,.09,55),p=define('Move the sliding poise',-.20,.055,.3,.4);
 const beamAngle=define('Beam angle',-.09,.09,.026,2,12);
 c.restore=()=>-22000*c.q;slide('Weighing',c,Y);
 const beam=()=>rot(Z,pivot('BeamPivot'),beamAngle.q);bind('BeamPivot',beamAngle,beam);bind('SlidingPoise',p,()=>beam().multiply(tr(X,p.q)),[beamAngle]);
 let load=0;couple=dt=>{load+=(Math.max(0,-c.contact-c.force)-load)*(-Math.expm1(-dt/.16));
   // Moments about the fulcrum: reduced platform force at 8 mm and a 1 kg traveling poise.
   beamAngle.force+=load*.008+9.81*p.q-1.9*beamAngle.q;
 };
 deck=find('Weighing');note='Add an 8 kg block. Slide the black poise left until the beam rests level. Moving it farther tips the beam the other way.';
 }else if(id==='forklift'){
 const c=define('Lift',0,2.2,180,.75,8),tilt=define('Mast tilt',-.087,.070,68,.17,10),side=define('Side shift',-.10,.10,55,.12,10),spread=define('Fork spacing',-.12,.12,36,.14,10);
 drive=c;const outputs=[c,tilt,side,spread],levers=outputs.map((o,i)=>{const name='Lever'+(i+1),v=define('Lever '+(i+1),-.279,.279,.025,2,10);v.restore=()=>-1.9*v.q;spin(name,v,Z);return v});
 couple=()=>{outputs.forEach((o,i)=>{o.force+=levers[i].q/.279*o.rate*o.drag*o.m})};
 const mast=()=>rot(Z,vec(.954,.255,0),tilt.q),stage=()=>.55*c.q,inner=()=>mast().multiply(tr(Y,stage())),lift=()=>mast().multiply(tr(Y,c.q)),carriage=()=>lift().multiply(tr(Z,side.q));
 bind('Mast',tilt,mast);bind('Inner',c,inner,[tilt]);bind('Lift',c,lift,[tilt]);bind('Shift',side,carriage,[c,tilt]);
 for(const [name,sign] of [['ForkLeft',-1],['ForkRight',1]])bind(name,c,()=>carriage().multiply(tr(Z,spread.q*sign)),[tilt,side,spread]);
 const steer=define('Steering wheel',-5.4,5.4,.22,4,6);
 spin('Handwheel',steer,vec(-.505600443,.862767751,0).normalize());
 for(const name of ['FrontLeft','FrontRight','RearLeft','RearRight']){
   const w=define(name+' axle',-1e8,1e8,1.3,6,2),p=pivot(name);
   if(name.startsWith('Rear'))bind(name,w,()=>rot(Y,p,-steer.q/5).multiply(rot(Z,p,w.q)),[steer]);else spin(name,w,Z);
 }
 for(const [prefix,n,x,head,end,radius] of [['Free',95,.966,1.27,.37,.049],['Main',108,.916,1.37,.34,.042]]){
   const parent=prefix==='Free'?inner:mast,stroke=()=>prefix==='Free'?c.q-stage():stage();
   const center=vec(x,head,0);
   bind(prefix+'Hub',c,()=>parent().multiply(tr(Y,stroke()/2)),[tilt]);
   bind(prefix+'Sheave',c,()=>parent().multiply(tr(Y,stroke()/2)).multiply(rot(Z,center,-stroke()/(2*radius))),[tilt]);
   for(let i=0;i<n;i++){
     const name=prefix+'Link'+String(i).padStart(3,'0'),base=head-end,distance=(i+.5)*(2*base+Math.PI*radius)/n;
     function frame(st){const back=base+st/2,arc=T.MathUtils.clamp((distance-back)/radius,0,Math.PI),y=distance<back?end+distance:distance>back+Math.PI*radius?head+st/2-(distance-back-Math.PI*radius):head+st/2+radius*Math.sin(arc);
       return tr(vec(x-radius*Math.cos(arc),y,0),1).multiply(new T.Matrix4().makeRotationZ(-arc))}
     if(find(name)){const inverse=frame(0).invert();bind(name,c,()=>parent().multiply(frame(stroke())).multiply(inverse),[tilt])}
   }
 }
 note='Four spring-centered hydraulic levers control lift, tilt, side shift and fork spacing. Turn the handwheel to steer the rear axle or spin a tire. The truck is supported in place for inspection.';
 }else if(id==='skyjack'){
  const c=define('Raise the scissor stack',0,4.1,380,.46,8),ex=define('Extend the deck',0,.72,35,.8);drive=c;
 const dx=1.362,h=.110,len=Math.hypot(dx,h),angle=Math.atan2(h,dx);
 const span=()=>Math.sqrt(len*len-(h+c.q/4)**2),da=()=>Math.asin((h+c.q/4)/len)-angle;
 const arm=(i,s)=>{const p=pivot('Tier_'+i+'/CentrePins'),shift=vec((span()-dx)/2,(i-.5)*c.q/4);return product(tr(shift,1),rot(Z,p,((i%2===0)===(s==='Outside')?1:-1)*da()))};
 for(let i=1;i<=4;i++){for(const s of ['Inside','Outside'])bind('Tier_'+i+'/'+s,c,()=>arm(i,s));bind('Tier_'+i+'/CentrePins',c,()=>tr(vec((span()-dx)/2,(i-.5)*c.q/4),1))}
 for(let i=0;i<=4;i++)for(const s of ['Entry','Nose'])bind(s+'_'+i,c,()=>tr(vec(s==='Nose'?span()-dx:0,i*c.q/4),1));
 const eye=s=>{const e=meta.boxes[find(s)].find(x=>x[2]==='Eye');return vec(...e[0]).lerp(vec(...e[1]),.5)};
 const a=eye('Barrel'),b=eye('Rod'),initial=b.clone().sub(a);
 for(const s of ['Barrel','Rod'])bind(s,c,()=>{const pa=a.clone().applyMatrix4(arm(1,'Inside')),pb=b.clone().applyMatrix4(arm(3,'Inside')),v=pb.clone().sub(pa),p=s==='Rod'?b:a;return product(tr((s==='Rod'?pb:pa).sub(p),1),rot(Z,p,Math.atan2(v.y,v.x)-Math.atan2(initial.y,initial.x)))});
 slide('Platform/Fixed',c,Y);bind('ManualExtension',ex,()=>product(tr(Y,c.q),tr(X,ex.q)),[c]);
 for(const end of ['RearLeft','RearRight','SteerLeft','SteerRight'])wheel('RunningGear/'+end+'/Wheel','SolidTire');
 note='The lift actuator opens four fixed-length scissor stages. Their pins, sliding ends and cylinder follow the linkage. Pull the deck extension independently. Hose flex, stability and drive dynamics remain unvalidated.';
 }else if(id==='pallet-jack'){
  const steer=define('Steer the tiller',-1.35,1.35,1.8,2),pump=define('Pump the handle',0,.92,1.1,2.5),h=define('Lift the fork frame',0,linkage.h.at(-1),48,.25,13),valve=define('Open the lowering valve',0,.32,.005,2);
 const yaw=()=>rot(Y,pivot('SteerYaw'),steer.q);bind('SteerYaw',steer,yaw);bind('TillerPitch',pump,()=>yaw().multiply(rot(Z,pivot('TillerPitch'),pump.q)),[steer]);
 bind('ReleaseLever19',valve,()=>yaw().multiply(rot(Z,vec(-.058,.233,.03),valve.q)),[steer]);pump.restore=()=>-6*pump.q;valve.restore=()=>-.4*valve.q;
 let fluid=0;couple=()=>{const ratio=.017,pressure=Math.min(7500,Math.max(0,(fluid-h.q)*85000));fluid=T.MathUtils.clamp(fluid+(Math.max(0,pump.v)*ratio-valve.q*.40)/120,0,h.hi+.020);h.force+=pressure-h.m*9.81;if(pump.v>0)pump.force-=pressure*ratio};
 for(const [key,rows] of Object.entries(linkage.poses)){const row=q=>{let j=1;while(j<linkage.h.length-1&&linkage.h[j]<q)j++;const f=T.MathUtils.clamp((q-linkage.h[j-1])/(linkage.h[j]-linkage.h[j-1]),0,1),a=rows[j-1],b=rows[j];return new T.Matrix4().compose(vec(...a.slice(0,3)).lerp(vec(...b.slice(0,3)),f),new T.Quaternion(...a.slice(3)).slerp(new T.Quaternion(...b.slice(3)),f),vec(1,1,1))};bind(key.slice('/H1043/'.length),h,()=>row(h.q))}
 // The spherical head follows the thrust cup. The rod passes through the gland.
 const ball=center('RamHeadBall30','RamHeadBall30'),gland=center('SteerYaw','Gland');
 const liftPose=parts[find('LiftFrame')].pose;
 const ramPose=()=>{
   const head=ball.clone().applyMatrix4(liftPose()),guide=gland.clone().applyMatrix4(yaw());
   const axis=head.clone().sub(guide).normalize(),rest=ball.clone().sub(gland).normalize();
   const tilt=new T.Quaternion().setFromUnitVectors(rest,axis);
   return product(tr(head,1),new T.Matrix4().makeRotationFromQuaternion(tilt),tr(ball,-1));
 };
 for(const key of ['Ram','RamHeadBall30'])bind(key,h,ramPose,[steer]);
 for(const side of ['L','R']){
   wheel('SteerWheel8_'+side,'Tread',yaw,[steer]);
   const path='Carrier31_'+side+'/LoadWheel32',liftWheel=parts[find(path)].pose;
   wheel(path,'Tread',liftWheel,[h]);
 }
 note='Pump the tiller to charge the lift, and pull the small lowering valve to bleed it down. Load pushes back against the hydraulic spring. Tiller steering works separately. The chassis is anchored and pressure is uncalibrated.';
 }else if(id==='tape-dispenser'){
 const c=define('Spin the tape carrier',0,90,.00012,24,18),r=define('Spin the pressure roller',-1e8,1e8,.00006,25,1.8);
 spin('Carrier',c,Z);const bs=meta.boxes[find('PressureRoller')],box=new T.Box3();for(const [lo,hi] of bs){box.expandByPoint(vec(...lo));box.expandByPoint(vec(...hi))}spin('PressureRoller',r,Z,1,box.getCenter(vec()));note='Drag the amber tape end away from the roller. Tension turns the roll and pays out tape. Both axles can turn under direct force. Tape pays out as the strip goes taut. Release the end on the bench to tack it down, then grab it again to pull it free.';
 }else if(id==='tape-measure'){
  const c=define('Pull the tape hook',0,.60,.09,1.2,5),lock=define('Slide the thumb lock',-.009,.003,.065,.14);
 slide('FloatingHook',c,X);slide('RivetGroup',c,X);spin('Reel',c,Z,-1/.028,vec(-.038,.034,0));slide('LockSlider',lock,Y);
 c.restore=()=>c.q>0?-.48:0;
 couple=()=>{if(lock.q<-.005){const net=c.force+c.contact+c.restore();c.force-=T.MathUtils.clamp(net+c.v*c.m*120,-12,12)}};
 note='Pull the end hook against the return spring. Slide the thumb lock down to hold the blade, then release it to rewind. The blade model assumes straight payout.';
 }
 return {id,parts,coords,note,drive,belt,deck,step(dt){couple(dt);for(const c of coords){let f=c.force+c.contact+c.restore();c.contact=0;c.force=0;c.v=T.MathUtils.clamp((c.v+dt*f/c.m)/(1+c.drag*dt),-c.rate,c.rate);c.q+=dt*c.v;if(c.q<=c.lo){c.q=c.lo;c.v=Math.max(0,c.v)}if(c.q>=c.hi){c.q=c.hi;c.v=Math.min(0,c.v)}}}};
}
export function jacobian(part,c,rest){const eps=.000001,prev=c.q;try{c.q=prev+eps;const plus=rest.clone().applyMatrix4(part.pose());c.q=prev-eps;return plus.sub(rest.clone().applyMatrix4(part.pose())).multiplyScalar(.5/eps)}finally{c.q=prev}}








