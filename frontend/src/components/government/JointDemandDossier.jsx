import { countLabel } from '../../../../shared/turnTasks/turnTaskPolicy.js';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useJointDemand from '../../hooks/useJointDemand';
import { formatEur } from '../../utils/cityEconomyUi';
import { describePendingDecision } from '../../utils/governmentCabinetUi';
import { describeJointTitle } from '../../utils/jointDemandUi';
import { CONTRIBUTION_BASIS_LABEL } from '../../utils/memberRightsUi';
import { GameButton, GameModal } from '../ui';
import DemandRuleOffer from './DemandRuleOffer';
import JointDemandTable from './JointDemandTable';

function describeIncome(value) {
  if (Math.round(value) === 0) return 'bez promjene';
  return `${value > 0 ? '+' : '−'}${formatEur(Math.abs(value))} po potezu`;
}

// Zahtjevi republika iz istog poteza kao jedna depeša (REQ-SW-1410, #887): jedan prozor i jedno slanje, uz izuzetak
// i kontraponudu po republici. Odluke u bazi ostaju pojedinačne; greška jedne ne zaustavlja ostale.
function JointDemandDossier({ simulationId, decisions, position, total, onResolved, onClose }) {
  const multiplayer = useMultiplayer();
  const joint = useJointDemand(simulationId, decisions);
  const { rows, summary, resolvedIds, isSending } = joint;
  const hasOpen = resolvedIds.length < rows.length;
  const earliest = decisions.reduce((left, right) => (right.expiresTurn < left.expiresTurn ? right : left));
  const deadline = describePendingDecision(earliest, { turnNumber: multiplayer.status?.turnNumber ?? 0 }).deadline;
  const stateName = earliest.stateName ?? `Država #${earliest.stateId}`;
  const close = () => (resolvedIds.length ? onResolved(resolvedIds) : onClose());
  const send = async () => {
    const sentIds = await joint.send();
    if (sentIds) onResolved([...new Set([...resolvedIds, ...sentIds])]);
  };
  return (
    <GameModal isOpen className="joint-demand-modal" eyebrow={`Depeša · ${stateName}${total > 1 ? ` · ${position}/${total}` : ''}`}
      title={describeJointTitle(rows)} subtitle={`${countLabel(rows.length, ['republika', 'republike', 'republika'])} · ${deadline.text} · doprinos je ${CONTRIBUTION_BASIS_LABEL}`}
      onClose={isSending ? undefined : close}
      footer={(
        <div className="joint-demand-foot">
          <dl aria-live="polite">
            <div><dt>Prihod konfederacije</dt><dd className={summary.income < 0 ? 'negative' : undefined}>{describeIncome(summary.income)}</dd></div>
            <div><dt>Nezadovoljne republike</dt><dd>{summary.unhappy}</dd></div>
            <div><dt>Bez odgovora</dt><dd>{summary.open}</dd></div>
          </dl>
          {hasOpen ? (
            <GameButton variant="primary" busy={isSending} busyLabel="Slanje odgovora…" disabled={!summary.ready || summary.invalid > 0}
              title={summary.invalid ? 'Upiši doprinos od 0 do 100 za svaku kontraponudu' : undefined} onClick={send}>
              {summary.ready ? `Pošalji odgovore (${summary.ready})` : 'Izaberi odgovore'}
            </GameButton>
          ) : <GameButton variant="primary" onClick={close}>Zatvori</GameButton>}
        </div>
      )}>
      <div className="joint-demand-tools">
        <p>Odaberi odgovor za svaku republiku. Red bez odgovora ostaje na čekanju.</p>
        <GameButton disabled={isSending || !hasOpen} onClick={() => joint.fillAll('confirm')}>Prihvati sve</GameButton>
        <GameButton disabled={isSending || !hasOpen} onClick={() => joint.fillAll('reject')}>Odbij sve</GameButton>
      </div>
      {joint.details.error ? (
        <p className="so-note is-error" role="alert">{joint.details.error} Odgovor je i dalje moguć. <GameButton size="small" variant="ghost" onClick={joint.reload}>Pokušaj ponovo</GameButton></p>
      ) : null}
      <JointDemandTable rows={rows} draft={joint.draft} disabled={isSending} onAnswer={joint.setAnswer} />
      <DemandRuleOffer simulationId={simulationId} stateId={earliest.stateId} disabled={isSending}
        readAnswers={() => rows.map((row) => ({ memberId: row.memberId, requested: row.requested, ...joint.draft[row.id] }))} />
      {joint.error ? <p className="so-note is-error" role="alert">{joint.error}</p> : null}
    </GameModal>
  );
}

export default JointDemandDossier;
