import { useEffect, useState } from 'react';
import { fetchTenders } from '../api/simulationProcurementApi';
import { categoryLabel, formatInteger, formatMoney } from '../utils/procurementUi';
import ArmyTenderAllocation from './ArmyTenderAllocation';

// Nabavke vojske preko tendera (REQ-SW-294, REQ-SW-295): otvoren tender ili ugovor sa tendera dok pobednik razvija model;
// raspored u jedinice bira se odmah. Zakljucen tender je obican ugovor u tabeli ugovora (REQ-SW-298).
const PENDING_STATUSES = new Set(['open', 'development']);

function turnsFrom(turn, currentTurn) {
  const diff = Math.max(0, Number(turn) - currentTurn);
  return diff === 0 ? 'u ovom potezu' : `za ${diff} poteza`;
}

function describeTender(tender, currentTurn) {
  if (tender.status === 'open') {
    const offered = tender.bids.filter((bid) => bid.status === 'offered').length;
    return `Ceka izbor ponude (${offered} ponuda): Naruci naoruzanje -> Raspisi tender. Bez izbora, posle poteza se bira najbolja.`;
  }
  const bid = tender.bids.find((entry) => entry.id === tender.awardedBidId);
  if (!bid) return 'Kompanija razvija model.';
  const ready = bid.projectReadyTurn ?? bid.firstDeliveryTurn;
  return `${bid.companyName} razvija model; razvoj gotov ${turnsFrom(ready, currentTurn)}, isporuke ${turnsFrom(bid.firstDeliveryTurn, currentTurn)}`
    + `-${Math.max(0, bid.lastDeliveryTurn - currentTurn)} poteza. Placen avans ${formatMoney(bid.advanceAmount)} od ${formatMoney(bid.totalValue)}`
    + ` (${formatMoney(bid.unitPrice)}/kom).`;
}

function ArmyPendingTenders({ simulationId, army, groups = [], currentTurn, reloadKey }) {
  const [tenders, setTenders] = useState([]);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!army?.stateId) return undefined;
    let isActive = true;
    fetchTenders(simulationId, { stateId: army.stateId })
      .then((response) => { if (isActive) setTenders(response ?? []); })
      .catch(() => { if (isActive) setTenders([]); });
    return () => { isActive = false; };
  }, [simulationId, army?.stateId, reloadKey, refresh]);

  const pending = tenders.filter((tender) => tender.armyId === Number(army?.id) && PENDING_STATUSES.has(tender.status) && !tender.contractId);
  if (pending.length === 0) return null;

  return (
    <div className="army-pending-tenders">
      <h3>Tenderi u toku ({pending.length})</h3>
      <ul>
        {pending.map((tender) => (
          <li key={tender.id}>
            <strong>Tender #{tender.id}: {formatInteger(tender.quantity)} kom · {categoryLabel(tender.category)}</strong>
            <span className={`procurement-status status-${tender.status}`}>{tender.status === 'open' ? 'Otvoren tender' : 'Ugovor - model u razvoju'}</span>
            <p className="muted-text">{describeTender(tender, currentTurn)}</p>
            {tender.status === 'development' && !tender.contractId && !tender.allocationPending ? <p className="muted-text">Raspored: <strong>{tender.groupName ?? 'izabran'}</strong></p> : null}
            {tender.status === 'development' && !tender.contractId && tender.allocationPending ? (
              <ArmyTenderAllocation simulationId={simulationId} tender={tender} groups={groups} onDone={() => setRefresh((value) => value + 1)} />
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default ArmyPendingTenders;
