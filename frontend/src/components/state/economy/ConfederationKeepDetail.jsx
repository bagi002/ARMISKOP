import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';

// Detalj kase Industrija u konfederaciji: ko plaća čuvanje nivoa fabrika u sljedećem potezu (REQ-SW-1550).
function ConfederationKeepDetail({ keep }) {
  const { total, federal, members, missing, missingFactories, share, passiveMembers } = keep;
  return (
    <section aria-label="Čuvanje nivoa fabrika">
      <h5>Čuvanje nivoa fabrika</h5>
      {total > 0 ? (
        <>
          <p className="ks-tone-quiet">Procjena za sljedeći potez uz udio Industrije {share}%.</p>
          <dl>
            <div><dt>Treba ukupno</dt><dd>{formatSettlementAmount(total)}</dd></div>
            <div><dt>Plaća konfederacija</dt><dd>{formatSettlementAmount(federal)}</dd></div>
            <div><dt>Očekuje se od republika</dt><dd>{members > 0 ? formatSettlementAmount(members) : 'ništa'}</dd></div>
            <div className={missing > 0 ? 'ks-tone-warn' : undefined}><dt>Fali</dt><dd>{formatSettlementAmount(missing)}</dd></div>
          </dl>
          {members > 0 ? null : <p className={missing > 0 ? 'ks-tone-warn' : 'ks-tone-quiet'}>Republike ne pokrivaju ništa od čuvanja.</p>}
          {missingFactories > 0 ? <p className="ks-tone-warn">Fabrike koje niko ne sačuva: {missingFactories}.</p> : null}
        </>
      ) : <p className="ks-tone-quiet">Nijednoj fabrici sada ne prijeti pad nivoa.</p>}
      {passiveMembers.length ? (
        <p className="ks-tone-quiet">Bez cilja „Čuvanje nivoa“: {passiveMembers.join(', ')}. Njihov dio ne može se procijeniti, pa ovdje nije uračunat.</p>
      ) : null}
    </section>
  );
}

export default ConfederationKeepDetail;
