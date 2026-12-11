import * as T from 'three';
export function installBelt(lab){
 const phase={value:0};lab.beltPhase=phase;
 for(const o of lab.meshes.filter(m=>m.userData.key===lab.rig.belt)){
  const m=o.material.clone();o.material=m;
  m.onBeforeCompile=shader=>{
   shader.uniforms.travel=phase;
   shader.vertexShader='varying vec3 beltPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbeltPoint=position;');
   shader.fragmentShader='uniform float travel;varying vec3 beltPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float r=.0185;float end=.8959;vec2 p=beltPoint.xy-vec2(0.,-r);
   float s=p.x+end;
   if(p.x>end)s=2.*end+r*atan(p.x-end,p.y);
   else if(p.x< -end)s=4.*end+3.141593*r+r*atan(-end-p.x,-p.y);
   else if(p.y<0.)s=3.*end-p.x+3.141593*r;
   float period=4.*end+6.283185*r;
   float u=fract((s-travel)/period);
   float ribs=.5+.5*cos(6.283185*(u*318.+beltPoint.z*13.));
   float weave=.5+.5*sin(6.283185*beltPoint.z*260.);
   float splice=1.-smoothstep(.001,.003,abs(fract(u*4.+.5)-.5));
   diffuseColor.rgb=vec3(.045,.072,.079)*(.78+.27*ribs+.12*weave)+vec3(.23,.24,.21)*splice;
   `);
  };
 }
}
export function lockGuide(l){
 const fixed=new T.MeshStandardMaterial({color:0x444948,metalness:.45,roughness:.62});
 function strip(x,y,z,w,h,d){const o=new T.Mesh(new T.BoxGeometry(w,h,d),fixed);o.position.set(x,y,z);l.objects.add(o)}
 strip(.0046,.042,0,.001,.038,.022);
 for(const z of [-.0108,.0108])strip(.0057,.042,z,.002,.038,.0011);
}
export function applyMaps(lab,forkliftPreview=false){
 const cache=new Map(),loader=new T.TextureLoader();lab.textures=cache;
 for(const mesh of lab.meshes){
  const maps=lab.meta.surfaces?.[mesh.userData.name||mesh.name];
  if(!maps)continue;
  const mat=mesh.material.clone();mesh.material=mat;
  for(const [slot,file] of Object.entries(maps)){
   if(!cache.has(file)){
    const url=forkliftPreview?'models/forklift-preview-maps/'+file+'.webp':'models/maps/'+file;
    const tex=loader.load(url);tex.flipY=false;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
    if(slot==='map')tex.colorSpace=T.SRGBColorSpace;
    cache.set(file,tex);
   }
   mat[slot]=cache.get(file);
   if(slot==='map')mat.color.set(0xffffff);
   if(slot==='metalnessMap')mat.metalness=1;
   if(slot==='roughnessMap')mat.roughness=1;
  }
  mat.needsUpdate=true;
 }
}
