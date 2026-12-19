import { useState } from 'react';
import { repayStateDebt } from '../../api/simulationStateFinanceApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { formatEur } from '../../utils/cityEconomyUi';
import { EmptyState, GamePanel, StatTile, useConfirm, useToast } from '../ui';
import StateDebtTable from './StateDebtTable';

// Krediti drzave: dug i rata po potezu, MMF i krediti drugih drzava, reparacije i potrazivanja (REQ-SW-264);
// prijevremena otplata ostatka sa ugovorenom kamatom iz spoljne kase (REQ-SW-429); tema "Dugovi i krediti" (REQ-SW-623).
function StateLoansCard({ simulationId, stateId, debts, onChanged }) {
  const { ownsState } = useMultiplayer();
  const [busyKey, setBusyKey] = useState('');
  const confirm = useConfirm();
  const { notify } = useToast();
  const owed = [...debts.imf, ...debts.creditsTaken, ...debts.reparationsOwed];
  const receivable = [...debts.creditsGiven, ...debts.reparationsReceived];
  const { owedSummary, receivableSummary } = debts;

  const repay = async (row) => {
    const approved = await confirm({
      title: 'Prijevremena otplata', message: `Otplatiti odmah ostatak ${formatEur(row.remainingAmount)} iz spoljne kase?`, confirmLabel: 'Otplati'
    });
    if (!approved) return;
    setBusyKey(`${row.kind}-${row.id}`);
    try {
      await repayStateDebt(simulationId, stateId, { kind: row.kind, id: row.id });
      notify({ tone: 'green', title: 'Dug otplaćen', message: formatEur(row.remainingAmount) });
      await onChanged?.();
    } catch (error) {
      notify({ tone: 'red', title: 'Otplata nije uspjela', message: error.message });
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="se-debts">
      <div className="se-kpis">
        <StatTile label={`Naš dug (${owedSummary.activeCount} aktivnih)`} value={formatEur(owedSummary.remainingAmount)} tone={owedSummary.remainingAmount > 0 ? 'red' : 'neutral'} hint="preostala glavnica i kamata" />
        <StatTile label="Mi plaćamo po potezu" value={formatEur(owedSummary.installmentPerTurn)} tone={owedSummary.installmentPerTurn > 0 ? 'red' : 'neutral'} hint="1 rata = 1 potez" />
        <StatTile label={`Drugi nam duguju (${receivableSummary.activeCount} aktivnih)`} value={formatEur(receivableSummary.remainingAmount)} tone={receivableSummary.remainingAmount > 0 ? 'green' : 'neutral'} />
        <StatTile label="Nama stiže po potezu" value={formatEur(receivableSummary.installmentPerTurn)} tone={receivableSummary.installmentPerTurn > 0 ? 'green' : 'neutral'} hint="ulazi u budžet pri obračunu" />
      </div>
      <GamePanel className="se-debt-panel" eyebrow="Naš dug" title="Šta država otplaćuje" accent={owed.length ? 'red' : 'none'} chamfered={false}>
        {owed.length > 0
          ? <StateDebtTable rows={owed} counterpartLabel="Povjerilac" onRepay={simulationId && ownsState(stateId) ? repay : null} busyKey={busyKey} />
          : <EmptyState title="Bez dugova" message="Država nema kredita ni obaveza na rate." />}
      </GamePanel>
      <GamePanel className="se-debt-panel" eyebrow="Potraživanja" title="Šta drugi otplaćuju nama" accent={receivable.length ? 'green' : 'none'} chamfered={false}>
        {receivable.length > 0
          ? <StateDebtTable rows={receivable} counterpartLabel="Dužnik" />
          : <EmptyState title="Nema potraživanja" message="Niko ne duguje ovoj državi." />}
      </GamePanel>
    </div>
  );
}

export default StateLoansCard;
