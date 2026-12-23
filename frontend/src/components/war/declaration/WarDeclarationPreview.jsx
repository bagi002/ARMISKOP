import { Link } from 'react-router-dom';
import { UNKNOWN } from '../../../utils/foreignStateUi';
import { buildConsequences, buildForceTable, describeCasusBelli, joinNames } from '../../../utils/warDeclarationUi';

const names = (partners) => (partners.length ? joinNames(partners.map((partner) => partner.name)) : 'nema');

function ForceTable({ preview }) {
  const { rows, allies, balance, hasConfederation } = buildForceTable(preview);
  const color = (profiles) => profiles[0]?.color ?? undefined;
  return (
    <section className="ks-versus ks-war-forces" aria-label="Odnos snaga" style={{ '--ks-mi': color(preview.own), '--ks-oni': color(preview.opponents) }}>
      <table>
        <thead>
          <tr>
            <td><h3>Odnos snaga</h3></td>
            <th scope="col"><span className="ks-swatch is-own" aria-hidden="true" />{joinNames(preview.own.map((profile) => profile.name))}</th>
            <td aria-hidden="true" />
            <th scope="col"><span className="ks-swatch" aria-hidden="true" />{joinNames(preview.opponents.map((profile) => profile.name))}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th><td className={row.own === UNKNOWN ? 'ks-tone-quiet' : undefined}>{row.own}</td>
              <td className="ks-versus-bar" aria-hidden="true">{row.share === null ? null : <span><i style={{ width: `${row.share}%` }} /></span>}</td>
              <td className={row.other === UNKNOWN ? 'ks-tone-quiet' : undefined}>{row.other}</td>
            </tr>
          ))}
          <tr className="ks-versus-names"><th scope="row">Saveznici</th><td>{names(allies.own)}</td><td aria-hidden="true" /><td>{names(allies.other)}</td></tr>
        </tbody>
      </table>
      <p><b>{balance}</b>{hasConfederation ? ' Snaga konfederacije uključuje njene članice.' : ''}</p>
    </section>
  );
}

function ConsequenceList({ preview }) {
  return (
    <ul className="ks-list ks-war-consequences">
      {buildConsequences(preview).map((entry) => (
        <li key={entry.key}><span>{entry.text}{entry.detail ? <small>{entry.detail}</small> : null}</span>{entry.value ? <b className={`ks-tone-${entry.tone}`}>{entry.value}</b> : null}</li>
      ))}
    </ul>
  );
}

// Procjena prije potvrde (REQ-SW-1392): snage, povod i posljedice koje je server dobio probnom objavom.
function WarDeclarationPreview({ simulationId, preview }) {
  return (
    <div className="ks-war-preview">
      <ForceTable preview={preview} />
      <section aria-label="Posljedice">
        <h3>Posljedice</h3>
        {preview.consequences ? <ConsequenceList preview={preview} /> : <p className="ks-tone-bad">{preview.blocker.message}</p>}
        <h3>Povod za rat</h3>
        {describeCasusBelli(preview).map((text) => <p key={text}>{text}</p>)}
        {preview.currentWars.map((war) => (
          <p key={war.warId} className="ks-tone-warn">Već ste u istom ratu: <Link to={`/simulations/${simulationId}/wars/${war.warId}`}>{war.name}</Link></p>
        ))}
      </section>
    </div>
  );
}

export { ConsequenceList };
export default WarDeclarationPreview;
