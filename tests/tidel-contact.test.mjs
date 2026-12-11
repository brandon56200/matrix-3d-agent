import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Group,Mesh,BoxGeometry,Box3} from 'three';
import {liveTidel} from '../engine/tidel-physics.js';
import {contactSolver} from '../engine/tidel-contact.js';
const v=(x,y,z)=>new Vector3(x,y,z);
function scene(id,parts){
  const box=new Box3(),meshes=[];
  for(const [label,center,size] of parts){
    const m=new Mesh(new BoxGeometry(...size));new Group().add(m);m.position.set(...center);m.updateMatrixWorld();
    m.userData.partLabel=label;meshes.push(m);box.expandByObject(m);
  }
  return liveTidel({id:'tidel-'+id,box,meshes,size:Math.max(...box.getSize(v()).toArray())});
}
test('an edge or cloth face cannot tunnel to the opposite side in one cursor step',()=>{
  for(const face of [false,true]){
    const coords=face?[[-.1,0,-.1],[.1,0,-.1],[0,0,.1]]:[[-.1,0,0],[.1,0,0]];
    const upper=face?coords:[[0,0,-.1],[0,0,.1]];
    const piece=(list,y,fixed)=>({radius:.002,points:list.map(([x,_,z])=>({p:v(x,y,z),before:v(x,y,z),fixed}))});
    const a=piece(coords,0,true),b=piece(upper,.012,false),solver=contactSolver([a,b]);
    for(const n of b.points)n.p.y=-.015;
    solver.prepare();assert.ok(solver.safeFraction()<.5);solver.solve();
    for(const n of b.points)assert.ok(n.p.y>=.003999);
  }
});
test('sponge columns retain positive thickness under a diagonal push through the base',()=>{
  const m=scene('sponge',[['Foam',[0,.015,0],[.11,.03,.07]]]);
  const grip=m.grips[1].node;m.grab(grip,grip.rest.clone().add(v(.03,-.07,.025)));
  for(let i=0;i<100;i++)m.step(1/120);
  assert.ok(grip.p.y<grip.rest.y-.001);
  for(let k=0;k<7;k++)for(let x=0;x<9;x++)for(let j=1;j<4;j++){
    const n=m.nodes[x+9*(j+4*k)],lower=m.nodes[x+9*(j-1+4*k)];
    assert.ok(n.p.y-lower.p.y>=.00239);assert.equal(n.p.x,n.rest.x);assert.equal(n.p.z,n.rest.z);
  }
});
test('foam retains a depression and recovers gradually without overshoot',()=>{
  const m=scene('sponge',[['Foam',[0,.015,0],[.11,.03,.07]]]);
  const n=m.grips[0].node;m.grab(n,n.rest.clone().add(v(0,-.025,0)));
  for(let i=0;i<60;i++)m.step(1/120);
  const depth=n.rest.y-n.p.y;m.release();
  for(let i=0;i<30;i++)m.step(1/120);
  assert.ok(n.rest.y-n.p.y>.7*depth);
  for(let i=0;i<450;i++)m.step(1/120);
  assert.ok(n.rest.y-n.p.y<.05*depth && n.p.y<=n.rest.y);
});
const roll=()=>scene('paper-towel',[['Roll',[.415,1.36,0],[.13,.13,.28]],['Free sheet',[.35,1.30,0],[.001,.12,.28]]]);
test('straight payout crosses multiple perforations without tearing or moving their material coordinates',()=>{
  const m=roll(),tip=m.grips[0].node,tail=m.strips[0].rows.at(-1),u=tail.u;
  m.grab(tip,tip.rest.clone().add(v(-.72,-.18,0)));
  for(let i=0;i<255;i++)m.step(1/120);
  assert.ok(m.readings()[0].position>.56);
  assert.equal(m.strips.length,1);assert.equal(tail.u,u);
  for(const [i,row] of m.strips[0].rows.entries()){
    if(!i)continue;
    const prev=m.strips[0].rows[i-1],length=prev.u-row.u;
    for(let j=0;j<row.nodes.length;j++)
      assert.ok(prev.nodes[j].p.distanceTo(row.nodes[j].p)<length*1.02+.00015,'paper stretched at '+i+' to '+prev.nodes[j].p.distanceTo(row.nodes[j].p)+' from '+length);
  }
});
test('downward payout and release keep the hanging sheet from folding back across itself',()=>{
  const m=roll(),tip=m.grips[0].node,goal=tip.p.clone();m.grab(tip,goal);
  for(let i=0;i<120;i++){
    if(i<80){goal.y-=.002;goal.x-=.0005}
    m.step(1/120);
  }
  assert.ok(m.readings()[0].position>.13);
  function checkProfile(){
    const rows=m.strips[0].rows;
    for(let i=2;i<rows.length;i++)for(let j=0;j<rows[i].nodes.length;j++){
      const a=rows[i-2].nodes[j].p,b=rows[i-1].nodes[j].p,c=rows[i].nodes[j].p;
      const upper=b.clone().sub(a).normalize(),lower=c.clone().sub(b).normalize();
      assert.ok(lower.y<-.5,'paper folded upwards at row '+i);
      assert.ok(upper.dot(lower)>.70,'sharp accordion crease at row '+i);
    }
  }
  checkProfile();m.release();for(let i=0;i<100;i++)m.step(1/120);checkProfile();
});

