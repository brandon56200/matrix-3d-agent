import {contactSolver} from './tidel-contact.js';
import {paperRoll} from './paper-roll.js';
import {Vector3, Quaternion, Matrix3, Box3, MathUtils, BufferGeometry, Float32BufferAttribute} from 'three';

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const clamp=MathUtils.clamp;

// Cardinal cubic interpolation keeps tangents continuous through simulation nodes.
function cubic(a,t,last){
  const u=t*t,w=u*t;
  return [[Math.max(0,a-1),(-t+2*u-w)/2],[a,1+(-5*u+3*w)/2],
    [a+1,(t+4*u-3*w)/2],[Math.min(last,a+2),(-u+w)/2]];
}
// Add render samples independently of the collision mesh. Sharing midpoints
// within each UV island keeps the normals smooth and leaves texture seams intact.
function subdivideSurface(source){
  if(!source.index)return source;
  const result=new BufferGeometry(),midpoints=new Map(),indices=[];
  const attributes=Object.entries(source.attributes).map(([name,attr])=>({
    name,size:attr.itemSize,data:Array.from(attr.array)
  }));
  let next=source.attributes.position.count;
  function middle(a,b){
    const key=Math.min(a,b)+','+Math.max(a,b);
    if(midpoints.has(key))return midpoints.get(key);
    for(const {size,data} of attributes)for(let k=0;k<size;k++)
      data.push((data[a*size+k]+data[b*size+k])*.5);
    midpoints.set(key,next);return next++;
  }
  const ix=source.index.array;
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2],ab=middle(a,b),bc=middle(b,c),ca=middle(c,a);
    indices.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);
  }
  for(const {name,size,data} of attributes)result.setAttribute(name,new Float32BufferAttribute(data,size));
  result.setIndex(indices);source.dispose();return result;
}
// Position-based dynamics: integrate free particles, then solve distance,
// fixture, cursor and support constraints at the inspector's fixed timestep.
export function liveTidel(lab){
  if(lab.id==='tidel-paper-towel')return paperRoll(lab);
  const kind=lab.id.slice(6),nodes=[],links=[],skins=[],grips=[];
  const delta=v(),floor=lab.box.min.y;
  let pad=[],held=null,target=null,awake=0,dirty=false,paused=false;
  const mass={sponge:.00035,towel:.00055,cable:.0014}[kind];
  function particle(rest,fixed=false){
    const n={rest:rest.clone(),p:rest.clone(),old:rest.clone(),before:rest.clone(),force:v(),fixed};
    nodes.push(n);return n;
  }
  function link(a,b,strength,enabled=null){
    const edge={a,b,length:a.rest.distanceTo(b.rest),strength,enabled};links.push(edge);return edge;
  }
  // The same interpolation weights carry particle motion to the original textured mesh.
  function lattice(lo,hi,count,pin=()=>false){
    const [nx,ny,nz]=count,all=[];
    const at=(i,j,k)=>all[i+nx*(j+ny*k)];
    for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const t=v(i/Math.max(1,nx-1),j/Math.max(1,ny-1),k/Math.max(1,nz-1));
      const n=particle(v().subVectors(hi,lo).multiply(t).add(lo),pin(i,j,k));all.push(n);
      for(const [di,dj,dk] of [[1,0,0],[0,1,0],[0,0,1],[1,1,0],[-1,1,0],[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1],[-1,1,1],[2,0,0],[0,0,2]]){
        const x=i-di,y=j-dj,z=k-dk,other=x>=0&&x<nx&&y>=0&&y<ny&&z>=0?at(x,y,z):null;
        if(other){
          const bend=di===2||dk===2;
          const foamStiffness=j===1?.26:.13;
          link(n,other,kind==='sponge'?(bend?.025:foamStiffness):(bend?.11:.88));
        }
      }
    }
    function weights(point){
      const axes=['x','y','z'].map((axis,i)=>{
        if(count[i]===1)return [[0,1]];
        const f=clamp((point[axis]-lo[axis])/(hi[axis]-lo[axis]),0,1)*(count[i]-1),a=Math.min(Math.floor(f),count[i]-2);
        return kind==='towel'?cubic(a,f-a,count[i]-1):[[a,1-f+a],[a+1,f-a]];
      });
      const out=[];for(const [i,x] of axes[0])for(const [j,y] of axes[1])for(const [k,z] of axes[2])if(Math.abs(x*y*z)>1e-9)out.push([at(i,j,k),x*y*z]);return out;
    }
    return {at,weights,all};
  }
  const bounds=label=>{
    const box=new Box3();for(const mesh of lab.meshes)if(mesh.userData.partLabel===label)box.expandByObject(mesh,true);return box;
  };
  const grip=(label,part,node)=>grips.push({label,part,node});
  let grid,chain=[],axis=v();const pieces=[];
  if(kind==='sponge'){
    grid=lattice(lab.box.min,lab.box.max,[9,4,7],(i,j)=>j===0);
    grip('Press foam', 'Foam',grid.at(4,3,3));grip('Pull corner','Foam',grid.at(7,3,5));
  }else if(kind==='towel'){
    grid=lattice(lab.box.min,lab.box.max,[21,1,17]);
    for(let k=0;k<16;k++)for(let i=0;i<20;i++){
      const a=grid.at(i,0,k),b=grid.at(i+1,0,k),c=grid.at(i,0,k+1),d=grid.at(i+1,0,k+1);
      pieces.push({points:[a,b,d],radius:.0016},{points:[a,d,c],radius:.0016});
    }
    grip('Lift corner','Terry cloth',grid.at(0,0,0));grip('Lift opposite corner','Terry cloth',grid.at(20,0,16));
  }else if(kind==='cable'){
    const box=bounds('Cable jacket'),mid=box.getCenter(v());
    for(let i=0;i<=48;i++){const n=particle(v(mid.x,mid.y,MathUtils.lerp(box.min.z,box.max.z,i/48)));chain.push(n);
      if(i)link(n,chain[i-1],1);if(i>1)link(n,chain[i-2],.25);if(i>2)link(n,chain[i-3],.08);if(i)pieces.push({points:[chain[i-1],n],radius:(box.max.x-box.min.x)/2});}
    grip('Pull USB-A plug','USB-A plug',chain[0]);grip('Bend cable','Cable jacket',chain[24]);grip('Pull USB-C plug','USB-C plug',chain[48]);
    // Extend the collision chain to include the metal plug ends.
    for(const [label,end,next] of [['USB-A plug',0,1],['USB-C plug',48,47]]){
      const plug=bounds(label),tip=particle(chain[end].rest.clone());
      tip.rest.z=end?plug.max.z:plug.min.z;tip.p.copy(tip.rest);tip.old.copy(tip.rest);
      link(tip,chain[end],1);link(tip,chain[next],1);
      pieces.push({points:[tip,chain[end]],radius:(plug.max.x-plug.min.x)/2});
    }
  }
  const contacts=contactSolver(pieces,kind==='towel'?(a,b)=>{
    // The immediate material neighborhood belongs to the same cloth patch.
    // Treating its edges as two colliding sheets can pin a lifted corner.
    const i=Math.floor(a/2),j=Math.floor(b/2);
    return Math.abs(i%20-j%20)<=1 && Math.abs(Math.floor(i/20)-Math.floor(j/20))<=1;
  }:null);
  function nearest(part,point){
    let candidates=nodes;
    if(kind==='cable'&&part.startsWith('USB'))return chain[part==='USB-A plug'?0:48];
    let best=null,d=Infinity;for(const n of candidates){if(n.fixed)continue;const q=n.p.distanceToSquared(point);if(q<d){best=n;d=q}}return best;
  }
  // Convert each render vertex to a local solver coordinate once, preserving UVs and materials.

  for(const mesh of lab.meshes){
    const part=mesh.userData.partLabel;
    if(kind==='towel'||part==='Cable jacket')mesh.geometry=subdivideSurface(mesh.geometry);
    const geo=mesh.geometry,attr=geo.attributes.position,rest=Float32Array.from(attr.array);
    const inverse=new Matrix3().setFromMatrix4(mesh.matrixWorld).invert(),world=mesh.matrixWorld.clone(),records=[];

    const skin={mesh,attr,rest,records,inverse,world};

    for(let i=0;i<attr.count;i++){
      const p=v().fromBufferAttribute(attr,i).applyMatrix4(world);
      let weights=[],segment=-1,arm=null,t=0;
      if(grid)weights=grid.weights(p);
      else {
          const u=clamp((p.z-chain[0].rest.z)/(chain.at(-1).rest.z-chain[0].rest.z),0,1)*(chain.length-1);
          segment=Math.min(chain.length-2,Math.floor(u));t=u-segment;
          weights=cubic(segment,t,chain.length-1).map(([i,w])=>[chain[i],w]);
          arm=p.clone().sub(chain[segment].rest.clone().lerp(chain[segment+1].rest,t));
      }
      records.push({weights,segment,arm,t});
    }
    skins.push(skin);
  }
  const rotations=chain.map(()=>new Quaternion()),rotation=new Quaternion(),offset=v(),baseDir=v(0,0,1);
  function render(){
    if(!dirty||paused)return;dirty=false;
    for(let s=0;s<rotations.length;s++)rotations[s].setFromUnitVectors(baseDir,axis.subVectors(chain[Math.min(s+1,chain.length-1)].p,chain[Math.max(0,s-1)].p).normalize());

    for(const skin of skins){
      const {mesh,attr,rest,records,inverse}=skin;
      for(let i=0;i<records.length;i++){
        const {weights,segment,arm,t}=records[i];offset.set(0,0,0);
        {
          for(const [n,w] of weights)offset.addScaledVector(n.p,w).addScaledVector(n.rest,-w);
          if(segment>=0)offset.add(delta.copy(arm).applyQuaternion(rotation.slerpQuaternions(rotations[segment],rotations[segment+1],t)).sub(arm));
        }
        offset.applyMatrix3(inverse);attr.setXYZ(i,rest[i*3]+offset.x,rest[i*3+1]+offset.y,rest[i*3+2]+offset.z);
      }
      attr.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();mesh.geometry.computeBoundingBox();
    }
  }
  function step(dt){
    if(paused||(!held&&awake<=0))return;
    awake-=dt;dirty=true;
    // Viscoelastic unloading: foam retains the indentation, then recovers
    // monotonically. Interpolating the entire lattice preserves layer order.
    if(kind==='sponge' && !held && !nodes.some(n=>n.force.lengthSq()>0)){
      const blend=-Math.expm1(-dt/1.15);
      for(const n of nodes){n.p.lerp(n.rest,blend);n.old.copy(n.p)}
      if(awake<=0 && nodes.some(n=>n.p.distanceToSquared(n.rest)>1e-10))awake=.25;
      return;
    }
    for(const n of nodes){n.before.copy(n.p);if(n.fixed)continue;
      delta.subVectors(n.p,n.old).multiplyScalar(kind==='sponge'?.19:.978);
      n.old.copy(n.p);n.p.add(delta).addScaledVector(n.force,dt*dt/mass);n.force.set(0,0,0);
      n.p.y-=9.81*dt*dt;
    }
    for(let it=0;it<8;it++){
      if(held){
        delta.subVectors(target,held.p).clampLength(0,lab.size*.10);
        if(kind==='sponge')for(const [n,weight] of pad)n.p.addScaledVector(delta,weight*.65);
        else held.p.addScaledVector(delta,.45);
      }
      for(const e of links){
        if(e.enabled&&!e.enabled())continue;
        const {a,b}=e;delta.subVectors(b.p,a.p);const length=delta.length(),w=Number(!a.fixed)+Number(!b.fixed);
        if(!w||length<1e-9)continue;
        delta.multiplyScalar((length-e.length)/length*e.strength/w);
        if(!a.fixed)a.p.add(delta);if(!b.fixed)b.p.sub(delta);
      }
      for(const n of nodes){
        if(n.p.y<=(kind==='cable'?n.rest.y:floor)){n.p.y=kind==='cable'?n.rest.y:floor;n.old.x=MathUtils.lerp(n.old.x,n.p.x,.34);n.old.z=MathUtils.lerp(n.old.z,n.p.z,.34);}
      }
      if(kind==='sponge'){
        // Ordered layers on a fixed footprint keep the trilinear volume map injective.
        const minGap=(lab.box.max.y-floor)/3*.24;
        for(let j=1;j<4;j++)for(let k=0;k<7;k++)for(let i=0;i<9;i++){
          const n=grid.at(i,j,k);n.p.x=n.rest.x;n.p.z=n.rest.z;
          n.p.y=Math.max(n.p.y,grid.at(i,j-1,k).p.y+minGap);
        }
      }else if(it===3||it===7){
        contacts.prepare();for(let pass=0;pass<3;pass++)contacts.solve();
      }
    }
    if(pieces.length){
      contacts.prepare();
      const fraction=contacts.safeFraction();
      if(fraction<1)for(const n of nodes)n.p.lerp(n.before,1-fraction);
    }
    if(!held&&awake<=0&&nodes.some(n=>n.p.distanceToSquared(n.old)>1e-10))awake=.25;
  }
  function reset(){
    for(const n of nodes){n.p.copy(n.rest);n.old.copy(n.rest);n.force.set(0,0,0)}
    pad=[];awake=0;held=null;dirty=true;render();
  }
  return {grips,nodes,render,step,nearest,reset,get paused(){return paused},
    playback(on){paused=false;reset();paused=on},
    grab(n,goal){if(paused||!n)return false;held=n;target=goal;awake=3;
      if(kind==='sponge')pad=nodes.filter(p=>!p.fixed&&p.rest.distanceTo(n.rest)<.028).map(p=>[p,Math.exp(-p.rest.distanceToSquared(n.rest)/.00019)]);
      return true},
    release(){if(held)awake=3;held=null;pad=[]},
    force(part,point,force){const n=nearest(part,point);if(paused||!n)throw Error('Choose a movable part in live mode');n.force.add(force).clampLength(0,mass*1500);awake=3},
    readings(){return [{name:'Maximum displacement',position:Math.max(...nodes.map(n=>n.rest.distanceTo(n.p))),velocity:0}]}
  };
}
