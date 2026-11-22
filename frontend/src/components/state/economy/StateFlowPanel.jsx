import { formatEur } from '../../../utils/cityEconomyUi';
import { GamePanel } from '../../ui';
import StateFlowList from '../StateFlowList';

// Jedan tok novca sljedeceg obracuna (REQ-SW-623): ukupno, traka po kategoriji (sirina prema vecem toku)
// i spisak stavki; "Knjiga" otvara godisnju knjigu te vrste ispod.
function StateFlowPanel({ title, tone, bar, items, colorOf, emptyText, onOpenLedger, ledgerLabel }) {
  return (
    <GamePanel className={`se-flow tone-${tone}`} eyebrow={title} title={formatEur(bar.total)} accent={tone === 'in' ? 'green' : 'red'} chamfered={false}>
      <div className="so-flow-track se-flow-track" aria-hidden="true">
        <div className="so-flow-fill" style={{ width: `${bar.width}%` }}>
          {bar.segments.map((segment) => <span key={segment.key} style={{ flexGrow: segment.amount, background: colorOf(segment.key) }} />)}
        </div>
      </div>
      <StateFlowList items={items} colorOf={colorOf} emptyText={emptyText} />
      <button type="button" className="so-link" onClick={onOpenLedger}>{ledgerLabel} ›</button>
    </GamePanel>
  );
}

export default StateFlowPanel;
