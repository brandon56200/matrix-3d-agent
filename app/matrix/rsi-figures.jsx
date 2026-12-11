// Each row in the tree corresponds to one specimen in the lesson library.
export function InheritanceTree({branches,selected,onSelect}) {
  const families=[...new Set(branches.map(b=>b.family))];
  const groups=[...new Set(branches.map(b=>b.group))];
  const row=i=>(i+.5)*100/branches.length;
  const center=(key,name)=>{
    const rows=branches.flatMap((b,i)=>b[key]===name?[row(i)]:[]);
    return (rows[0]+rows.at(-1))/2;
  };
  const fork=(x,y,endX,endY)=>`M ${x} ${y} C ${(x+endX)/2} ${y}, ${(x+endX)/2} ${endY}, ${endX} ${endY}`;
  return <div className="rsiTree">
    <div className="rsiTreePlot" style={{height:branches.length*55}}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {families.map(f=><path key={f} className={branches[selected].family===f?'selected':''} d={fork(9,50,31,center('family',f))}/>)}
        {groups.map(g=>{
          const parent=branches.find(b=>b.group===g).family;
          return <path key={g} className={branches[selected].group===g?'selected':''} d={fork(31,center('family',parent),57,center('group',g))}/>;
        })}
        {branches.map((b,i)=><path key={b.leaf} className={selected===i?'selected':branches[selected].group===b.group?'sibling':''} d={fork(57,center('group',b.group),83,row(i))}/>)}
      </svg>
      <span className="rsiNode rsiRoot"><small>Root</small>Global library</span>
      {families.map(f=><span className="rsiNode rsiFamily" key={f} style={{top:center('family',f)+'%'}}>{f}</span>)}
      {groups.map(g=><span className="rsiNode rsiGroup" key={g} style={{top:center('group',g)+'%'}}>{g}</span>)}
      {branches.map((b,i)=><button key={b.leaf} className="rsiNode rsiLeaf" style={{top:row(i)+'%'}} aria-pressed={selected===i} onClick={()=>onSelect(i)}>
        {b.leaf}
      </button>)}
    </div>
  </div>;
}

export function LearningCycle(){
  return <figure className="rsiCycleFigure">
    <div className="rsiCyclePlot" role="group" aria-label="How a repair reaches the next build">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><marker id="rsi-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L9 5L0 10Z"/></marker></defs>
        <path className="rsiFlow" markerEnd="url(#rsi-arrow)" d="M41 25 H58"/>
        <path className="rsiFlow" markerEnd="url(#rsi-arrow)" d="M77 40 V59"/>
        <path className="rsiFlow" markerEnd="url(#rsi-arrow)" d="M59 75 H42"/>
        <path className="rsiFlow return" markerEnd="url(#rsi-arrow)" d="M23 60 V41"/>
      </svg>
      <ol>
        <li><strong>Retrieve</strong><span>Bring family tests into the new build.</span></li>
        <li><strong>Build and probe</strong><span>Run the interaction against the observations.</span></li>
        <li><strong>Repair and retest</strong><span>Save the edit and the result on this specimen.</span></li>
        <li><strong>Update the family</strong><span>Use independent cases to extend or narrow the lesson.</span></li>
      </ol>
    </div>
    <figcaption>The return arrow marks the start of a new reconstruction.</figcaption>
  </figure>;
}
