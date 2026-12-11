'use client';

import { useEffect, useRef, useState } from 'react';
import { titles } from '../engine/catalog';

export default function Inspector({embedded=false}) {
  const shell = useRef(null);
  const film = useRef(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true, dispose;
    import('../engine/lab').then(({ mountInspector }) => {
      if (active) dispose = mountInspector(shell.current,{embedded});
    }).catch(() => { if (active) setError('The 3D view could not start. Enable hardware acceleration in your browser and reload.'); });
    return () => { active = false; dispose?.(); };
  }, [embedded]);

  return <div className={embedded?"studio studioEmbed":"studio"} ref={shell}>
    <header>
      <div className="brand"><span className="mark" aria-hidden="true"><i/><i/><i/></span>Interaction Studio</div>
      <div className="library"><label htmlFor="assets">Asset library</label><select id="assets" defaultValue="locking-pliers">{Object.entries(titles).map(([id,title]) => <option key={id} value={id}>{title}</option>)}</select></div>
    </header>
    <main>
      <section className="workspace" aria-label="Viewport">
        <div className="toolbar"><span className="scene-label"><i aria-hidden="true"/>Scene</span><span id="setting"></span><button id="frameAsset" title="Frame whole asset">Fit view <span aria-hidden="true">⌗</span></button></div>
        <div id="stage" aria-label="Interactive 3D asset"><div id="response" hidden><span id="responseLabel"/></div><div id="dots"/><div id="status" role="status">Loading workspace…</div>{error && <p className="error" role="alert">{error}</p>}</div>
        <div className="navigation"><span><b>Orbit</b> Drag background</span><span><b>Zoom</b> Scroll or pinch</span><label><input id="follow" type="checkbox" defaultChecked/> Follow motion</label></div>
      </section>
      <aside aria-label="Asset inspector">
        <div className="asset-summary"><h1 id="title">Asset inspector</h1><button className="film-link" onClick={() => film.current.showModal()}><span aria-hidden="true">▷</span> <span id="filmLinkText">Watch cinematic</span></button></div>
        <section id="gripsPanel" className="grips"><h2>Grab points</h2><div id="views"/></section>
        <section id="tidelPanel" className="controls" hidden><h2>Inspect geometry</h2>
          <label>Show part <select id="tidelPart" defaultValue=""/></label>
          <label><input type="checkbox" id="tidelWire"/> Wireframe</label>
          <label id="tidelPlayback" hidden><input type="checkbox" id="tidelReplay"/> Inspect recorded deformation</label>
          <button id="tidelReset">Reset physics</button>
          <label id="tidelSamples" hidden>Recorded sponge deformation <input id="tidelStep" type="range" min="0" max="150" step="1" defaultValue="0"/><output id="tidelTime"/></label>
        </section>
        <section id="simulationPanel" className="controls"><h2>Simulation</h2><div className="actions"><button id="block">Add test block</button><button id="reset">Reset asset</button></div>
          <button id="beltSwitch" hidden>Start motor</button><div id="motor" hidden><button id="back">Hold −</button><button id="forward">Hold +</button></div>
          <label id="calView" hidden>Close-up<select id="calSelect"><option value="dial">Dial face</option><option value="roller">Toothed roller</option></select></label>
        </section>
        <details><summary>Mechanism notes</summary><p id="note"/></details>
        <details id="jointPanel"><summary>Joint readings</summary><p id="values"/></details>
      </aside>
    </main>
    <dialog ref={film} aria-label="Asset cinematic" onClose={() => film.current.querySelector('video').pause()} onClick={e => { if(e.target === film.current) film.current.close(); }}>
      <div className="film-head"><h2 id="filmTitle">Cinematic</h2><button autoFocus onClick={() => film.current.close()}>Close</button></div><video id="film" controls preload="none" playsInline/>
    </dialog>
  </div>;
}
