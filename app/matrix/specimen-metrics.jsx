'use client';

import records from '../../public/matrix/comparison/single-photo/metrics.json';
import StableOptions from './stable-options';

const pairs=records.filter(r=>r.method==='vanilla').map(a=>[a,records.find(m=>m.asset===a.asset&&m.method==='matrix')]).filter(([,m])=>m);

export default function SpecimenMetrics({id}){
  const selected=pairs.findIndex(([a])=>a.asset===id);
  return <details className="mxMeasurements"><summary>Inspect the measurements</summary>
    <StableOptions items={[...pairs,[]]} selected={selected<0?pairs.length:selected}>{([a,m])=>!m?<p>Measurements unavailable.</p>:
    <table><thead><tr><th scope="col">Representation</th><th scope="col">Measured in this build</th></tr></thead><tbody>
      <tr><th scope="row">Native USD collision view</th><td>{a.comparedNativeShapes} Astra shapes · {m.comparedNativeShapes} Matrix shapes</td></tr>
      <tr><th scope="row">Astra · default USD configuration</th><td>{a.enabledBodies} enabled rigid bodies · {a.enabledColliderPrims} collider prims · {a.enabledHingeOrSlide} hinges and slides</td></tr>
      <tr><th scope="row">Matrix · live inspector</th><td>{m.meshes} display meshes · {m.colliders} contact boxes · {m.joints} operating coordinates</td></tr>
    </tbody></table>}</StableOptions>
    <a href="/matrix/comparison/single-photo/metrics.csv" download>All measurements ↓</a> · <a href="/matrix/comparison/single-photo/method.txt">Method and scope ↗</a>
  </details>
}
