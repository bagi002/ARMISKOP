import ArmyPendingTenders from '../../ArmyPendingTenders';
import ArmyProcurementDetail from '../../ArmyProcurementDetail';
import useActionToasts from '../../../hooks/useActionToasts';
import useArmyContractSelection from '../../../hooks/useArmyContractSelection';
import useContractActions from '../../../hooks/useContractActions';
import { buildArmyCalendar, summarizeArmyContracts, summarizeContract } from '../../../utils/armyProcurementUi';
import { formatInteger, formatMoney, timelineFromSimulation } from '../../../utils/procurementUi';
import { DataTable, GameTabs, ViewState } from '../../ui';
import ContractCalendar from './ContractCalendar';
import { buildContractColumns } from './contractColumns';

const EMPTY = Object.freeze({
  open: { title: 'Nema aktivnih nabavki', message: 'Novu nabavku pokreni dugmetom „Naruči naoružanje“ u zaglavlju vojske.' },
  closed: { title: 'Nema završenih ugovora', message: 'Nema završenih ni otkazanih ugovora.' }
});

// Kartica Nabavke u dosijeu (REQ-SW-180, REQ-SW-205, REQ-SW-1372): lijevo ugovori, desno naredni potezi i tenderi
// ili izabrani ugovor sa svim radnjama.
function ArmyContractsDesk({ simulationId, simulation, army, armyContracts, groupNameById }) {
  const timeline = timelineFromSimulation(simulation);
  const currentTurn = Number(timeline?.turn ?? 0);
  const { contracts, isLoading, error, reload } = armyContracts;
  const actions = useContractActions(simulationId, reload);
  useActionToasts({ notice: actions.message, error: actions.error });
  const { contractId, scope, visible, selected, select } = useArmyContractSelection(contracts);
  const summary = summarizeArmyContracts(contracts, currentTurn);
  const facts = [
    ['Aktivni ugovori', summary.openCount],
    ['Na putu', `${formatInteger(summary.remainingUnits)} kom`],
    ['Preostale rate', formatMoney(summary.remainingPayments)],
    ['Dospjelo neplaćeno', formatMoney(summary.overdue), summary.overdue > 0]
  ];

  return (
    <div className="ks-contracts">
      <div className="ks-contracts-work">
        <section className="ks-panel ks-contract-register" aria-labelledby="nabavke-ugovori">
          <header>
            <h2 id="nabavke-ugovori">Ugovori</h2>
            <GameTabs asFilter label="Prikaz ugovora" activeKey={scope} onChange={(value) => select(value)} tabs={[
              { key: 'open', label: 'Aktivni', badge: String(summary.openCount) },
              { key: 'closed', label: 'Završeni i otkazani', badge: String(summary.closedCount) }
            ]} />
          </header>
          <dl className="ks-contract-facts">
            {facts.map(([label, value, isBad]) => <div key={label}><dt>{label}</dt><dd className={isBad ? 'ks-tone-bad' : undefined}>{value}</dd></div>)}
          </dl>
          {summary.overdue > 0 ? <p className="ks-tone-bad">Ima dospjelih neplaćenih rata. Ugovor se pauzira, a poslije jednog poteza tolerancije neisporučeni ostatak se otkazuje.</p> : null}
          {contractId && !selected && !isLoading ? <p role="status">Traženi ugovor nije u ovom prikazu.</p> : null}
          <ViewState isLoading={isLoading} error={error} hasData={contracts.length > 0 || (!isLoading && !error)} onRetry={reload}
            loadingMessage="Učitavanje nabavki…" errorTitle="Nabavke nisu učitane">
            <DataTable label="Ugovori vojske" columns={buildContractColumns(timeline)} rows={visible} stickyHeader selectedKey={contractId ?? undefined}
              onSelect={({ id }) => select(scope, id === contractId ? null : id)}
              rowClassName={(contract) => (summarizeContract(contract, currentTurn).overdue > 0 ? 'has-overdue' : undefined)}
              emptyTitle={EMPTY[scope].title} emptyMessage={EMPTY[scope].message} />
          </ViewState>
        </section>
        <div className="ks-contracts-side">
          {selected ? (
            <ArmyProcurementDetail desk contract={selected} timeline={timeline} groupName={groupNameById?.get(selected.groupId)} onClose={() => select(scope)}
              actions={actions} allocation={{ simulationId, groups: army.groups, onDone: reload }} />
          ) : (
            <>
              <ContractCalendar calendar={buildArmyCalendar(contracts, currentTurn)} timeline={timeline} onOpen={(id) => select('open', id)} />
              <ArmyPendingTenders simulationId={simulationId} army={army} groups={army.groups} currentTurn={currentTurn} reloadKey={contracts} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default ArmyContractsDesk;
