import { useState } from 'react';
import useContractActions from '../hooks/useContractActions';
import { buildArmyObligations, isOpenContract, summarizeArmyContracts, summarizeContract } from '../utils/armyProcurementUi';
import { formatInteger, formatMoney, timelineFromSimulation } from '../utils/procurementUi';
import ArmyPendingTenders from './ArmyPendingTenders';
import ArmyProcurementDetail from './ArmyProcurementDetail';
import { buildArmyProcurementColumns } from './ArmyProcurementColumns';
import ObligationsCalendar from './procurement/ObligationsCalendar';
import useActionToasts from '../hooks/useActionToasts';
import { DataTable, ErrorState, GameButton, GamePanel, LoadingState } from './ui';


// "Nabavke vojske": pregled i korekcija ugovora ove vojske (REQ-SW-180) i raspored ugovora koji ga cekaju (REQ-SW-205).
function ArmyProcurementPanel({ simulationId, simulation, army, armyContracts, groupNameById, groups = [] }) {
  const timeline = timelineFromSimulation(simulation);
  const currentTurn = Number(timeline?.turn ?? 0);
  const { contracts, isLoading, error, reload } = armyContracts;
  const actions = useContractActions(simulationId, reload);
  useActionToasts({ notice: actions.message, error: actions.error });
  const [filter, setFilter] = useState('open');
  const [expandedId, setExpandedId] = useState(null);
  const summary = summarizeArmyContracts(contracts, currentTurn);
  const visible = contracts.filter((contract) => (filter === 'open') === isOpenContract(contract));
  const toggle = (contractId) => setExpandedId((current) => (current === contractId ? null : contractId));
  const expanded = visible.find((contract) => contract.id === expandedId) ?? null;
  const columns = buildArmyProcurementColumns({ timeline, expandedId, onToggle: toggle });

  return (
    <GamePanel className="army-procurement-panel">
      <header className="army-procurement-head">
        <div>
          <h2>Nabavke vojske</h2>
          <p className="ui-muted">Ugovori sa kompanijama za ovu vojsku. Otvori ugovor da uplatis rate, pomeris isporuke aneksom ili otkazes ostatak.</p>
        </div>
        <dl className="procurement-buyer-facts">
          <div><dt>Aktivni ugovori</dt><dd>{summary.openCount}</dd></div>
          <div><dt>U isporuci</dt><dd>{formatInteger(summary.remainingUnits)} kom</dd></div>
          <div><dt>Preostale rate</dt><dd>{formatMoney(summary.remainingPayments)}</dd></div>
          <div><dt>Dospelo neplaceno</dt><dd className={summary.overdue > 0 ? 'procurement-negative' : ''}>{formatMoney(summary.overdue)}</dd></div>
        </dl>
      </header>

      {summary.overdue > 0 ? <p className="so-note is-error">Ima dospelih neplacenih rata; ugovor se pauzira, a posle jednog poteza tolerancije neisporuceni ostatak se otkazuje.</p> : null}
      {error ? <ErrorState title="Nabavke nisu ucitane" message={error} /> : null}

      <ArmyPendingTenders simulationId={simulationId} army={army} groups={groups} currentTurn={currentTurn} reloadKey={contracts} />
      {summary.openCount > 0 ? <ObligationsCalendar title="Rate po potezima" obligations={buildArmyObligations(contracts, currentTurn)} timeline={timeline} /> : null}

      <div className="market-toolbar">
        <div className="procurement-segmented">
          <GameButton onClick={() => setFilter('open')} variant={filter === 'open' ? 'secondary' : 'ghost'}>Aktivne ({summary.openCount})</GameButton>
          <GameButton onClick={() => setFilter('closed')} variant={filter === 'closed' ? 'secondary' : 'ghost'}>Zavrsene i otkazane ({summary.closedCount})</GameButton>
        </div>
      </div>

      {isLoading ? <LoadingState message="Ucitavanje nabavki..." /> : null}
      {!isLoading ? (
        <DataTable
          label="Ugovori vojske"
          columns={columns}
          rows={visible}
          wrapClassName="market-table-wrap"
          className="army-procurement-table"
          selectedKey={expandedId ?? undefined}
          onSelect={(contract) => toggle(contract.id)}
          rowClassName={(contract) => (summarizeContract(contract, currentTurn).overdue > 0 ? 'army-procurement-row has-overdue' : 'army-procurement-row')}
          emptyTitle={filter === 'open' ? 'Nema aktivnih nabavki' : 'Nema zavrsenih ugovora'}
          emptyMessage={filter === 'open' ? 'Novu nabavku pokreni dugmetom za kupovinu naoruzanja.' : 'Nema zavrsenih ni otkazanih ugovora.'}
        />
      ) : null}
      {expanded ? (
        <ArmyProcurementDetail contract={expanded} timeline={timeline} groupName={groupNameById?.get(expanded.groupId)}
          actions={actions} allocation={{ simulationId, groups, onDone: reload }} />
      ) : null}
    </GamePanel>
  );
}

export default ArmyProcurementPanel;
