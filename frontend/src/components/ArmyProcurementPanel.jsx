import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
// REQ-SW-957: glavni panel kartice, filter Aktivne/Završene kao GameTabs, ucitavanje i greska ugovora kroz ViewState.
function ArmyProcurementPanel({ simulationId, simulation, army, armyContracts, groupNameById, groups = [], desk = false }) {
  const timeline = timelineFromSimulation(simulation);
  const currentTurn = Number(timeline?.turn ?? 0);
  const { contracts, isLoading, error, reload } = armyContracts;
  const actions = useContractActions(simulationId, reload);
  useActionToasts({ notice: actions.message, error: actions.error });
  const [params, setParams] = useSearchParams();
  const [localFilter, setLocalFilter] = useState('open');
  const [localExpanded, setLocalExpanded] = useState(null);
  const expandedId = desk ? Number(params.get('contract')) || null : localExpanded;
  const requestedContract = contracts.find(({ id }) => id === expandedId);
  const scope = params.get('contractScope');
  const initialScope = requestedContract && !isOpenContract(requestedContract) ? 'closed' : 'open';
  const filter = desk ? (scope === 'open' || scope === 'closed' ? scope : initialScope) : localFilter;
  const select = (nextFilter, id) => {
    if (!desk) {
      setLocalFilter(nextFilter);
      setLocalExpanded(id);
      return;
    }
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('contractScope', nextFilter);
      if (id) next.set('contract', id);
      else next.delete('contract');
      return next;
    }, { replace: true });
  };
  const summary = summarizeArmyContracts(contracts, currentTurn);
  const visible = contracts.filter((contract) => (filter === 'open') === isOpenContract(contract));
  const toggle = (contractId) => select(filter, expandedId === contractId ? null : contractId);
  const expanded = visible.find((contract) => contract.id === expandedId) ?? null;
  const columns = buildArmyProcurementColumns({ timeline, expandedId, onToggle: toggle });

  const schedule = (
    <>
      <ArmyPendingTenders simulationId={simulationId} army={army} groups={groups} currentTurn={currentTurn} reloadKey={contracts} />
      {summary.openCount > 0 ? <ObligationsCalendar title="Rate po potezima" obligations={buildArmyObligations(contracts, currentTurn)} timeline={timeline} /> : null}
    </>
  );

  return (
    <GamePanel main className={desk ? 'army-procurement-panel ks-army-contracts' : 'army-procurement-panel'}>
      <header className="army-procurement-head">
        <div>
          <h2 className="ui-title">Nabavke vojske</h2>
          {desk ? null : <p className="ui-muted">Ugovori sa kompanijama za ovu vojsku. Otvori ugovor da uplatiš rate, pomjeriš isporuke aneksom ili otkažeš ostatak.</p>}
        </div>
        <dl className="procurement-buyer-facts">
          <div><dt>Aktivni ugovori</dt><dd>{summary.openCount}</dd></div>
          <div><dt>U isporuči</dt><dd>{formatInteger(summary.remainingUnits)} kom</dd></div>
          <div><dt>Preostale rate</dt><dd>{formatMoney(summary.remainingPayments)}</dd></div>
          <div><dt>Dospjelo neplaćeno</dt><dd className={summary.overdue > 0 ? 'procurement-negative' : ''}>{formatMoney(summary.overdue)}</dd></div>
        </dl>
      </header>

      {summary.overdue > 0 ? <p className="so-note is-error">Ima dospjelih neplaćenih rata; ugovor se pauzira, a poslije jednog poteza tolerancije neisporučeni ostatak se otkazuje.</p> : null}

      {desk ? <details className="ks-army-contract-schedule"><summary>Tenderi i kalendar rata</summary>{schedule}</details> : schedule}

      <div className="market-toolbar">
        <GameTabs asFilter label="Prikaz ugovora" activeKey={filter} onChange={(value) => select(value, null)} tabs={[
          { key: 'open', label: 'Aktivne', badge: String(summary.openCount) },
          { key: 'closed', label: 'Završene i otkazane', badge: String(summary.closedCount) }
        ]} />
      </div>

      {desk && expandedId && !expanded && !isLoading ? <p role="status">Traženi ugovor nije u ovom prikazu.</p> : null}
      <div className={desk ? 'ks-army-contract-work' : undefined}>
        <ViewState isLoading={isLoading} error={error} hasData={contracts.length > 0 || (!isLoading && !error)} onRetry={reload}
          loadingMessage="Učitavanje nabavki…" errorTitle="Nabavke nisu učitane">
          <DataTable
            label="Ugovori vojske"
            columns={columns}
            rows={visible}
            wrapClassName="market-table-wrap"
            className="army-procurement-table"
            selectedKey={expandedId ?? undefined} stickyHeader={desk}
            onSelect={(contract) => toggle(contract.id)}
            rowClassName={(contract) => (summarizeContract(contract, currentTurn).overdue > 0 ? 'army-procurement-row has-overdue' : 'army-procurement-row')}
            emptyTitle={filter === 'open' ? 'Nema aktivnih nabavki' : 'Nema završenih ugovora'}
            emptyMessage={filter === 'open' ? 'Novu nabavku pokreni dugmetom „Naruči naoružanje“ u zaglavlju vojske.' : 'Nema završenih ni otkazanih ugovora.'}
          />
        </ViewState>
        {expanded ? (
          <ArmyProcurementDetail desk={desk} contract={expanded} timeline={timeline} groupName={groupNameById?.get(expanded.groupId)}
            actions={actions} allocation={{ simulationId, groups, onDone: reload }} />
        ) : null}
      </div>
    </GamePanel>
  );
}

export default ArmyProcurementPanel;
