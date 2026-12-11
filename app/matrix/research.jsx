'use client';
import {useState,useEffect,useRef} from 'react';
import ComparisonLoop from './comparison-loop';
import StableOptions from './stable-options';
import ComparisonStudies from './comparison-studies';
import {InheritanceTree,LearningCycle} from './rsi-figures';


const assets=[
 ['forklift','Forklift','Articulated vehicle','Watch the chain run over the mast pulley. In the inspector, move the lift lever and follow the carriage through its travel.'],
 ['dial-caliper','Dial caliper','Precision tool','Slide the jaw and watch the pinion and dial. The rack and gear must agree on both distance and direction.'],
 ['bench-vise','Bench vise','Workholding tool','One turn of the screw moves the jaw 4 mm. Slide the crossbar through the hub when its lower end approaches the bench.'],
 ['skyjack','Scissor lift','Articulated vehicle','Raise the platform and follow the crossing arms. Inspect the pinned and sliding ends of the linkage.'],
 ['tool-drawer','Tool chest','Storage','Pull different drawers and follow the telescoping rails that support each one.'],
 ['roll-up-door','Rolling door','Building hardware','Move the curtain and inspect the relationship between travel and the material wound above the doorway.'],
 ['locking-pliers','Locking pliers','Hand tool','Close the handles, then press the red release lever. Watch the linkage as the jaws reopen.'],
 ['conveyor','Conveyor belt','Material handling','Start the motor and inspect the belt, rollers and moving load.'],
 ['pallet-jack','Pallet jack','Material handling','Inspect the lifting linkage and the support wheels beneath the forks.'],
 ['platform-scale','Platform scale','Measurement','Add a test mass and move the counterweight to explore the balance response.'],
 ['tape-measure','Tape measure','Measurement','Draw the blade and inspect the thumb lock against its fixed guide.'],
 ['tape-dispenser','Packing tape dispenser','Packaging','Follow the tape path from the supply roll to the pressure roller.'],
 ['tidel-sponge','Sponge','Deformable solid','Press the foam and release it. Watch the indentation recover over time.'],
 ['tidel-towel','Terry towel','Deformable sheet','Lift a corner and inspect how a fold propagates across the cloth.'],
 ['tidel-cable','USB cable','Flexible cable','Pull one plug to the side. The bend should spread along the cable as the other end takes up the slack.'],
 ['tidel-paper-towel','Paper-towel roll','Continuous sheet','Pull the free end, release and re-grab. The inspection model dispenses one continuous sheet.']
];
const familyLessons={
 'Mobile lifts':'A mobile lift carries a load above a wheeled chassis. Stop the lift at several heights and follow the load down to the chassis. Each link in that path must stay connected throughout the stroke.',
 'Clamping tools':'Both tools hold a workpiece between two jaws after the operator lets go. Close them on a test block, release the handle, then apply an opening force. Watch for jaw separation before using the tool’s release mechanism.',
 'Instruments':'Move the input by a known distance and compare the reading in both directions.',
 'Flexible sheets':'Fold the material back over itself and check whether adjacent layers stay apart.',
 'Porous solids':'Record the indentation during a press and the recovery after release. Each specimen supplies its own recovery time.'
};
const branches=[
 {family:'Rigid bodies',group:'Mobile lifts',leaf:'Forklift',lesson:'Follow the chain through the lift',text:'Raise the carriage in small increments. At each height, check where the chain meets the pulley and where its ends attach.',tool:'Joint sweep + landmark tracking',base:'Mast, carriage and reeved chain',limit:'Chain routing depends on the mast configuration.'},
 {family:'Rigid bodies',group:'Mobile lifts',leaf:'Scissor lift',lesson:'Follow the platform through the stroke',text:'Start at the deck and trace the load through the crossed arms to the chassis. At intermediate heights, check that pinned ends stay seated and sliding ends remain in their tracks.',tool:'Joint sweep and pivot tracking',base:'Platform, scissor arms and guides',limit:'Pivot spacing and guide travel depend on the lift geometry.'},
 {family:'Rigid bodies',group:'Clamping tools',leaf:'Bench vise',lesson:'Trace jaw travel back to the screw',text:'Turn the spindle to clamp the block. Watch whether the jaw holds when you release the crossbar and whether reversing the screw opens it. Check that the sliding crossbar clears the bench through a full turn.',tool:'Jaw displacement and handle clearance',base:'Lead screw and sliding crossbar',limit:'The mounting surface and handle length set the available clearance.'},
 {family:'Rigid bodies',group:'Clamping tools',leaf:'Locking pliers',lesson:'Check the over-center lock',text:'Close the handles on the block and track the toggle as it passes over center. Apply the opening force, then press the release lever and check that it drives the toggle back across center.',tool:'Toggle position and jaw separation',base:'Moving jaw, toggle link and release lever',limit:'The adjustment screw and the thickness of the workpiece change the locking position.'},
 {family:'Rigid bodies',group:'Instruments',leaf:'Dial caliper',lesson:'Check which way the gear turns',text:'Follow one tooth as the jaw slides. At the fixed rack, the tooth should roll through contact. Reverse the jaw and the pinion should reverse too.',tool:'Rack–pinion velocity check',base:'Prismatic jaw and meshing gear',limit:'Gear radius and dial ratio need specimen-specific calibration.'},
 {family:'Deformables',group:'Flexible sheets',leaf:'Terry towel',lesson:'Track both sides of a fold',text:'Pick up a corner and fold it over the towel. Follow the two layers through the fold, especially where a fast pull can carry one through the other between frames.',tool:'Swept face-contact test',base:'Textured cloth and contact mesh',limit:'Thickness and bending resistance change with the weave.'},
 {family:'Deformables',group:'Porous solids',leaf:'Sponge',lesson:'Time the recovery after release',text:'An early sponge bounced back almost as soon as we let go. Measure how much of the dent remains after release, and check that the top stays above the base during a deep press.',tool:'Indentation and release trace',base:'Supported compressible lattice',limit:'A calibration for dry foam needs new evidence before transfer to wet foam.'}
];
const checks=[
 ['Evidence and scale','We establish the dimensions the observations support and record where scale or proportion still depends on an estimate.'],
 ['Overall shape','We compare contours, proportions, and depth across viewpoints to check whether a single shape accounts for all the observations.'],
 ['Surface relief','We use changes in shading, shadow, and silhouette across views to distinguish physical relief from variations in color or finish. We then check whether the model preserves the depth and scale of that relief.'],
 ['Affordance','We apply an observed input and trace how motion or deformation travels through the object, comparing the direction, range, and timing of its response with the recording.'],
 ['Clearance','We inspect how the spacing between parts changes through their full range of motion to catch intersections and connections that separate during use.'],
 ['Part structure','We check where the object divides into components, how those components connect, and whether the assembly can account for the relative motion we observe.'],
 ['Contact geometry','We probe the surfaces and openings involved in an interaction to verify where the simulator permits movement, where it stops it, and where it transmits force.'],
 ['Material appearance','We vary the lighting and viewing angle to check that the surface retains its underlying color and wear while highlights and shadows respond to the new conditions.']
];
const outline = [
  ['overview', 'Introduction'],
  ['architecture', 'System Architecture', [
    ['inheritance', 'Knowledge Inheritance'],
    ['learning-cycle', 'Self-Improvement Cycle'],
    ['pipeline', 'Reconstruction Checks']
  ]],
  ['showcase', 'Interactive Asset Library'],
  ['comparison', 'Evaluation', [
    ['visual-comparison', 'Visual Reconstruction'],
    ['forklift-affordance', 'Affordance and Dynamics'],
    ['tool-chest-decomposition', 'Occluded Geometry'],
    ['tape-measure-collisions', 'Collision Mapping']
  ]],
  ['closing-thoughts', 'Closing Thoughts']
];
function Contents({current}) {
  return <ol className="mxOutline">{outline.map(([id,title,children])=>{
    const active=id===current || children?.some(([key])=>key===current);
    return <li key={id} data-active={active || undefined}>
      <a href={'#'+id} aria-current={id===current?'location':undefined}>{title}</a>
      {children && <ol>{children.map(([key,label])=><li key={key}>
        <a href={'#'+key} aria-current={key===current?'location':undefined}>{label}</a>
      </li>)}</ol>}
    </li>
  })}</ol>;
}
function Chapter({id,title,children}) {
  return <section id={id} className="mxSection" data-outline=""><h2>{title}</h2>{children}</section>;
}
function CoverReel() {
 const video=useRef(null);
 useEffect(()=>{
   const player=video.current;
   const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
   function update(){if(preference.matches) player.pause(); else player.play().catch(()=>{});}
   update();
   preference.addEventListener('change',update);
   return ()=>preference.removeEventListener('change',update);
 },[]);
 return <video ref={video} className="mxResearchArt" disablePictureInPicture disableRemotePlayback loop muted playsInline preload="metadata"
   width="1440" height="608" poster="/matrix/asset-highlights.webp" src="/matrix/asset-highlights.mp4?v=7"
   aria-label="Matrix asset highlights, from precision tools to lifting mechanisms in motion"/>;
}
export default function Research(){
 const [asset,setAsset]=useState(0),[branch,setBranch]=useState(0),[check,setCheck]=useState(0);
 const [theme,setTheme]=useState('dark');
 const [current,setCurrent]=useState('overview');
 useEffect(()=>{
   try {if(localStorage.getItem('mc-blog-theme')==='light')setTheme('light')}catch{}
   function update(){const headings=[...document.querySelectorAll('.mxArticle [data-outline],.mxStudies section[id]')];setCurrent(headings.filter(el=>el.getBoundingClientRect().top<=160).at(-1)?.id||'overview')}
   update();window.addEventListener('scroll',update,{passive:true});return ()=>window.removeEventListener('scroll',update);
 },[]);
 function changeTheme(){const next=theme==='dark'?'light':'dark';setTheme(next);try{localStorage.setItem('mc-blog-theme',next)}catch{}}
 const [id,name]=assets[asset];
 return <div className="mx" id="top" data-theme={theme}>
 <div className="mxNav"><a className="mxBrand" href="#top" aria-label="Midcentury Research"><img src="/matrix/midcentury.svg" alt="Midcentury"/></a><nav aria-label="Research navigation"><a href="#overview">Research</a></nav><div className="mxNavTools"><button onClick={changeTheme} className="mxTheme" aria-label={theme==='dark'?'Switch to light theme':'Switch to dark theme'}><StableOptions inline items={['Light mode','Dark mode']} selected={theme==='dark'?0:1}>{label=>label}</StableOptions></button><a className="mxNavAction" href="#showcase">Try the simulator ↓</a></div></div>
 <div className="mxReading"><header className="mxHero"><h1>Matrix 3D Agent</h1><p>RSI for Real2Sim</p><div className="mxByline"><b>Midcentury Research</b><span>Physical intelligence</span></div>
 <CoverReel/>
 </header>

 <aside className="mxRail"><nav aria-label="Contents">
   <span className="mxRailHeading">Contents</span><div className="mxDesktopOutline"><Contents current={current}/></div>
   <details className="mxMobileOutline"><summary>Contents</summary><Contents current={current}/></details>
 </nav></aside>
 <article className="mxArticle">
 <Chapter id="overview" title="Introduction">
   <p>Simulation has a problem. The range of actions we can take in the real world is far greater than the range we can feasibly account for by hand. In practice, that makes calibration a necessary part of building a simulation we can trust. Real2Sim inherits that burden with every object it reconstructs. If each new interaction takes an engineer watching footage, adjusting the model, and testing it again, the cost of building a reliable simulation grows with everything we want a robot to learn. For simulation to power the next generation of robotics, our systems need to become more intelligent and more autonomous.</p>
   <p>We see a path to that scale through data-driven evolution. With Akari, we explored how a renderer could learn from real imagery. Today we’re introducing Matrix 3D Agent, our first self-improving agent for Real2Sim, to bring the same principle to reconstruction. When footage shows an object behaving differently from its model, Matrix uses that evidence to repair the model and saves the test that exposed the difference. What we learn from one object can then shape how we build and test the next member of its family.</p>
 </Chapter>
 <Chapter id="architecture" title="System Architecture">
 <section className="mxSubsection" data-outline="" id="inheritance"><h3>Knowledge Inheritance</h3><p className="mxLead">Matrix keeps a shared knowledge base organized as a tree, with broad families such as rigid bodies and deformables near the root and individual assets at the leaves. When a reconstruction begins, the agent follows the path to that asset and gathers the tests, tools, and component models stored along the way. What it learns can travel back up the same path. A calibration specific to one object stays with that object, while a check that applies across a family is saved on the shared branch, where the next reconstruction can inherit it.</p>
 <p className="mxLead">For example, the clamping tools branch gives both a bench vise and a pair of locking pliers the same test. Clamp a workpiece, let go, and see whether the jaws hold under load. That shared test tells the agent what to measure, while the mechanism determines where to look if the grip slips. On the vise, the agent follows the jaw back to the screw. On the pliers, it checks whether the linkage has passed over center.</p>
 <figure className="mxTree"><figcaption className="rsiCaption">Select either member of a pair to see the shared test and how each object implements it.</figcaption>
 <InheritanceTree branches={branches} selected={branch} onSelect={setBranch}/>
 <StableOptions items={branches} selected={branch}>{b=><div className="rsiShared"><small>Inherited from {b.group}</small><p>{familyLessons[b.group]}</p></div>}</StableOptions>
 <StableOptions items={branches} selected={branch}>{b=><div className="mxLesson"><div><small>{b.leaf} check</small><h4>{b.lesson}</h4><p>{b.text}</p></div><dl><dt>Tool</dt><dd>{b.tool}</dd><dt>Base assembly</dt><dd>{b.base}</dd><dt>Transfer limit</dt><dd>{b.limit}</dd></dl></div>}</StableOptions></figure>
 </section>
 <section className="mxSubsection" data-outline="" id="learning-cycle"><h3>Self-Improvement Cycle</h3>
 <p>Before each reconstruction pass, Matrix retrieves tests from earlier builds that share a material or mechanism with the current object. Each test comes with the observation that motivated it, so the agent knows both what to check and why. If the simulated motion differs from the new footage, the agent adjusts the model and repeats the same check to see whether the edit brought the two closer.</p>
 <LearningCycle/>
 <p>A successful repair tells us what worked for one object. To learn how widely that lesson applies, Matrix carries the test into the next related build and checks it against a fresh set of observations. Over successive builds, those results help the agent decide which checks belong to the whole family and which depend on a particular design.</p>
 </section>
 <section className="mxSubsection" data-outline="" id="pipeline"><h3>Reconstruction Checks</h3>
 <p className="mxLead">Across our reconstructions, we kept seeing the same kinds of errors recur in very different objects. Those failures shaped the eight types of checks we use in Matrix, each aimed at a specific way a reconstruction can diverge from the real object.</p>
 <div className="mxPasses"><div>{checks.map(([title],i)=><button key={title} aria-pressed={check===i} onClick={()=>setCheck(i)}><span>{title}</span></button>)}</div>
 <StableOptions items={checks} selected={check}>{([title,body])=><div className="mxPassText"><h4>{title}</h4><p>{body}</p></div>}</StableOptions></div></section></Chapter>
 <Chapter id="showcase" title="Interactive Asset Library"><p className="mxLead">The library spans rigid mechanisms and deformable materials. Turn a handwheel, slide a drawer, or press into a sponge and let it recover. Drag a marked point to apply an input and use the inset to follow the response. Drag the background to orbit.</p>
 <figure className="mxLiveFigure">
   <div className="mxFigureBar">
     <label>Specimen <select aria-label="Select specimen" value={asset} onChange={e=>setAsset(+e.target.value)}>{assets.map(([k,n],i)=><option key={k} value={i}>{n}</option>)}</select></label>
   </div>
   <div className="mxFigureStage"><iframe loading="eager" key={id} title={name+' interactive simulator'} src={'/embed?asset='+id}/></div>
   <figcaption><StableOptions items={assets} selected={asset}>{([,,kind,description])=><><small>{kind}</small><p>{description}</p></>}</StableOptions><a href={'/?asset='+id}>Full inspector ↗</a></figcaption>
 </figure>
 </Chapter>
 <Chapter id="comparison" title="Evaluation"><p>We designed this evaluation to measure what the Matrix 3D pipeline adds to Astra. In the matched comparison, Astra and Matrix each get one evaluated run with the same starting observations. Matrix first builds its knowledge base in a prior run on each asset, so the comparison measures the contribution of the pipeline as a whole, including access to that prior experience.</p><p>What we've learned from this experiment is that Astra can produce assets that look convincing even when a connection essential to their use is missing. The value of the Matrix pipeline becomes clearer when we ask how an input reaches the parts it drives, what supports a moving assembly, or where another object can make contact. These relationships can be hard to see in a render, yet they are the primary driver of success for training in simulation.</p>
 <section className="mxSubsection" data-outline="" id="visual-comparison"><h3>Visual Reconstruction</h3><p className="mxLead">The turntables show twelve pairs under the same studio lighting. Across many of them, Astra captures the proportions and visible detail well enough that appearance alone gives little indication of how either model will behave. The three studies that follow look inside that gap by tracing an input through a mechanism, opening an assembly, and inspecting the surfaces available for contact.</p>
 <ComparisonLoop specimens={assets.slice(0,12)}/>
 </section>
 <ComparisonStudies/>
 </Chapter>
 <Chapter id="closing-thoughts" title="Closing Thoughts">
   <p>We don’t know what simulation will look like in the long run, either for reconstructing the real world in simulation or for transferring what we learn there back into it. What we do know, however, is that the solution will be driven by scaling data. Whether we’re collecting physical measurements by hand to calibrate a simulation, building massive knowledge bases for self-improving agents, or training neural solvers on real-world interactions, we believe learning from real experience is the only way to make simulation robust enough to model the complexities of reality.</p>
   <p>That is why we build data and simulation together at Midcentury. What we observe in the world helps us build better simulations, and the places where those simulations fall short tell us what is worth measuring next. Matrix is a step toward that future. We’re excited to see how it evolves as it gains experience and how the questions it raises shape the data we collect.</p>
 </Chapter>
 </article></div><div className="mxFooter"><a className="mxBrand" href="#top" aria-label="Midcentury Research"><img src="/matrix/midcentury.svg" alt="Midcentury"/></a><a href="#top">Back to top ↑</a></div>
 </div>
}




