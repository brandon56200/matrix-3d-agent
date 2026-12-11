import {Vector3, Triangle} from 'three';

const v=()=>new Vector3();
const ab=v(),cd=v(),r=v(),p=v(),q=v(),axis=v(),best=v(),tri=new Triangle();
const clamp=t=>Math.max(0,Math.min(1,t));

function closestEdges(a,b,c,d){
  ab.subVectors(b,a);cd.subVectors(d,c);r.subVectors(a,c);
  const aa=ab.lengthSq(),cc=cd.lengthSq(),ac=ab.dot(cd),ar=ab.dot(r),cr=cd.dot(r);
  const det=aa*cc-ac*ac;
  let s=det>1e-20?clamp((ac*cr-cc*ar)/det):0;
  const t=clamp((ac*s+cr)/(cc||1));
  s=clamp((ac*t-ar)/(aa||1));
  p.copy(a).addScaledVector(ab,s);q.copy(c).addScaledVector(cd,t);
}

// A separating plane from the previous valid pose prevents two convex pieces
// swapping sides between samples, even if the cursor jumps across the asset.
export function contactSolver(pieces,skipPair=null){
  const spans=pieces.map((piece,index)=>({points:piece.points,radius:piece.radius,index,lo:[0,0,0],hi:[0,0,0]}));
  const pairs=[];
  function prepare(){
    pairs.length=0;
    for(const s of spans){
      for(let k=0;k<3;k++){
        let lo=Infinity,hi=-Infinity;
        for(const n of s.points){const a=n.before.getComponent(k),b=n.p.getComponent(k);lo=Math.min(lo,a,b);hi=Math.max(hi,a,b)}
        s.lo[k]=lo-s.radius;s.hi[k]=hi+s.radius;
      }
    }
    spans.sort((a,b)=>a.lo[0]-b.lo[0]);
    for(let i=0;i<spans.length;i++)for(let j=i+1;j<spans.length;j++){
      const a=spans[i],b=spans[j];
      if(b.lo[0]>a.hi[0])break;
      if(a.lo[1]>b.hi[1]||b.lo[1]>a.hi[1]||a.lo[2]>b.hi[2]||b.lo[2]>a.hi[2])continue;
      if(skipPair?.(a.index,b.index))continue;
      if(a.points.some(n=>b.points.includes(n)))continue;
      let dist=Infinity;
      function candidate(pa,pb){
        const d=pa.distanceToSquared(pb);
        if(d<dist){dist=d;best.subVectors(pb,pa)}
      }
      if(b.points.length===3){
        tri.set(...b.points.map(n=>n.before));
        for(const n of a.points)candidate(n.before,tri.closestPointToPoint(n.before,q));
      }
      if(a.points.length===3){
        tri.set(...a.points.map(n=>n.before));
        for(const n of b.points)candidate(tri.closestPointToPoint(n.before,p),n.before);
      }
      const ea=a.points.length===2?1:3,eb=b.points.length===2?1:3;
      for(let k=0;k<ea;k++)for(let l=0;l<eb;l++){
        closestEdges(a.points[k].before,a.points[(k+1)%a.points.length].before,b.points[l].before,b.points[(l+1)%b.points.length].before);
        candidate(p,q);
      }
      if(dist<1e-20)continue;
      axis.copy(best).normalize();
      pairs.push({a,b,normal:axis.clone(),gap:Math.min(a.radius+b.radius,Math.sqrt(dist))});
    }
  }
  function solve(){
    for(const {a,b,normal,gap} of pairs){
      let high=-Infinity,low=Infinity;
      for(const n of a.points)high=Math.max(high,n.p.dot(normal));
      for(const n of b.points)low=Math.min(low,n.p.dot(normal));
      const depth=gap+high-low;
      if(depth<1e-9)continue;
      const fixedA=a.points.some(n=>n.fixed),fixedB=b.points.some(n=>n.fixed);
      const shareA=fixedA&&!fixedB?0:fixedB&&!fixedA?1:.5;
      for(const n of a.points)if(!n.fixed)n.p.addScaledVector(normal,-depth*shareA);
      for(const n of b.points)if(!n.fixed)n.p.addScaledVector(normal,depth*(1-shareA));
    }
  }
  function safeFraction(){
    let fraction=1;
    for(const {a,b,normal,gap} of pairs){
      let a0=-Infinity,a1=-Infinity,b0=Infinity,b1=Infinity;
      for(const n of a.points){a0=Math.max(a0,n.before.dot(normal));a1=Math.max(a1,n.p.dot(normal));}
      for(const n of b.points){b0=Math.min(b0,n.before.dot(normal));b1=Math.min(b1,n.p.dot(normal));}
      const start=b0-a0,end=b1-a1;
      if(end<gap-1e-8&&start>end)fraction=Math.min(fraction,clamp((start-gap)/(start-end)));
    }
    return fraction;
  }
  return {prepare,solve,safeFraction};
}
