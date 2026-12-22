import { useState } from 'react';
import useContractActions from '../hooks/useContractActions';
import { buildArmyObligations, isOpenContract, summarizeArmyContracts, summarizeContract } from '../utils/armyProcurementUi';
import { formatInteger, formatMoney, timelineFromSimulation } from '../utils/procurementUi';
import ArmyPendingTenders from './ArmyPendingTenders';
import ArmyProcurementDetail from './ArmyProcurementDetail';
import { buildArmyProcurementColumns } from './ArmyProcurementColumns';
import ObligationsCalendar from './procurement/ObligationsCalendar';
import useActionToasts from '../hooks/useActionToasts';
import { DataTable, GamePanel, GameTabs, ViewState } from './ui';


// "Nabavke vojske": pregled i korekcija ugovora ove vojske (REQ-SW-180) i raspored ugovora koji ga cekaju (REQ-SW-205).
// Dosije vojske na Komandnom stolu koristi army/contracts/ArmyContractsDesk (REQ-SW-1372).
// REQ-SW-957: glavni panel kartice, filter Aktivne/Završene kao GameTabs, ucitavanje i greska ugovora kroz ViewState.
function ArmyProcurementPanel({ simulationId, simulation, army, armyContracts, groupNameById, groups = [] }) {
  const timeline = timelineFromSimulation(simulation);
  const currentTurn = Number(timeline?.turn ?? 0);
  const { contracts, isLoading, error, reload } = armyContracts;
  const actions = useContractActions(simulationId, reload);
  useActionToasts({ notice: actions.message, error: actions.error });
  const [filter, setFilter] = useState('open');
  const [expandedId, setExpandedId] = useState(null);
  const select = (nextFilter, id) => {
    setFilter(nextFilter);
    setExpandedId(id);
  };
  const summary = summarizeArmyContracts(contracts, currentTurn);
  const visible = contracts.filter((contract) => (filter === 'open') === isOpenContract(contract));
  const toggle = (contractId) => select(filter, expandedId === contractId ? null : contractId);
  const expanded = visible.find((contract) => contract.id === expandedId) ?? null;
  const columns = buildArmyProcurementColumns({ timeline, expandedId, onToggle: toggle });

  return (
    <GamePanel main className="army-procurement-panel">
      <header className="army-procurement-head">
        <div>
          <h2 className="ui-title">Nabavke vojske</h2>
          <p className="ui-muted">Ugovori sa kompanijama za ovu vojsku. Otvori ugovor da uplatiš rate, pomjeriš isporuke aneksom ili otkažeš ostatak.</p>
        </div>
        <dl className="procurement-buyer-facts">
          <div><dt>Aktivni ugovori</dt><dd>{summary.openCount}</dd></div>
          <div><dt>U isporuči</dt><dd>{formatInteger(summary.remainingUnits)} kom</dd></div>
          <div><dt>Preostale rate</dt><dd>{formatMoney(summary.remainingPayments)}</dd></div>
          <div><dt>Dospjelo neplaćeno</dt><dd className={summary.overdue > 0 ? 'procurement-negative' : ''}>{formatMoney(summary.overdue)}</dd></div>
        </dl>
      </header>

      {summary.overdue > 0 ? <p className="so-note is-error">Ima dospjelih neplaćenih rata; ugovor se pauzira, a poslije jednog poteza tolerancije neisporučeni ostatak se otkazuje.</p> : null}

      <ArmyPendingTenders simulationId={simulationId} army={army} groups={groups} currentTurn={currentTurn} reloadKey={contracts} />
      {summary.openCount > 0 ? <ObligationsCalendar title="Rate po potezima" obligations={buildArmyObligations(contracts, currentTurn)} timeline={timeline} /> : null}

      <div className="market-toolbar">
        <GameTabs asFilter label="Prikaz ugovora" activeKey={filter} onChange={(value) => select(value, null)} tabs={[
          { key: 'open', label: 'Aktivne', badge: String(summary.openCount) },
          { key: 'closed', label: 'Završene i otkazane', badge: String(summary.closedCount) }
        ]} />
      </div>

      <div>
        <ViewState isLoading={isLoading} error={error} hasData={contracts.length > 0 || (!isLoading && !error)} onRetry={reload}
          loadingMessage="Učitavanje nabavki…" errorTitle="Nabavke nisu učitane">
          <DataTable
            label="Ugovori vojske"
            columns={columns}
            rows={visible}
            wrapClassName="market-table-wrap"
            className="army-procurement-table"
            selectedKey={expandedId ?? undefined}
            onSelect={(contract) => toggle(contract.id)}
            rowClassName={(contract) => (summarizeContract(contract, currentTurn).overdue > 0 ? 'army-procurement-row has-overdue' : 'army-procurement-row')}
            emptyTitle={filter === 'open' ? 'Nema aktivnih nabavki' : 'Nema završenih ugovora'}
            emptyMessage={filter === 'open' ? 'Novu nabavku pokreni dugmetom „Naruči naoružanje“ u zaglavlju vojske.' : 'Nema završenih ni otkazanih ugovora.'}
          />
        </ViewState>
        {expanded ? (
          <ArmyProcurementDetail contract={expanded} timeline={timeline} groupName={groupNameById?.get(expanded.groupId)}
            actions={actions} allocation={{ simulationId, groups, onDone: reload }} />
        ) : null}
      </div>
    </GamePanel>
  );
}

export default ArmyProcurementPanel;
