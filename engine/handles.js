import * as T from 'three';
// Input part, contact feature, fractional position, action, observed part and camera subject.
const layouts={
 'locking-pliers':[
 ['MovingHandle','VentralStamping',[.84,.5,.8],'Squeeze handle','LowerJaw','Jaw opening'],
 ['ReleaseLever','ReleasePaddle',[.88,.6,.9],'Press release','ToggleLink','Toggle and release cam']],
 'bench-vise':[
 ['SlidingBar','BarAndFlaredStops',[.5,.98,.06],'Slide crossbar · end A','SlidingBar','Crossbar clearance',1],
 ['SlidingBar','BarAndFlaredStops',[.5,.04,.94],'Slide crossbar · end B','SlidingBar','Crossbar clearance',1],
 ['SlidingBar','BarAndFlaredStops',[.5,.98,.06],'Turn to open','MovingJaw','Moving jaw',0,1],
 ['SlidingBar','BarAndFlaredStops',[.5,.04,.94],'Turn to close','MovingJaw','Moving jaw',0,-1]],
 'dial-caliper':[['Carriage','OutsideJaw',[.55,.16,.9],'Slide jaw','Pointer','Dial indicator']],
 'tool-drawer':[['A1','UnderlipReturn',[.65,.5,1],'Pull drawer','A1_Left/Middle','Telescoping slide']],
 'roll-up-door':[['BottomAssembly','AngleFoot',[.6,.5,.8],'Lift bottom rail','Drum','Curtain winding'],['DriveWheel','PocketWheel',[.5,.93,.6],'Turn drive wheel','BottomAssembly','Bottom rail']],
 'conveyor':[['Head/Spindle','Drum',[.5,.99,.96],'Turn drive roller','Belt/Loop','Belt and load'],['TensionEnd/Spindle','Drum',[.5,.99,.96],'Turn return roller','Belt/Loop','Belt and load']],
 'platform-scale':[['Weighing','WorkingTop',[.65,1,.6],'Press platform','BeamPivot','Balance beam'],['SlidingPoise','AftIndex',[.6,.75,.9],'Slide poise','BeamPivot','Balance beam']],
 'forklift':[['ForkRight','Forging',[.92,.04,.55],'Lift fork','Inner','Mast and carriage']],
 'pallet-jack':[['TillerPitch','TubularBow',[.25,.93,.72],'Pump tiller','LiftFrame','Fork frame'],['ReleaseLever19','BellCrank',[.08,.93,.9],'Open release','LiftFrame','Fork frame'],['TillerPitch','TubularBow',[.3,.8,.02],'Steer tiller','SteerYaw','Steering wheels',1]],
 'skyjack':[['ManualExtension','NoseLip',[.9,.7,.7],'Pull deck extension','ManualExtension','Deck overlap'],['Platform/Fixed','WalkingPlate',[.26,.95,.14],'Raise platform','Tier_2/CentrePins','Scissor linkage']],
 'tape-measure':[['FloatingHook','Flange',[.9,.2,.85],'Pull tape hook','FloatingHook','Blade payout'],['LockSlider','ThumbPad',[.7,.8,.8],'Press thumb lock','LockSlider','Thumb lock']],
 'tape-dispenser':[['@tape',null,null,'Pull tape end','Carrier','Supply roll'],['PressureRoller','Drum',[.95,.7,.7],'Turn pressure roller','PressureRoller','Pressure roller']]
};
for(const name of ['A2','B','C','D','E','F','G'])layouts['tool-drawer'].push(['ParkedDrawers/'+name,'UnderlipReturn',[.6,.7,.95],'Pull drawer '+name,name+'_Left/Middle','Drawer '+name+' rails']);
for(const [i,name,effect] of [[1,'Lift','FreeSheave'],[2,'Tilt','Mast'],[3,'Side shift','Shift'],[4,'Fork spacing','ForkRight']])layouts.forklift.push(['Lever'+i,'Grip',[.5,.9,.6],name+' lever',effect,i===1?'Chain and sheave':name]);
layouts.forklift.push(['Handwheel','Rim',[.98,.55,.5],'Steer','RearRight','Rear steering']);
for(const name of ['FrontLeft','FrontRight','RearLeft','RearRight'])layouts.forklift.push([name,'SolidCushion',[.5,.98,.6],'Spin '+name.replace(/(Left|Right)/,' $1').toLowerCase(),name,'Wheel rotation']);
for(const [asset,ends,prefix,feature] of [
 ['tool-drawer',['LeftFront','LeftRear','RightFront','RightRear'],'Casters/','Tire'],
 ['skyjack',['RearLeft','RearRight','SteerLeft','SteerRight'],'RunningGear/','SolidTire']
]){
 for(const end of ends){const key=prefix+end+'/Wheel';layouts[asset].push([key,feature,[.5,.5,1],'Spin '+end.replace(/([a-z])([A-Z])/,'$1 $2').toLowerCase(),key,'Wheel rotation'])}
}
for(const side of ['L','R'])for(const [part,kind] of [['SteerWheel8_'+side,'steer'],['Carrier31_'+side+'/LoadWheel32','load']]){
 layouts['pallet-jack'].push([part,'Tread',[.5,.5,1],'Spin '+(side==='L'?'left ':'right ')+kind+' wheel',part,'Wheel rotation']);
}
const find=(l,s)=>Object.keys(l.bounds).find(k=>k.endsWith('/'+s));
export function handles(l){
 return layouts[l.id].flatMap(([part,feature,f,label,output,caption,index=0,spin=0])=>{
   const effect=find(l,output);
   if(part==='@tape')return {body:l.tape.body,label,effect,caption};
   const key=find(l,part),entry=l.meta.boxes[key].find(row=>row[2]===feature);
   if(!entry||!effect)throw Error('Missing grab feature '+label);
   const goal=new T.Vector3();
   for(let i=0;i<3;i++)goal.setComponent(i,entry[0][i]+f[i]*(entry[1][i]-entry[0][i]));
   const rest=new T.Vector3(),vertex=new T.Vector3();let best=Infinity;
   for(const mesh of l.meshes.filter(o=>o.userData.key===key)){
     const a=mesh.geometry.attributes.position;
     for(let i=0;i<a.count;i++){vertex.fromBufferAttribute(a,i);const d=vertex.distanceToSquared(goal);if(d<best){best=d;rest.copy(vertex)}}
   }
   const grip={key,rest,label,effect,caption,spin,coord:l.rig.parts[key].deps[index]};
   if(spin || !(/^(Spin |Turn )/.test(label)||part==='Handwheel'))return grip;
   const speed=part==='DriveWheel'?.22:2.4;
   const center=new T.Vector3(...entry[0]).lerp(new T.Vector3(...entry[1]),.5);
   return [1,-1].map(sign=>({...grip,rest:center,spin:sign,paired:true,speed,
     label:label+' - '+(part==='DriveWheel'?(sign>0?'raise':'lower'):(sign>0?'forward':'reverse'))}));
 });
}

