import * as T from 'three';
import * as C from 'cannon-es';

export function buildSetting(lab) {
  const center = lab.box.getCenter(new T.Vector3());
  const tabletop = ['bench-vise', 'conveyor', 'tape-measure', 'tape-dispenser'].includes(lab.id);
  const floating = ['locking-pliers', 'dial-caliper'].includes(lab.id);
  const base = lab.bounds.base;
  const top = lab.id === 'bench-vise' ? base.min.y : lab.box.min.y;
  const floor = floating ? top - .85 : tabletop ? top - .90 : top;
  const surfaces = [];
  let worktop;
  function slab(name, x, y, z, w, h, d, color, solid = false) {
    const mesh = new T.Mesh(new T.BoxGeometry(w,h,d), new T.MeshStandardMaterial({color, roughness:.84}));
    mesh.name = name;
    mesh.position.set(x,y,z);
    lab.objects.add(mesh);
    if (solid) {
      const body = new C.Body({mass:0, shape:new C.Box(new C.Vec3(w/2,h/2,d/2)), position:new C.Vec3(x,y,z)});
      lab.world.addBody(body);
      const bounds = new T.Box3().setFromObject(mesh);
      surfaces.push(bounds);
      return bounds;
    }
  }
  const ground = new C.Body({mass:0,shape:new C.Plane()});
  ground.quaternion.setFromEuler(-Math.PI/2,0,0);
  ground.position.y = floor;
  lab.world.addBody(ground);
  if (!floating) {
    const span = Math.max(7,lab.size*4);
    slab('Concrete slab',center.x,floor-.06,center.z,span*2,.12,span*2,0x777773);
    const grid=new T.GridHelper(span*2,Math.round(span*2),0x62625e,0x70706b);
    grid.position.set(center.x,floor+.0003,center.z);lab.objects.add(grid);
    if(tabletop){
      const line=lab.id==='conveyor',width=line?2.05:1.32,depth=line?.42:.78,edge=lab.id==='bench-vise'?base.max.x+.009:center.x+width/2;
      const x=edge-width/2,z=center.z;
      worktop=slab('Work surface',x,top-.024,z,width,.048,depth,line?0x566860:0xa38560,true);
      for(const sx of [-1,1])for(const sz of [-1,1]){
        slab('Bench leg',x+sx*(width/2-.07),(top+floor)/2-.024,z+sz*(depth/2-.065),.047,.85,.047,0x44544f,true);
      }
    }
  }
  return {kind:floating?'Floating inspection':lab.id==='conveyor'?'Conveyor stand':tabletop?'Workbench':'Industrial floor',floor,surfaces,worktop};
}

