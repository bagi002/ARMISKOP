import { categoryLabel, formatInteger } from '../../utils/procurementUi';
import TenderBidTable from './TenderBidTable';

// Jedan tender: uslovi, status i ponude kompanija (REQ-SW-287..290, REQ-SW-292).
const TENDER_STATUS_LABELS = {
  open: 'Otvoren - izaberi ponudu',
  development: 'Kompanija razvija model',
  awarded: 'Ugovor potpisan',
  expired: 'Istekao bez ponude',
  cancelled: 'Otkazan'
};

function describeCriteria(tender) {
  return [
    tender.deadlineTurn ? `isporuka za najvise ${tender.deadlineTurn - tender.createdTurn} poteza` : null,
    tender.minAttack !== null ? `napad >= ${tender.minAttack}` : null,
    tender.minDefense !== null ? `odbrana >= ${tender.minDefense}` : null,
    tender.minHealth !== null ? `zdravlje >= ${tender.minHealth}` : null,
    tender.minPoints !== null && tender.minPoints !== undefined ? `poena po jedinici >= ${tender.minPoints}` : null
  ].filter(Boolean).join(' · ') || 'bez dodatnih kriterijuma';
}

function TenderCard({ tender, busyKey, onAward, onCancel }) {
  return (
    <article className="panel-card tender-card">
      <header className="tender-card-head">
        <div>
          <h3>Tender #{tender.id}: {formatInteger(tender.quantity)} kom · {categoryLabel(tender.category)}</h3>
          <p className="muted-text">
            {tender.stateName} · {tender.armyName} · raspisan u potezu {tender.createdTurn} · {describeCriteria(tender)}
          </p>
        </div>
        <div className="tender-card-actions">
          <span className={`procurement-status status-${tender.status}`}>{TENDER_STATUS_LABELS[tender.status] ?? tender.status}</span>
          {tender.status === 'open' ? (
            <button type="button" className="button ghost" disabled={Boolean(busyKey)} onClick={() => onCancel(tender.id)}>Otkazi</button>
          ) : null}
        </div>
      </header>
      {tender.autoAwarded ? <p className="muted-text">Ponuda je izabrana automatski jer drzava nije izabrala do kraja poteza.</p> : null}
      {tender.contractId ? <p className="muted-text">Ugovor #{tender.contractId} je na stranici vojske; tamo rasporedjujes isporuke u jedinice.</p> : null}
      <TenderBidTable tender={tender} busyKey={busyKey} onAward={onAward} />
    </article>
  );
}

export default TenderCard;
