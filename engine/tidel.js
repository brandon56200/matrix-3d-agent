import {Box3} from 'three';

const samples=[0,30,60,100,150];

export function setupTidel(lab,el,frameBounds){
  const selector=el('tidelPart'),wire=el('tidelWire'),slider=el('tidelStep');
  selector.replaceChildren(new Option('Whole asset',''),...lab.meta.inspectionParts.map(name=>new Option(name,name)));
  wire.checked=false;
  for(const mesh of lab.meshes){
    let node=mesh;
    while(node && !node.userData.tidelPart)node=node.parent;
    mesh.userData.partLabel=node?.userData.tidelPart;
  }
  selector.onchange=()=>{
    const bounds=new Box3();
    for(const mesh of lab.meshes){
      mesh.visible=!selector.value||mesh.userData.partLabel===selector.value;
      if(mesh.visible)bounds.expandByObject(mesh,true);
    }
    if(!bounds.isEmpty())frameBounds(bounds);
  };
  wire.onchange=()=>{
    for(const mesh of lab.meshes)for(const material of [].concat(mesh.material))material.wireframe=wire.checked;
  };
  el('tidelSamples').hidden=lab.id!=='tidel-sponge';
  slider.oninput=null;
  if(lab.id!=='tidel-sponge')return;
  slider.value=0;
  slider.oninput=()=>{
    const step=Number(slider.value),high=samples.findIndex(n=>n>=step),low=Math.max(0,high-1);
    const alpha=high===low?0:(step-samples[low])/(samples[high]-samples[low]);
    for(const mesh of lab.meshes){
      const weights=mesh.morphTargetInfluences;if(!weights)continue;
      const index=i=>mesh.morphTargetDictionary['Step '+String(samples[i]).padStart(3,'0')];
      weights.fill(0);weights[index(low)]=1-alpha;weights[index(high)]+=alpha;
    }
    el('tidelTime').value=(step/120).toFixed(2)+' s';
  };
  slider.oninput();
}
