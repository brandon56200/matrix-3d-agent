'use client';

import {useEffect,useRef,useState} from 'react';
import StableOptions from './stable-options';


const directory='/matrix/comparison/single-photo';

function Turntable({slug,name,playing}){
  return <>
    <span className="mxPairLabels"><span>Astra</span><span>Matrix</span></span>
    <img width="960" height="354" loading="lazy" decoding="async"
      src={directory+'/studio/'+slug+(playing?'.gif':'.webp')}
      alt={name+' studio turntable, Astra on the left and Matrix on the right'}/>
  </>;
}

export default function ComparisonLoop({specimens}){
  const [playing,setPlaying]=useState(false);
  const [selected,setSelected]=useState(null);
  const modal=useRef(null);
  useEffect(()=>{
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setPlaying(!preference.matches);
    update();preference.addEventListener('change',update);
    return ()=>preference.removeEventListener('change',update);
  },[]);
  function expand(specimen){setSelected(specimen);modal.current.showModal()}
  return <div className="mxGridCompare">
    <div className="mxGridControls mxOrbitControls"><button className="mxGridPlay" onClick={()=>setPlaying(p=>!p)}><StableOptions inline items={['Show rotation','Show stills']} selected={Number(playing)}>{label=>label}</StableOptions></button></div>
    <div className="mxPairGrid">{specimens.map(specimen=>{
      const [slug,name]=specimen;
      return <button type="button" className="mxPairTile" key={slug} onClick={()=>expand(specimen)} aria-label={'Expand '+name+' comparison'}>
        <span className="mxPairTitle">{name}<span aria-hidden="true">↗</span></span>
        <Turntable slug={slug} name={name} playing={playing&&!selected}/>
      </button>;
    })}</div>
    <dialog className="mxPairDialog" ref={modal} onClose={()=>setSelected(null)}
      aria-label={selected ? selected[1]+' expanded turntable' : 'Expanded turntable'}>
      {selected&&<>
        <img width="960" height="354" src={directory+'/studio/'+selected[0]+(playing?'.gif':'.webp')}
          alt={selected[1]+' comparison, Astra on the left and Matrix on the right'}/>
        <button className="mxDismiss" aria-label="Close expanded turntable" onClick={()=>modal.current.close()}>×</button>
      </>}
    </dialog>
  </div>
}

