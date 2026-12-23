import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';

// Lijeva i desna ivica srednje kolone u procentima širine; iste vrijednosti drži mreža u CSS-u.
const EDGES = { in: [30, 41], out: [59, 70] };

function bandPath({ side, from, to, size }) {
  const [left, right] = EDGES[side];
  const middle = (left + right) / 2;
  return `M${left},${from} C${middle},${from} ${middle},${to} ${right},${to} V${to + size} C${middle},${to + size} ${middle},${from + size} ${left},${from + size} Z`;
}

function EntryColumn({ title, total, entries, side, emptyText, selected, onSelect, detailId }) {
  return (
    <section className={`ks-stream-side is-${side}`} aria-label={title}>
      <h4>{title} <strong>{formatSettlementAmount(total)}</strong></h4>
      {entries.length ? (
        <ul>
          {entries.map((entry) => (
            <li key={entry.id} className={entry.size >= 52 ? 'is-tall' : undefined} style={{ top: `${entry.top}px`, height: `${entry.size}px` }}>
              <button type="button" aria-pressed={entry.id === selected} aria-controls={detailId} onClick={() => onSelect(entry.id)}>
                <span title={entry.label}>{entry.label}{entry.isEstimate ? <small> procjena</small> : null}</span>
                <strong>{formatSettlementAmount(entry.amount)}</strong>
              </button>
            </li>
          ))}
        </ul>
      ) : <p>{emptyText}</p>}
    </section>
  );
}

// Tok sljedećeg obračuna (REQ-SW-1425): prilivi lijevo, kase u sredini, plaćanja desno; debljina trake je iznos.
// Izabrana stavka ili kasa ističe svoje trake. Sve vrijednosti su i u dugmadima, pa je crtež sakriven od čitača ekrana.
function StateMoneyStream({ stream, settlement, selectedEntry, selectedPot, shortPots, onSelectEntry, onSelectPot, detailId }) {
  const labelOf = Object.fromEntries([...stream.incomes, ...stream.payments].map((entry) => [entry.id, entry.label]));
  const potLabel = Object.fromEntries(stream.pots.map((pot) => [pot.key, pot.label]));
  const isLit = (band) => (selectedPot ? band.pot === selectedPot : band.entry === selectedEntry);
  const side = { selected: selectedPot ? null : selectedEntry, onSelect: onSelectEntry, detailId };
  return (
    <div className="ks-stream" style={{ '--ks-stream-height': `${stream.height}px` }}>
      <EntryColumn {...side} side="in" title="Očekivani prilivi" total={settlement.inflow} entries={stream.incomes}
        emptyText={settlement.inflow === null ? 'Podaci nisu dostupni.' : 'Nema stavki za obračun.'} />
      <section className="ks-stream-pots" aria-label="Kase">
        <h4>Kase</h4>
        <ul>
          {stream.pots.map((pot) => (
            <li key={pot.key} data-pot={pot.key} className={shortPots.has(pot.key) ? 'is-short' : undefined} style={{ top: `${pot.top}px`, height: `${pot.size}px` }}>
              {pot.key === 'treasury' ? <span>{pot.label}</span> : (
                <button type="button" aria-pressed={pot.key === selectedPot} aria-controls={detailId} onClick={() => onSelectPot(pot.key)}
                  title={`${pot.label}: stiže ${formatSettlementAmount(pot.inflow)}, plaća ${formatSettlementAmount(pot.outflow)}`}>
                  {shortPots.has(pot.key) ? '! ' : ''}{pot.label}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
      <EntryColumn {...side} side="out" title="Dospjela plaćanja" total={settlement.outflow} entries={stream.payments}
        emptyText={settlement.outflow === null ? 'Podaci nisu dostupni.' : 'Nema stavki za obračun.'} />
      <svg viewBox={`0 0 100 ${stream.height}`} preserveAspectRatio="none" aria-hidden="true">
        {stream.bands.map((band) => (
          <path key={band.key} d={bandPath(band)} data-pot={band.pot} vectorEffect="non-scaling-stroke"
            className={`${isLit(band) ? 'is-lit' : ''}${band.isEstimate && band.side === 'out' ? ' is-estimate' : ''}`} onClick={() => onSelectEntry(band.entry)}>
            <title>{band.side === 'in' ? `${labelOf[band.entry]} → ${potLabel[band.pot]}` : `${potLabel[band.pot]} → ${labelOf[band.entry]}`}: {formatSettlementAmount(band.amount)}</title>
          </path>
        ))}
      </svg>
    </div>
  );
}

export default StateMoneyStream;
