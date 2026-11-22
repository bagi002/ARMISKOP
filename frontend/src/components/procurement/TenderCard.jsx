import { categoryLabel, formatInteger } from '../../utils/procurementUi';
import { statusAccent } from '../../utils/procurementTone';
import { GameButton, GamePanel } from '../ui';
import StatusChip from './StatusChip';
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
    <GamePanel as="article" accent={statusAccent(tender.status)} className="tender-card">
      <header className="tender-card-head">
        <div>
          <h3 className="ui-title">Tender #{tender.id}: {formatInteger(tender.quantity)} kom · {categoryLabel(tender.category)}</h3>
          <p className="ui-muted">
            {tender.stateName} · {tender.armyName} · raspisan u potezu {tender.createdTurn} · {describeCriteria(tender)}
          </p>
        </div>
        <div className="tender-card-actions">
          <StatusChip status={tender.status} label={TENDER_STATUS_LABELS[tender.status]} />
          {tender.status === 'open' ? (
            <GameButton variant="ghost" size="small" disabled={Boolean(busyKey)} onClick={() => onCancel(tender.id)}>Otkazi</GameButton>
          ) : null}
        </div>
      </header>
      {tender.autoAwarded ? <p className="ui-muted">Ponuda je izabrana automatski jer drzava nije izabrala do kraja poteza.</p> : null}
      {tender.contractId ? <p className="ui-muted">Ugovor #{tender.contractId} je na stranici vojske; tamo rasporedjujes isporuke u jedinice.</p> : null}
      <TenderBidTable tender={tender} busyKey={busyKey} onAward={onAward} />
    </GamePanel>
  );
}

export default TenderCard;
