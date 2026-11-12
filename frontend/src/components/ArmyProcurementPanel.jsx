import { useState } from 'react';
import useContractActions from '../hooks/useContractActions';
import { buildArmyObligations, isOpenContract, summarizeArmyContracts } from '../utils/armyProcurementUi';
import { formatInteger, formatMoney, timelineFromSimulation } from '../utils/procurementUi';
import ArmyPendingTenders from './ArmyPendingTenders';
import ArmyProcurementRow from './ArmyProcurementRow';
import ObligationsCalendar from './procurement/ObligationsCalendar';

// "Nabavke vojske": pregled i korekcija ugovora ove vojske (REQ-SW-180) i raspored ugovora koji ga cekaju (REQ-SW-205).
function ArmyProcurementPanel({ simulationId, simulation, army, armyContracts, groupNameById, groups = [] }) {
  const timeline = timelineFromSimulation(simulation);
  const currentTurn = Number(timeline?.turn ?? 0);
  const { contracts, isLoading, error, reload } = armyContracts;
  const actions = useContractActions(simulationId, reload);
  const [filter, setFilter] = useState('open');
  const [expandedId, setExpandedId] = useState(null);
  const summary = summarizeArmyContracts(contracts, currentTurn);
  const visible = contracts.filter((contract) => (filter === 'open') === isOpenContract(contract));
  const toggle = (contractId) => setExpandedId((current) => (current === contractId ? null : contractId));

  return (
    <section className="panel-card army-procurement-panel">
      <header className="army-procurement-head">
        <div>
          <h2>Nabavke vojske</h2>
          <p className="muted-text">Ugovori sa kompanijama za ovu vojsku. Otvori ugovor da uplatis rate, pomeris isporuke aneksom ili otkazes ostatak.</p>
        </div>
        <dl className="procurement-buyer-facts">
          <div><dt>Aktivni ugovori</dt><dd>{summary.openCount}</dd></div>
          <div><dt>U isporuci</dt><dd>{formatInteger(summary.remainingUnits)} kom</dd></div>
          <div><dt>Preostale rate</dt><dd>{formatMoney(summary.remainingPayments)}</dd></div>
          <div><dt>Dospelo neplaceno</dt><dd className={summary.overdue > 0 ? 'procurement-negative' : ''}>{formatMoney(summary.overdue)}</dd></div>
        </dl>
      </header>

      {summary.overdue > 0 ? <p className="form-message error">Ima dospelih neplacenih rata; ugovor se pauzira, a posle jednog poteza tolerancije neisporuceni ostatak se otkazuje.</p> : null}
      {error ? <p className="form-message error">{error}</p> : null}
      {actions.error ? <p className="form-message error">{actions.error}</p> : null}
      {actions.message ? <p className="form-message success">{actions.message}</p> : null}

      <ArmyPendingTenders simulationId={simulationId} army={army} groups={groups} currentTurn={currentTurn} reloadKey={contracts} />
      {summary.openCount > 0 ? <ObligationsCalendar title="Rate po potezima" obligations={buildArmyObligations(contracts, currentTurn)} timeline={timeline} /> : null}

      <div className="market-toolbar">
        <div className="procurement-segmented">
          <button type="button" className={`button ${filter === 'open' ? 'secondary' : 'ghost'}`} onClick={() => setFilter('open')}>Aktivne ({summary.openCount})</button>
          <button type="button" className={`button ${filter === 'closed' ? 'secondary' : 'ghost'}`} onClick={() => setFilter('closed')}>Zavrsene i otkazane ({summary.closedCount})</button>
        </div>
      </div>

      {isLoading ? <p className="muted-text">Ucitavanje nabavki...</p> : null}
      {!isLoading && visible.length === 0 ? (
        <p className="muted-text">{filter === 'open' ? 'Vojska nema aktivnih nabavki. Novu nabavku pokreni dugmetom za kupovinu naoruzanja.' : 'Nema zavrsenih ni otkazanih ugovora.'}</p>
      ) : null}
      {visible.length > 0 ? (
        <div className="market-table-wrap">
          <table className="procurement-mini-table army-procurement-table">
            <thead>
              <tr><th>Ugovor</th><th>Proizvod</th><th>Tip</th><th>Kompanija</th><th>Preostalo</th><th>Sledeca isporuka</th><th>Sledeca rata</th><th>Status</th><th /></tr>
            </thead>
            <tbody>
              {visible.map((contract) => (
                <ArmyProcurementRow key={contract.id} contract={contract} timeline={timeline}
                  groupName={groupNameById?.get(contract.groupId)}
                  isExpanded={expandedId === contract.id} onToggle={() => toggle(contract.id)} actions={actions}
                  allocation={{ simulationId, groups, onDone: reload }} />
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

export default ArmyProcurementPanel;
