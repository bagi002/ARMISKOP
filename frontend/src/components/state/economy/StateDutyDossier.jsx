import { useMultiplayer } from '../../../context/MultiplayerContext';
import useStateDebtRepay from '../../../hooks/useStateDebtRepay';
import { formatPercent } from '../../../utils/cityEconomyUi';
import { marketContractLink } from '../../../utils/marketDeskUi';
import { formatTurn } from '../../../utils/procurementUi';
import { DEBT_KIND_LABELS, DEBT_STATUS_LABELS } from '../../../utils/stateFinanceUi';
import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { Dossier, DossierSection } from '../../komanda';
import { GameButton } from '../../ui';
import StateArmyUpkeepCard from '../StateArmyUpkeepCard';
import { REPAYABLE_KINDS } from '../StateDebtTable';
import StateUnPaymentsCard from '../StateUnPaymentsCard';

function Facts({ rows }) {
  return (
    <dl className="ks-duty-facts">
      {rows.filter(Boolean).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  );
}

function DebtDossier({ duty, simulationId, stateId, onChanged }) {
  const { ownsState } = useMultiplayer();
  const { busyKey, repay } = useStateDebtRepay({ simulationId, stateId, onChanged });
  const { debt, incoming } = duty;
  const canRepay = !incoming && ownsState(stateId) && debt.status === 'active' && REPAYABLE_KINDS.has(debt.kind);
  const kind = DEBT_KIND_LABELS[debt.kind] ?? debt.kind;
  return (
    <Dossier title={duty.label} subtitle={`${incoming ? 'Otplaćuje nama' : 'Država otplaćuje'} · ${kind}`} score={formatSettlementAmount(debt.remainingAmount)} scoreNote="preostali dug"
      actions={canRepay ? <GameButton busy={Boolean(busyKey)} busyLabel="Otplata…" onClick={() => repay(debt)}>Prijevremena otplata</GameButton> : null}>
      <DossierSection title="Uslovi otplate"><Facts rows={[
        ['Status', DEBT_STATUS_LABELS[debt.status] ?? debt.status],
        ['Rata po potezu', formatSettlementAmount(debt.installmentAmount)],
        ['Otplaćeno rata', `${debt.paidInstallments}/${debt.installmentCount}${debt.remainingInstallments > 0 ? ` (još ${debt.remainingInstallments})` : ''}`],
        ['Glavnica', formatSettlementAmount(debt.principalAmount)],
        ['Kamata', debt.kind === 'reparation' ? '—' : formatPercent(debt.interestPercent, 1)],
        debt.resolutionNumber ? ['Rezolucija UN', debt.resolutionNumber] : null
      ]} /></DossierSection>
    </Dossier>
  );
}

function ContractDossier({ duty, simulationId, returnTo, timeline }) {
  const { contract, installment } = duty;
  const link = marketContractLink(simulationId, contract.armyId, contract.id, returnTo);
  return (
    <Dossier title={contract.productName} subtitle={`Rata ugovora · ${contract.companyName}`} score={formatSettlementAmount(installment.amount)} scoreNote="ova rata"
      actions={link ? <GameButton to={link}>Otvori ugovor</GameButton> : null}>
      <DossierSection title="Ugovor"><Facts rows={[
        ['Dospijeva', formatTurn(installment.dueTurn, timeline)],
        ['Količina', `${contract.quantity} kom`],
        ['Vrijednost ugovora', formatSettlementAmount(contract.totalValue)],
        ['Plaćeno do sada', formatSettlementAmount(contract.paidTotal)],
        ['Vojska', contract.armyName ?? '—']
      ]} /></DossierSection>
    </Dossier>
  );
}

// Dosije izabrane obaveze (REQ-SW-1387). Održavanje i UN zadržavaju cijeli raniji prikaz, i kad nema dospjele stavke.
function StateDutyDossier({ duty, filter, record, onOpenLedger, ...props }) {
  if (duty?.source === 'debt') return <DebtDossier key={duty.id} duty={duty} {...props} />;
  if (duty?.source === 'contract') return <ContractDossier key={duty.id} duty={duty} {...props} />;
  const kind = duty?.kind ?? filter;
  const showsUpkeep = duty ? duty.id === 'army_upkeep' : filter === 'upkeep';
  const showsUn = kind === 'un';
  if (!duty && !showsUpkeep && !showsUn) return <Dossier empty={{ title: 'Nema izabrane obaveze', message: 'Izaberi stavku u spisku ili drugi filter.' }} />;
  const title = duty?.label ?? (showsUn ? 'Plaćanja UN' : 'Održavanje naoružanja');
  return (
    <Dossier title={title} subtitle={duty ? `Sljedeći obračun${duty.isEstimate ? ' · procjena' : ''}` : 'Nema dospjele stavke'}
      score={duty ? formatSettlementAmount(duty.amount) : null}
      actions={<GameButton onClick={() => onOpenLedger('expense')}>Knjiga rashoda</GameButton>}>
      {duty?.item?.detail ? <DossierSection title="Osnov"><p>{duty.item.detail}</p></DossierSection> : null}
      {showsUpkeep ? <StateArmyUpkeepCard upkeep={record.armyUpkeep} /> : null}
      {showsUn ? <StateUnPaymentsCard un={record.un} lastTurn={record.expenses.last} /> : null}
    </Dossier>
  );
}

export default StateDutyDossier;
