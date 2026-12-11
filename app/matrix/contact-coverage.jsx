import archived from '../../public/matrix/comparison/single-photo/surface-probes.json';
import repairs from '../../public/matrix/comparison/single-photo/revisions/surface-probes.json';
import {titles} from '../../engine/catalog';

const rows = Object.entries({...archived,...repairs}).map(([id, sample]) => ({
  name: titles[id],
  part: sample.label + (id in repairs ? ' · revised' : ''),
  astra: 100 * sample.vanilla.within2mm / sample.vanilla.samples,
  matrix: 100 * sample.matrix.within2mm / sample.matrix.samples,
}));
const mean = key => rows.reduce((sum, row) => sum + row[key], 0) / rows.length;
const average = {name: 'Average', part: 'Equal weight per asset', astra: mean('astra'), matrix: mean('matrix')};
const percent = value => Number(value.toFixed(1)) + '%';

function PlotRow({row}) {
  return <tr>
    <th scope="row">{row.name}<span>{row.part}</span></th>
    <td aria-hidden="true"><div className="mxDotTrack">
      <i className="mxDotLine" style={{left: Math.min(row.astra,row.matrix)+'%', width: Math.abs(row.matrix-row.astra)+'%'}}/>
      <i className="mxDotA" style={{left:row.astra+'%'}}/><i className="mxDotM" style={{left:row.matrix+'%'}}/>
    </div></td>
    <td>{percent(row.astra)}</td><td>{percent(row.matrix)}</td>
  </tr>;
}

export default function ContactCoverage(){
  return <figure className="mxCoverage" aria-labelledby="coverage-title">
    <h4 id="coverage-title">Contact-Surface Coverage Across 12 Assets</h4>
    <table aria-labelledby="coverage-title"><thead><tr><th scope="col">Working part</th>
      <th scope="col"><div className="mxDotAxis"><span>0%</span><span>50%</span><span>100%</span></div></th>
      <th scope="col" className="mxKeyA">Astra</th><th scope="col" className="mxKeyM">Matrix</th>
    </tr></thead><tbody>{rows.map(row=><PlotRow key={row.name} row={row}/>)}</tbody>
    <tfoot><PlotRow row={average}/></tfoot></table>
    <figcaption>Each row shows the share of 256 surface samples within 2 mm of authored USD collision geometry. The Matrix pallet jack and bench vise include contact geometry added after the initial audit. Those two parts originally scored 0%, giving Matrix a fleet average of 83.2% before repair. Astra uses the same single-photo builds in both measurements.</figcaption>
  </figure>;
}
