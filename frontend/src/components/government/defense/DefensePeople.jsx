import { Link } from 'react-router-dom';
import { describeCandidateShortage } from '../../../utils/candidateSupplyUi';
import { engineerPath } from '../../../utils/educationUi';
import { describeLastReport } from '../../../utils/mandateUi';
import { ErrorState, GameButton, LoadingState } from '../../ui';
import CandidateShortage from '../CandidateShortage';
import RetirementNote from '../RetirementNote';

function VacantPost({ government, overview, canEdit, onAppoint }) {
  const shortage = describeCandidateShortage(government.record, overview.post);
  const perks = overview.post.perks ?? [];
  return (
    <>
      <div className="ks-defense-line">
        <p><strong>{overview.acting ? 'Vršilac dužnosti (v.d.)' : 'Mjesto je upražnjeno'}</strong>
          <small>{overview.acting ? 'Vodi uključene smjernice, ali bez perka i bonusa ministra.' : 'Resor bez ministra ne daje bonus.'}</small></p>
        {canEdit ? <GameButton size="small" variant="primary" disabled={government.busy || Boolean(shortage)} title={shortage?.reason} onClick={onAppoint}>Imenuj</GameButton> : null}
      </div>
      {perks.length ? <p className="ks-tone-quiet">Imenovanjem dobijaš jedno od: {perks.map((perk) => perk.label).join(', ')}.</p> : null}
      {canEdit ? <CandidateShortage shortage={shortage} /> : null}
    </>
  );
}

// Ministar (REQ-SW-1411): nosilac i šta daje državi, ili prazno mjesto sa imenovanjem i pravim razlogom kad kandidata nema.
function DefenseMinister({ government, overview, simulationId, canEdit, onAppoint }) {
  const { holder, post } = overview;
  return (
    <section className="ks-plate" aria-label="Ministar odbrane">
      <h4>Ministar</h4>
      {holder ? (
        <>
          <p className="ks-defense-holder">
            <Link to={engineerPath(simulationId, holder.id)}>{holder.fullName}</Link>
            <small>Perk {holder.perkLabel} · nivo {Number(holder.perkLevel) || 0}/10{post?.appointedTurn != null ? ` · na funkciji od poteza ${post.appointedTurn}` : ''}</small>
          </p>
          {post?.contribution ? <p>{post.contribution.effectText}{post.contribution.breakIn < 1 ? ' · prvi potez: pola bonusa' : ''}</p> : null}
          <RetirementNote retirement={holder.retirement} />
        </>
      ) : post ? <VacantPost government={government} overview={overview} canEdit={canEdit} onAppoint={onAppoint} />
        : government.error ? null : <LoadingState message="Učitavanje nosioca…" />}
      {government.error ? <ErrorState compact message={government.error} onRetry={government.reload} /> : null}
    </section>
  );
}

function DefenseMandateSummary({ mandate, overview, drafts, canEdit, onMandate, onReport }) {
  const options = mandate.record?.options ?? [];
  const hasDraft = options.some(({ key }) => drafts[key]);
  const status = overview.active ? `${overview.active} od ${options.length} smjernica uključeno` : 'Nijedna smjernica nije uključena';
  return (
    <section className="ks-plate" aria-label="Mandat Odbrane">
      <div className="ks-defense-line">
        <h4>Mandat</h4>
        {canEdit ? <GameButton size="small" onClick={onMandate}>Uredi</GameButton> : null}
      </div>
      {mandate.record ? <p>{status}{hasDraft ? ' · nacrt nije sačuvan' : ''}</p> : mandate.error ? <p>Smjernice nisu dostupne.</p> : <LoadingState message="Učitavanje smjernica…" />}
      {options.length ? (
        <ul className="ks-defense-rows">
          {options.map((option) => (
            <li key={option.key}>
              <button type="button" className="ks-defense-row" aria-label={`Izvještaj smjernice ${option.label}`} onClick={() => onReport(option.key)}>
                <span>{option.label}<small>{option.lastReport ? describeLastReport(option.lastReport) : 'Još nema izvještaja.'}</small></span>
                <strong className={option.enabled ? 'ks-tone-good' : 'ks-tone-quiet'}>{option.enabled ? 'Uključena' : 'Isključena'}</strong>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function DefenseRecentDecisions({ entries, latest, isReady, onReport, onHistory }) {
  return (
    <section className="ks-plate" aria-label="Posljednje odluke">
      <div className="ks-defense-line">
        <h4>Posljednje odluke</h4>
        <span className="ks-defense-links">
          <GameButton size="small" onClick={() => onReport(latest?.key)}>Otvori izvještaj</GameButton>
          <GameButton size="small" onClick={onHistory}>Istorija</GameButton>
        </span>
      </div>
      {latest ? <p>Posljednje izvršeno: <strong>{latest.label}</strong> · {latest.lastReport.actions[0]?.text ?? latest.lastReport.actions[0]}</p> : null}
      {entries.length ? (
        <ul className="ks-defense-rows">
          {entries.map((entry) => (
            <li key={entry.key}>
              <button type="button" className="ks-defense-row" onClick={() => onReport(entry.optionKey)}>
                <span>{entry.title}<small>{[`Potez ${entry.turn}`, entry.text].filter(Boolean).join(' · ')}</small></span>
                <strong className="ks-tone-quiet">{entry.tag}</strong>
              </button>
            </li>
          ))}
        </ul>
      ) : <p>{isReady ? 'Još nema odluka.' : 'Odluke još nisu dostupne.'}</p>}
    </section>
  );
}

export { DefenseMandateSummary, DefenseMinister, DefenseRecentDecisions };
