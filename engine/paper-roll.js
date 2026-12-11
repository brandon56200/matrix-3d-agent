import {Vector3, Box3, BufferGeometry, Float32BufferAttribute, Matrix4, DoubleSide, RepeatWrapping, MeshStandardMaterial} from 'three';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const sheetLength=.28, pitch=sheetLength/24, lanes=8, radius=.065, skin=.0007;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const point=(p,fixed=false)=>({p:p.clone(),rest:p.clone(),fixed});

// Both surfaces use the same material coordinates for the texture and printed perforations.
function paperMaterial(mesh){
  mesh.material=mesh.material.clone();
  const mat=mesh.material;mat.side=DoubleSide;
  for(const tex of [mat.map,mat.normalMap])if(tex){tex.wrapT=RepeatWrapping;tex.needsUpdate=true}
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 paperCoord;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n paperCoord=uv;');
    shader.fragmentShader='varying vec2 paperCoord;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float seamDistance=abs(fract(paperCoord.y+.5)-.5);
      float aa=max(.0008,fwidth(paperCoord.y));
      float line=1.-smoothstep(.0012,.0012+aa,seamDistance);
      float dash=smoothstep(.12,.24,fract(paperCoord.x*46.));
      diffuseColor.rgb*=1.-line*dash*.48;`);
  };
}

export function paperRoll(lab){
  // The source USD binds polished steel to these primitive shapes. The
  // exported GLB lost that binding and otherwise draws them as white paper.
  const holder=lab.meshes.filter(m=>m.userData.partLabel==='Holder');
  if(holder.length){
    const steel=new MeshStandardMaterial({metalness:1,roughness:.22});
    steel.color.setRGB(.78,.78,.8);
    for(const m of holder)m.material=steel;
  }
  const mesh=lab.meshes.find(m=>m.userData.partLabel==='Free sheet');
  const rollers=lab.meshes.filter(m=>['Roll','Cardboard core'].includes(m.userData.partLabel));
  const box=new Box3();for(const m of rollers)box.expandByObject(m,true);
  const hub=box.getCenter(V()),anchor=hub.clone().add(V(-radius-skin)),width=box.max.z-box.min.z;
  const inv=mesh.matrixWorld.clone().invert(),floor=anchor.y-.48,tmp=V(),feed=V();
  const geo=new BufferGeometry();mesh.geometry.dispose();mesh.geometry=geo;mesh.frustumCulled=false;paperMaterial(mesh);
  const shell=rollers.find(m=>/outer/i.test(m.name)||m.material.name==='Paper');
  const shellUV=[];
  if(shell){
    paperMaterial(shell);
    if(shell.geometry.index){const indexed=shell.geometry;shell.geometry=indexed.toNonIndexed();indexed.dispose()}
    const g=shell.geometry;
    for(let i=0;i<g.attributes.position.count;i+=3){
      const tri=[];
      for(let j=0;j<3;j++){
        tmp.fromBufferAttribute(g.attributes.position,i+j).applyMatrix4(shell.matrixWorld).sub(hub);
        // From the feed tangent, the unseen paper runs up over the spindle.
        const angle=(Math.atan2(tmp.y,-tmp.x)+Math.PI*2)%(Math.PI*2);
        tri.push({angle:angle>Math.PI*2-1e-5?0:angle,u:.5+tmp.z/width});
      }
      if(Math.max(...tri.map(p=>p.angle))-Math.min(...tri.map(p=>p.angle))>Math.PI)
        for(const p of tri)if(p.angle<Math.PI)p.angle+=Math.PI*2;
      shellUV.push(...tri);
    }
  }
  const ends=rollers.filter(m=>m!==shell),original=ends.map(m=>m.matrix.clone());
  let landingSide=-1;
  let lean,leanVelocity,sideLean,sideVelocity,gripDepth;
  let active,held,goal,speed,paid,awake,dirty,queued;
  const makeRow=(u,nodes)=>({u,nodes});
  const center=r=>r.nodes[lanes/2];
  function hanging(u,depth,fixed){
    return makeRow(u,Array.from({length:lanes+1},(_,j)=>point(V(anchor.x,anchor.y-depth,anchor.z+width*(j/lanes-.5)),fixed)));
  }
  function rebuild(){
    const faces=[],stride=lanes+1;
    const count=active.rows.length*stride;
    for(let i=1;i<active.rows.length;i++)for(let j=0;j<lanes;j++){
      const upper=(i-1)*stride+j,lower=i*stride+j;
      faces.push(upper,lower,lower+1,upper,lower+1,upper+1);
    }
    geo.dispose();geo.setIndex(faces);
    geo.deleteAttribute('normal');
    geo.setAttribute('position',new Float32BufferAttribute(count*3,3));
    geo.setAttribute('uv',new Float32BufferAttribute(count*2,2));
    dirty=true;
  }
  function reset(){
    const initial=28*pitch;
    lean=leanVelocity=sideLean=sideVelocity=0;gripDepth=Infinity;
    active={rows:Array.from({length:11},(_,i)=>hanging(initial-i*pitch,i*pitch,i===0))};
    held=null;landingSide=-1;speed=paid=awake=queued=0;rebuild();render();
  }
  function pay(amount){
    if(amount<1e-7)return;
    const [head,second]=active.rows;
    head.u+=amount;paid+=amount;
    if(head.u-second.u>pitch+1e-7){
      const t=(head.u-second.u-pitch)/(head.u-second.u);
      active.rows.splice(1,0,makeRow(second.u+pitch,head.nodes.map((n,j)=>point(n.p.clone().lerp(second.nodes[j].p,t)))));
      rebuild();
    }
  }
  // The intact web is a reduced-order inextensible ribbon. Integrate its
  // tangent in material coordinates, so releasing a new row cannot kick the
  // rows below it. The free tail droops beyond the point where it is held.
  function guidedWeb(dt,rowIndex){
    const head=active.rows[0];
    let targetAngle=0,targetSide=0;
    if(rowIndex>0){
      const row=active.rows[rowIndex],j=row.nodes.indexOf(held);
      const base=head.nodes[j].p;
      gripDepth=head.u-row.u;
      targetAngle=clamp(Math.atan2(goal.x-base.x,Math.max(.002,base.y-goal.y)),-1.52,1.42);
      targetSide=clamp((goal.z-base.z)/Math.max(.05,gripDepth),-.22,.22);
    }
    const omega=rowIndex>0?18:7;
    // Exact critically damped update for a constant target over this step.
    const decay=Math.exp(-omega*dt);
    const ax=lean-targetAngle,bx=leanVelocity+omega*ax;
    lean=targetAngle+(ax+bx*dt)*decay;leanVelocity=(leanVelocity-omega*bx*dt)*decay;
    const az=sideLean-targetSide,bz=sideVelocity+omega*az;
    sideLean=targetSide+(az+bz*dt)*decay;sideVelocity=(sideVelocity-omega*bz*dt)*decay;
    const pos=tmp.copy(anchor);
    if(head.u-active.rows.at(-1).u < anchor.y-floor-.03)landingSide=lean>.16?1:-1;
    for(let i=1;i<active.rows.length;i++){
      const row=active.rows[i],prev=active.rows[i-1],length=prev.u-row.u;
      const depth=head.u-(prev.u+row.u)/2;
      const tail=Math.exp(-Math.max(0,depth-gripDepth)/.032);
      const peel=1-Math.exp(-depth/.023);
      let theta=lean*peel*tail;
      const zSlope=sideLean*peel*tail,xy=Math.sqrt(1-zSlope*zSlope);
      // Lay excess length onto the support with a rounded approach.
      const nearFloor=clamp((.028-(pos.y-floor))/.028,0,1);
      if(nearFloor>0)theta+=(landingSide*Math.PI/2-theta)*nearFloor;
      let dx=length*xy*Math.sin(theta),dy=-length*xy*Math.cos(theta);
      if(pos.y+dy<floor){
        dy=floor-pos.y;
        dx=(dx>0?1:-1)*Math.sqrt(Math.max(0,length*length*xy*xy-dy*dy));
      }
      // At the feed tangent an inward tug follows the cylinder until clear.
      const rx=pos.x-hub.x,ry=pos.y-hub.y;
      const inside=Math.hypot(rx+dx,ry+dy)<radius+skin;
      if(inside){
        const r=Math.hypot(rx,ry);dx=-ry/r*length*xy;dy=rx/r*length*xy;
      }
      pos.x+=dx;pos.y+=dy;pos.z+=length*zSlope;
      for(let j=0;j<=lanes;j++){
        const n=row.nodes[j];
        n.p.set(pos.x,pos.y,pos.z+width*(j/lanes-.5));
      }
    }
  }
  function step(dt){
    if(!held&&awake<=0)return;
    awake-=dt;dirty=true;

    const rowIndex=held?active.rows.findIndex(r=>r.nodes.includes(held)):-1;
    if(rowIndex>0){
      const r=active.rows[rowIndex],j=r.nodes.indexOf(held),base=active.rows[0].nodes[j].p;
      feed.subVectors(goal,base);feed.z=0;
      const tension=Math.max(0,feed.length()-(active.rows[0].u-r.u));
      queued+=tension*7;
    }
    speed+=(Math.min(.52,queued)-speed)*(-Math.expm1(-18*dt));queued=0;
    if(speed>.0001)pay(Math.min(pitch*.4,speed*dt));
    guidedWeb(dt,held?active.rows.findIndex(r=>r.nodes.includes(held)):-1);
  }
  function render(){
    if(!dirty)return;dirty=false;
    const pos=geo.attributes.position,uv=geo.attributes.uv;
    let i=0;
    for(const row of active.rows)for(let j=0;j<=lanes;j++,i++){
      tmp.copy(row.nodes[j].p).applyMatrix4(inv);
      pos.setXYZ(i,tmp.x,tmp.y,tmp.z);uv.setXY(i,j/lanes,row.u/sheetLength);
    }
    pos.needsUpdate=uv.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
    if(shell){
      const uv=shell.geometry.attributes.uv;
      shellUV.forEach(({u,angle},i)=>uv.setXY(i,u,(active.rows[0].u+radius*angle)/sheetLength));uv.needsUpdate=true;
    }
    const turn=new Matrix4().makeTranslation(hub.x,hub.y,hub.z).multiply(new Matrix4().makeRotationZ(paid/radius)).multiply(new Matrix4().makeTranslation(-hub.x,-hub.y,-hub.z));
    ends.forEach((m,i)=>{const parent=m.parent.matrixWorld;m.matrix.copy(parent).invert().multiply(turn).multiply(parent).multiply(original[i]);m.matrixWorldNeedsUpdate=true});
  }
  function nearest(part,p){
    if(part!=='Free sheet')return null;
    let best=null,min=Infinity;for(const row of active.rows)for(const n of row.nodes)if(!n.fixed){const dist=n.p.distanceToSquared(p);if(dist<min){min=dist;best=n}}
    return best;
  }
  reset();
  return {grips:[{label:'Pull paper',part:'Free sheet',get node(){return center(active.rows.at(-1))}}],
    nearest,step,render,reset,playback:reset,
    grab(n,target){held=n;goal=target;awake=3;return true},release(){held=null;awake=3},
    force(part,p,f){
      if(!nearest(part,p))throw Error('Choose the free sheet');
      leanVelocity+=clamp(f.x,-.5,.5)*2;sideVelocity+=clamp(f.z,-.5,.5);
      queued+=Math.max(0,-f.y);awake=3;
    },
    readings(){return [{name:'Paper dispensed',position:paid,velocity:speed}]},
    get strips(){return [active]}
  };
}
