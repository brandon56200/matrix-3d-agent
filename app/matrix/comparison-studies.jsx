import ContactCoverage from './contact-coverage';
const media='/matrix/comparison/single-photo';

function PairedStudy({slug,mode,caption}){
  const src=mode==='steering'?media+'/studio/forklift-steering':media+'/grid/'+slug+'-'+mode;
  return <figure className="mxStudyPair">
    <div className="mxPairLabels"><span>Astra</span><span>Matrix</span></div>
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={src+'.webp'}/>
      <img loading="lazy" decoding="async" src={src+'.gif'} alt={caption}/>
    </picture>
    <figcaption>{caption}</figcaption>
  </figure>;
}

export default function ComparisonStudies(){
  return <div className="mxStudies">
    <section id="forklift-affordance">
      <h3>Affordance and Dynamics</h3>
      <p>An affordance depends on a connection between the action someone takes and the response it produces. To test steering, we trace a single input from the handwheel to the angle of the rear tires.</p>
      <p>Astra modeled the wheel bearings, so its tires can roll. Its handwheel rim is fixed to the chassis, however, and the model exposes no steering control. The left side therefore shows the delivered rest pose throughout the sweep. In the Matrix inspector, turning the handwheel 180° steers the rear tires 36° from center.</p>
      <PairedStudy slug="forklift" mode="steering" caption="The lower row shows the rear tire as the steering request changes direction. This test measures the linkage’s motion. Steering effort and tire response under load would require a force test."/>
    </section>
    <section id="tool-chest-decomposition">
      <h3>Occluded Geometry</h3>
      <p>Opening an assembly reveals whether the reconstruction accounts for the parts hidden at rest. Drawer travel gives us a particularly useful comparison because both models can produce the visible action. The difference appears when we follow the supports behind the drawer front.</p>
      <p>Both tool chests have eight drawers that open. At full extension, the drawers in the Astra model are visibly floating. A runner moves with each drawer, but nothing bridges the gap between it and the channel fixed to the cabinet. In the Matrix model, an intermediate rail slides between the two as the drawer opens. We measured that rail on both sides of every drawer and found that it moved half as far as the drawer itself.</p>
      <PairedStudy slug="tool-drawer" mode="decomposition" caption="We pulled each Matrix drawer out 200 mm. On both sides of all eight drawers, the inner rail traveled the full 200 mm and the middle rail traveled 100 mm."/>
    </section>
    <section id="tape-measure-collisions">
      <h3>Collision Mapping</h3>
      <p>A simulator resolves contact against collision geometry, which can differ substantially from the visible mesh. To evaluate that geometry, we look at the surfaces the task depends on. For a tape measure, one of the most important is also one of the smallest.</p>
      <p>When you measure a board one-handed, you rely on the hook catching the far edge as you pull the case toward you. Both reconstructions give the case collision geometry, but only the Matrix model extends that coverage to the blade and hook, where the tape would meet the board.</p>
      <PairedStudy slug="tape-measure" mode="collision" caption="Authored USD collision shapes. Astra defines 2, both on the case. Matrix defines 17 across the assembly, including the hook, blade, rivet heads and thumb pad. Measuring how much tension the hook can hold requires a separate load test."/>
      <p>To see how often this gap appeared across the collection, we sampled one working part on each of the twelve assets and measured how closely its visible surface matched its collision geometry.</p>
      <ContactCoverage/>
    </section>
  </div>;
}

