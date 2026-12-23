import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { ShareSlider } from '../../komanda';

function PotCard({ pot, draft, canEdit, isSelected, onSelect }) {
  const draftDelta = pot.currentAfterPlan === null || pot.after === null ? 0 : pot.after - pot.currentAfterPlan;
  const shareDelta = pot.value === null ? 0 : pot.value - pot.share;
  return (
    <li className={`ks-pot-card${pot.isShort ? ' is-short' : ''}${isSelected ? ' is-selected' : ''}`} data-pot={pot.key}>
      <button type="button" className="ks-pot-open" aria-pressed={isSelected} onClick={() => onSelect(pot.key)}>
        <span className="ks-pot-name">{pot.label}</span>
        <strong>{formatSettlementAmount(pot.balance)}</strong>
        <small>u kasi</small>
      </button>
      <dl>
        <div><dt>Promjena</dt><dd className={pot.change < 0 ? 'ks-tone-bad' : pot.change > 0 ? 'ks-tone-good' : undefined}>{formatSettlementAmount(pot.change, true)}</dd></div>
        <div><dt>Poslije obračuna</dt><dd className={pot.isShort ? 'ks-tone-bad' : undefined}>{formatSettlementAmount(pot.after)}</dd></div>
      </dl>
      {Math.abs(draftDelta) >= 0.5 ? <p className={`ks-pot-draft ks-tone-${draftDelta < 0 ? 'bad' : 'good'}`}>Nacrt: {formatSettlementAmount(draftDelta, true)}</p> : null}
      <p className={`ks-pot-cover ks-tone-${pot.cover.tone}`}>{pot.isShort ? '! ' : ''}{pot.cover.text}</p>
      <div className="ks-pot-share">
        <span>Udio u prilivu{shareDelta ? ` (sada ${pot.share}%)` : ''}</span>
        {canEdit ? (
          <ShareSlider label={pot.label} pot={pot.key} value={draft.values[pot.key]} limits={draft.balance.limitsOf(pot.key)} isLocked={draft.balance.isLocked(pot.key)}
            isDisabled={draft.saving} onMove={(value) => draft.balance.move(pot.key, value)} onToggleLock={() => draft.balance.toggleLock(pot.key)}
            onFocus={() => onSelect(pot.key)} />
        ) : <strong>{pot.share}%</strong>}
      </div>
    </li>
  );
}

// Kase kao kartice u stalnoj boji (REQ-SW-1425): stanje, promjena, dokle staje za obaveze i udio iz REQ-SW-1419.
function StatePotCards({ pots, draft, canEdit, selected, onSelect }) {
  return (
    <ul className="ks-pot-cards" aria-label="Obračun i raspodjela po kasama">
      {pots.map((pot) => <PotCard key={pot.key} pot={pot} draft={draft} canEdit={canEdit} isSelected={pot.key === selected} onSelect={onSelect} />)}
    </ul>
  );
}

export default StatePotCards;
