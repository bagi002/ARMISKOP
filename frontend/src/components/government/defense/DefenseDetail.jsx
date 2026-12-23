import { useEffect, useRef } from 'react';
import { DEFENSE_POST } from '../../../utils/defenseDeskUi';
import { buildDefenseTreasury } from '../../../utils/defenseOverviewUi';
import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { GameButton, LoadingState } from '../../ui';
import MinistryTimeline from '../mandate/MinistryTimeline';
import DefenseReport from './DefenseReport';

const TITLES = { spending: 'Potrošnja', report: 'Izvještaj', history: 'Istorija resora' };
const LABELS = { spending: 'Potrošnja kase Vojska', report: 'Izvještaj Ministarstva odbrane', history: 'Istorija Ministarstva odbrane' };

function DefenseSpending({ finances, simulationId, stateId, onReport, onBudgets }) {
  const treasury = buildDefenseTreasury(finances.record);
  const expenses = finances.record?.expenses?.last;
  const military = expenses?.groups?.find(({ key }) => key === 'military');
  const statePath = `/simulations/${simulationId}/states/${stateId}`;
  return (
    <>
      <h5>Kasa Vojska</h5>
      <dl className="ks-defense-spending">
        <div><dt>Stanje kase</dt><dd>{formatSettlementAmount(treasury?.balance)}</dd></div>
        <div><dt>Očekivani priliv</dt><dd>{formatSettlementAmount(treasury?.income)}</dd></div>
        <div><dt>Obaveze sljedećeg obračuna</dt><dd>{formatSettlementAmount(treasury?.mandatory)}</dd></div>
        {(treasury?.costs ?? []).map((cost) => (
          <div key={cost.key} className="is-part"><dt>{cost.label}<small>{cost.detail}</small></dt><dd>{formatSettlementAmount(cost.amount)}</dd></div>
        ))}
      </dl>
      <div className="ks-defense-links">
        <GameButton size="small" onClick={onBudgets}>Budžeti vojski</GameButton>
        <GameButton size="small" to={`${statePath}?tab=economy&view=budgets`}>Raspodjela</GameButton>
      </div>
      <h5>Vojni rashodi</h5>
      <p>{expenses?.hasData ? <>Potvrđeni iznos · potez {expenses.turnNumber}: <strong>{formatSettlementAmount(military?.amount ?? 0)}</strong></> : 'Nema potvrđenog iznosa.'}</p>
      <div className="ks-defense-links">
        <GameButton size="small" onClick={() => onReport()}>Izvještaj resora</GameButton>
        <GameButton size="small" to={`${statePath}?tab=economy&view=ledger&ledger=expense&period=last`}>Knjiga rashoda</GameButton>
      </div>
    </>
  );
}

// Detalj desno u Pregledu (REQ-SW-1411): Potrošnja, Izvještaj ili Istorija. Fokus ide na detalj kad ga igrač otvori.
function DefenseDetail({ kind, shouldFocus, government, mandate, finances, simulationId, stateId, selected, onSelect, onReport, onBudgets, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    if (shouldFocus.current) ref.current?.focus();
    shouldFocus.current = false;
  }, [kind, shouldFocus]);
  const options = mandate.record?.options ?? [];
  return (
    <section ref={ref} tabIndex={-1} className="ks-plate ks-defense-detail" aria-label={LABELS[kind]}>
      <header><h4>{TITLES[kind]}</h4><GameButton size="small" onClick={onClose}>Zatvori</GameButton></header>
      <div className="ks-scroll">
        {kind === 'spending' ? (
          <DefenseSpending finances={finances} simulationId={simulationId} stateId={stateId} onReport={onReport} onBudgets={onBudgets} />
        ) : kind === 'report' ? (
          !mandate.record && !mandate.error ? <LoadingState message="Učitavanje izvještaja…" /> : <DefenseReport options={options} selected={selected} onSelect={onSelect} />
        ) : mandate.record || government.record ? (
          <MinistryTimeline changes={mandate.record?.changes} decisions={government.record?.recentDecisions} post={DEFENSE_POST} />
        ) : <p>Istorija još nije dostupna.</p>}
      </div>
    </section>
  );
}

export default DefenseDetail;