test('repeated oblique payout stays continuous across feed rows and settles on release',()=>{
  const m=roll(),tip=m.grips[0].node,target=tip.p.clone(),start=target.clone();
  m.grab(tip,target);
  for(let cycle=0;cycle<4;cycle++){
    for(let i=0;i<90;i++){
      const prev=tip.p.clone();
      target.add(v(-.0008,-.0012,.00025));m.step(1/120);
      assert.ok(tip.p.distanceTo(prev)<.006,'tip jumped during steady payout');
    }
    for(let i=0;i<45;i++)m.step(1/120);
    m.release();for(let i=0;i<18;i++)m.step(1/120);m.grab(tip,target.copy(tip.p));
  }
  assert.equal(m.strips.length,1);assert.ok(m.readings()[0].position>.37);
  assert.ok(start.distanceTo(tip.p)>.30);
  m.release();for(let i=0;i<270;i++)m.step(1/120);
  const settled=tip.p.clone();for(let i=0;i<60;i++)m.step(1/120);
  assert.ok(tip.p.distanceTo(settled)<.0005);
});

test('hard sideways pulls and applied forces keep the sheet intact through release and further payout',()=>{
  const m=roll(),tip=m.grips[0].node,target=tip.p.clone();m.grab(tip,target);
  for(let i=0;i<180;i++){target.y-=.0012;m.step(1/120)}
  for(const sign of [-1,1]){
    target.z=sign*.4;
    m.force('Free sheet',tip.p,v(0,0,sign*12));
    for(let i=0;i<120;i++)m.step(1/120);
    assert.equal(m.grips[0].node,tip);
    const rows=m.strips[0].rows;
    assert.ok(rows.every((r,i)=>!i||rows[i-1].u>r.u));
    assert.equal(rows.at(-1).nodes[4],tip);
  }
  m.release();for(let i=0;i<15;i++)m.step(1/120);
  const grip=m.strips[0].rows[8].nodes[4];m.grab(grip,target.copy(grip.p));
  for(let i=0;i<200;i++){
    target.y-=.002;m.step(1/120);
    const rows=m.strips[0].rows;
    for(let k=2;k<rows.length;k++){
      const a=rows[k-2],b=rows[k-1],c=rows[k];
      if(Math.min(a.u-b.u,b.u-c.u)<.001)continue;
      for(let j=0;j<c.nodes.length;j++){
        const before=b.nodes[j].p.clone().sub(a.nodes[j].p);
        const after=c.nodes[j].p.clone().sub(b.nodes[j].p);
        assert.ok(before.dot(after)>0,'a paper fiber doubled back during ordinary payout');
      }
    }
  }
  assert.ok(m.readings()[0].position>.55);assert.equal(m.strips.length,1);
});
