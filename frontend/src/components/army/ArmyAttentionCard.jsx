import { buildArmyAttention } from '../../utils/armyReviewUi';
import { EmptyState, GameButton, GamePanel } from '../ui';

// Jedna odluka: jedinica sa slabom popunom, kategorija koju treba naručiti ili oprema za obnovu (REQ-SW-626, REQ-SW-1374).
function AttentionItem({ item, isFirst, isSaving, resolveOrderLink, onRun }) {
  const orderLink = item.kind === 'category' ? resolveOrderLink?.(item.category) : null;
  const variant = isFirst ? 'primary' : 'secondary';
  return (
    <li>
      <div><strong>{item.title}</strong><span className="ui-muted">{item.description}</span></div>
      {orderLink ? <GameButton size="small" variant={variant} to={orderLink}>{item.action}</GameButton>
        : <GameButton size="small" variant={variant} disabled={isSaving} onClick={() => onRun(item)}>{item.kind === 'category' ? `Otvori ${item.label}` : item.action}</GameButton>}
    </li>
  );
}

function ArmyAttentionCard({ army, currentYear, shortage = [], resolveOrderLink = null, onOpenCategory, onOpenView, onModernize, onRetire, isSaving, desk }) {
  const items = buildArmyAttention(army, currentYear, shortage);
  const run = (item) => {
    if (item.kind === 'unit') onOpenView('weapons', { node: item.groupId, formation: desk });
    else if (item.kind === 'category') onOpenCategory(item.label);
    else if (Number(item.stack.modernizationLevel ?? 0) < 3) onModernize(item.stack);
    else onRetire(item.stack);
  };
  return <GamePanel eyebrow={desk ? undefined : 'Odluke'} title={desk ? 'Potrebna pažnja' : 'Šta fali'} className="army-attention">
    {!items.length ? desk ? <p className="ks-army-calm">Ništa ne čeka: nema jedinica ispod 70% popune, istrošene opreme ni manjka koji ne pokrivaju Rezerva i narudžbe.</p> : <EmptyState title="Nema upozorenja" message="Nema jedinica ispod 70% popune ni opreme za pregled prema stanju i starosti." /> :
      <ul className="army-attention-list">{items.map((item, index) => (
        <AttentionItem key={item.key} item={item} isFirst={Boolean(desk) && index === 0} isSaving={isSaving} resolveOrderLink={resolveOrderLink} onRun={run} />
      ))}</ul>}
  </GamePanel>;
}

export default ArmyAttentionCard;
