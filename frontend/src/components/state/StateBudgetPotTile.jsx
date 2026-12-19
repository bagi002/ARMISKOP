import { Link } from 'react-router-dom';
import { formatEur } from '../../utils/cityEconomyUi';
import { expectedInflow, resolvePotCoverage, resolvePotMeta } from '../../utils/stateBudgetPotsUi';
import { GameButton } from '../ui';


function CoverageLine({ coverage }) {
  if (coverage.percent === null) return <p className="budget-pot-coverage is-none">Nema obaveza sljedećeg obračuna</p>;
  return (
    <div className={`budget-pot-coverage ${coverage.tone}`}>
      <div className="budget-pot-coverage-head">
        <span>Obaveze sljedećeg obračuna</span>
        <strong>{formatEur(coverage.mandatory)}</strong>
      </div>
      <div className="budget-meter"><span style={{ width: `${coverage.percent}%` }} /></div>
      <small>{coverage.missing > 0 ? `Stanje pokriva ${coverage.percent}%, fali ${formatEur(coverage.missing)}` : 'Stanje pokriva sve obaveze'}</small>
    </div>
  );
}

// Namjenska rezerva kase Obrazovanje dok drzava stedi za prvi univerzitet (REQ-SW-758).
function UniversityReserve({ reserve }) {
  if (!reserve) return null;
  const percent = Math.min(100, Math.floor((reserve.reserved / reserve.target) * 100));
  return (
    <div className="budget-pot-coverage">
      <div className="budget-pot-coverage-head">
        <span>Rezervisano za prvi univerzitet</span>
        <strong>{formatEur(reserve.reserved)} od {formatEur(reserve.target)}</strong>
      </div>
      <div className="budget-meter"><span style={{ width: `${percent}%` }} /></div>
      <small>{reserve.missing > 0 ? `Fali još ${formatEur(reserve.missing)}` : 'Novac za gradnju je skupljen'}</small>
      {reserve.reason ? <small>{reserve.reason}</small> : null}
    </div>
  );
}

// Jedan namenski budzet: stanje, pokrivenost obaveza, procenat priliva (klizac) i procena posle obracuna.
function StateBudgetPotTile({ entry, share, expectedIncome, canEdit, onShareChange }) {
  const meta = resolvePotMeta(entry.key);
  const inflow = expectedInflow(expectedIncome, share);
  const coverage = resolvePotCoverage(entry, inflow);
  const belowMinimum = Number(share) < entry.minimumShare;
  return (
    <article className={`budget-pot-tile ${belowMinimum ? 'is-below-minimum' : ''}`} style={{ '--pot-color': meta.color }}>
      <header>
        <h3><i aria-hidden="true" />{entry.label}</h3>
        {entry.minimumShare > 0 ? <span className="budget-pill is-warn">min {entry.minimumShare}%</span> : null}
        {entry.key === 'military' ? <GameButton variant="ghost" className="budget-pot-armies" to={{ search: '?tab=armies' }}>Budžeti vojski</GameButton> : null}
      </header>
      <strong className={`budget-pot-balance ${entry.balance < 0 ? 'is-bad' : ''}`}>{formatEur(entry.balance)}</strong>
      <p className="budget-pot-pays">{meta.pays}</p>
      <CoverageLine coverage={coverage} />
      <UniversityReserve reserve={entry.universityReserve} />
      <div className="budget-pot-share">
        <label htmlFor={`pot-share-${entry.key}`}>Procenat priliva</label>
        <div className="budget-pot-share-row">
          <input id={`pot-share-${entry.key}`} type="range" min="0" max="100" step="1" value={Number(share) || 0} disabled={!canEdit}
            onChange={(event) => onShareChange(entry.key, event.target.value)} />
          <span className="budget-pot-share-value">
            <input type="number" min="0" max="100" step="1" value={share ?? ''} disabled={!canEdit} aria-label={`Procenat za ${entry.label}`}
              onChange={(event) => onShareChange(entry.key, event.target.value)} />%
          </span>
        </div>
        {belowMinimum ? <small className="is-warn">Ispod minimuma; pri čuvanju biće podignuto na {entry.minimumShare}%.</small> : null}
      </div>
      <dl className="budget-pot-forecast">
        <div><dt>Priliv po potezu</dt><dd className="is-good">+{formatEur(inflow)}</dd></div>
        <div><dt>Poslije obračuna</dt><dd className={coverage.after < 0 ? 'is-bad' : ''}>{formatEur(coverage.after)}</dd></div>
      </dl>
    </article>
  );
}

export default StateBudgetPotTile;
