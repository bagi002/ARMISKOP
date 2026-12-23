import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import useStateContracts from '../../../hooks/useStateContracts';
import { buildDutyFilters, buildStateDuties, filterDuties, groupDuties } from '../../../utils/stateDutiesUi';
import { formatTurn } from '../../../utils/procurementUi';
import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { Registry } from '../../komanda';
import { ErrorState, GameButton } from '../../ui';
import StateDutyDossier from './StateDutyDossier';

const EMPTY_TITLES = { debts: 'Bez dugova i potraživanja', contracts: 'Nema rata ugovora', upkeep: 'Nema održavanja ni plata', un: 'Nema dospjelih plaćanja UN' };

function DebtSummary({ debts }) {
  const { owedSummary: owed, receivableSummary: receivable } = debts ?? {};
  if (!owed || !receivable) return null;
  const facts = [
    { label: `Naš dug (${owed.activeCount} aktivnih)`, value: owed.remainingAmount, tone: 'bad' },
    { label: 'Mi plaćamo po potezu', value: owed.installmentPerTurn, tone: 'bad' },
    { label: `Drugi nam duguju (${receivable.activeCount} aktivnih)`, value: receivable.remainingAmount, tone: 'good' },
    { label: 'Nama stiže po potezu', value: receivable.installmentPerTurn, tone: 'good' }
  ];
  return (
    <dl className="ks-duty-summary">
      {facts.map(({ label, value, tone }) => (
        <div key={label}><dt>{label}</dt><dd className={value > 0 ? `ks-tone-${tone}` : undefined}>{formatSettlementAmount(value)}</dd></div>
      ))}
    </dl>
  );
}

// Rata koja kasni zadržava svoj rok, a ostala plaćanja prvog dijela dospijevaju u istom obračunu.
const isNextSettlement = (row, turn) => row.source !== 'contract' || (row.group === 'now' && row.dueTurn > turn);

function buildColumns(timeline) {
  return [
    { key: 'due', label: 'Rok', render: (row) => row.dueText ?? (isNextSettlement(row, timeline.turn) ? 'sljedeći obračun' : formatTurn(row.dueTurn, timeline)) },
    { key: 'label', label: 'Obaveza', longText: true, rowHeader: true, render: (row) => <strong>{row.label}</strong> },
    { key: 'kind', label: 'Vrsta', render: (row) => `${row.kindLabel}${row.incoming ? ' · nama' : ''}` },
    { key: 'amount', label: 'Iznos', numeric: true, render: (row) => (
      <span className={row.isClosed ? undefined : row.incoming ? 'ks-tone-good' : undefined}>
        {row.isEstimate ? '≈ ' : ''}{formatSettlementAmount(row.incoming ? row.amount : -row.amount, true)}
      </span>
    ) },
    { key: 'rest', label: 'Preostaje', numeric: true, render: ({ debt }) => debt
      ? `${formatSettlementAmount(debt.remainingAmount)}${debt.remainingInstallments > 0 ? ` · ${debt.remainingInstallments} rata` : ''}` : '—' }
  ];
}

// Naslov dijela spiska: šta se plaća i koliko ukupno (REQ-SW-1427).
function describeGroup({ key, title, total, fullTotal, isEstimate }) {
  const signed = total === null ? null : `${isEstimate ? '≈ ' : ''}${formatSettlementAmount(key === 'incoming' ? total : -total, true)}`;
  return { key, title, note: signed, extra: fullTotal === null ? null : `od ukupno ${formatSettlementAmount(fullTotal)}` };
}

// Kartica „Obaveze“ (REQ-SW-1387, REQ-SW-1427): plaćanja sljedećeg obračuna, kasnije rate i potraživanja, desno dosije stavke.
function StateDutiesDesk({ record, simulationId, stateId, filter, selectedId, onFilter, onSelect, onChanged, onOpenLedger, onReturnToLedger, refreshError, isLoading }) {
  const { pathname, search } = useLocation();
  const { contracts, error: contractsError, reload } = useStateContracts(simulationId, stateId, record.simulation?.turnNumber);
  const timeline = useMemo(() => ({
    turn: record.simulation?.turnNumber, year: record.simulation?.currentYear, month: record.simulation?.currentMonth
  }), [record.simulation]);
  const duties = useMemo(() => buildStateDuties(record, contracts), [record, contracts]);
  const rows = filterDuties(duties, filter);
  const duty = rows.find(({ id }) => id === selectedId) ?? rows[0];
  return (
    <div className="ks-duties">
      {onReturnToLedger || refreshError || contractsError ? (
        <div className="ks-duty-notices">
          {onReturnToLedger ? <GameButton size="small" onClick={onReturnToLedger}>Nazad na stavku u Knjizi</GameButton> : null}
          {refreshError ? <ErrorState compact title="Prikazani su posljednji dostupni podaci" message={refreshError} onRetry={onChanged} isRetrying={isLoading} /> : null}
          {contractsError ? <ErrorState compact title="Rate ugovora poslije sljedećeg obračuna nisu učitane" message={contractsError} onRetry={reload} /> : null}
        </div>
      ) : null}
      <DebtSummary debts={record.debts} />
      <Registry groups={groupDuties(duties, rows).map(describeGroup)} title="Obaveze" columns={buildColumns(timeline)} rows={rows} selectedKey={duty?.id} onSelect={(row) => onSelect(row.id)}
        filters={{ label: 'Vrsta obaveze', options: buildDutyFilters(duties), activeKey: filter, onChange: onFilter }}
        noMatch={{ title: EMPTY_TITLES[filter] ?? 'Država nema obaveza', message: 'U ovoj vrsti nema stavki.' }}
        onReset={filter === 'all' ? undefined : () => onFilter('all')} />
      <StateDutyDossier duty={duty} filter={filter} record={record} simulationId={simulationId} stateId={stateId} timeline={timeline}
        returnTo={`${pathname}${search}`} onChanged={onChanged} onOpenLedger={onOpenLedger} />
    </div>
  );
}

export default StateDutiesDesk;
