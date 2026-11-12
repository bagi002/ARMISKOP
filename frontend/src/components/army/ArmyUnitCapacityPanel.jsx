import { formatRoundedNumber } from '../../utils/displayNumber';
import { formatPersonnel } from '../../utils/armyUnitStaffingUi';
import ArmyHoldingShortage from './ArmyHoldingShortage';
import ArmyUnitPersonnelEditor from './ArmyUnitPersonnelEditor';

function resolveBarTone(row) {
  if (row.excess > 0) return 'is-over';
  if (row.missing > 0) return 'is-missing';
  return 'is-full';
}

// Ljudstvo i formacijska tablica izabranog cvora sa popunom iz Rezerve (REQ-SW-318, REQ-SW-323, REQ-SW-325, REQ-SW-345),
// manjkom ispod holdinga (REQ-SW-477) i modernizacijom iz Rezerve (REQ-SW-478).
function ArmyUnitCapacityPanel({ node, index, onRefillGroup, onUpgradeGroup, onSetPersonnel }) {
  if (!node || node.isArmyRoot || node.isReserve) return null;

  const rows = (node.capacity ?? []).filter((row) => row.maximum > 0 || row.current > 0);
  const canRefill = node.type === 'holding' ? Number(node.totalPersonnel ?? 0) > 0 : rows.some((row) => row.missing > 0);

  return (
    <section className="army-capacity-panel" aria-label="Formacijska tablica">
      <header className="army-capacity-head">
        <div>
          <strong>{node.effectiveUnitTypeLabel ?? 'Bez tipa'}</strong>
          <span className="muted-text"> · {formatPersonnel(node.totalPersonnel ?? node.personnel)}</span>
          <span className="muted-text" title="Vojnik je covjek sa puskom; samo oni otvaraju mjesto za ostalo naoruzanje">
            {' '}· {formatRoundedNumber(node.totalSoldiers ?? 0)} sa puskom
          </span>
          {node.type === 'unit' && node.autoRefill ? <span className="army-readiness-badge is-active">Auto-popuna</span> : null}
        </div>
        <div className="army-capacity-actions">
          {onRefillGroup ? (
            <button
              type="button"
              className="button secondary"
              disabled={!canRefill}
              title={canRefill ? 'Prebaci najbolje naoruzanje iz Rezerve do formacijske tablice' : 'Nema nedostajuceg naoruzanja'}
              onClick={() => onRefillGroup(node)}
            >
              Popuni iz Rezerve
            </button>
          ) : null}
          {onUpgradeGroup ? (
            <button
              type="button"
              className="button secondary"
              title="Zamijeni slabije naoruzanje u jedinici (ili jedinicama ispod holdinga) jacim iz Rezerve, po poenu po komadu"
              onClick={() => onUpgradeGroup(node)}
            >
              Modernizuj iz Rezerve
            </button>
          ) : null}
        </div>
      </header>
      {node.type === 'holding' && index ? <ArmyHoldingShortage index={index} holdingId={node.id} /> : null}
      {node.type === 'unit' && onSetPersonnel ? <ArmyUnitPersonnelEditor key={node.id} unit={node} onSave={onSetPersonnel} /> : null}

      {rows.length > 0 ? (
        <ul className="army-capacity-rows">
          {rows.map((row) => (
            <li key={row.category} className={`army-capacity-row ${resolveBarTone(row)}`}>
              <span className="army-capacity-label">{row.label}</span>
              <span className="army-capacity-bar" aria-hidden="true">
                <span style={{ width: `${row.maximum > 0 ? Math.min(100, (row.current / row.maximum) * 100) : 100}%` }} />
              </span>
              <span className="army-capacity-value">
                {formatRoundedNumber(row.current)} / {formatRoundedNumber(row.maximum)}
                {row.missing > 0 ? <em> (nedostaje {formatRoundedNumber(row.missing)})</em> : null}
                {row.excess > 0 ? <em> (visak {formatRoundedNumber(row.excess)})</em> : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {Number(node.totalSoldiers ?? 0) < Number(node.totalPersonnel ?? 0) ? (
        <p className="muted-text army-capacity-note">
          Mjesto za oklopna vozila, tenkove, artiljeriju, PVO, helikoptere i avione racuna se samo po vojnicima sa puskom;
          visak ide u Rezervu. Dopuni puske da bi jedinica mogla da primi ostalo naoruzanje.
        </p>
      ) : null}
    </section>
  );
}

export default ArmyUnitCapacityPanel;
