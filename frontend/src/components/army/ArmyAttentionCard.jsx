import { buildArmyAttention } from '../../utils/armyReviewUi';
import { EmptyState, GameButton, GamePanel } from '../ui';

// Jedna odluka: jedinica sa slabom popunom ili oprema za obnovu (REQ-SW-626). Manjak po kategoriji je u „Šta mi fali“ (REQ-SW-1421).
function AttentionItem({ item, isSaving, onRun }) {
  return (
    <li>
      <div><strong>{item.title}</strong><span className="ui-muted">{item.description}</span></div>
      <GameButton size="small" variant="secondary" disabled={isSaving} onClick={() => onRun(item)}>{item.action}</GameButton>
    </li>
  );
}

function ArmyAttentionCard({ army, currentYear, onOpenView, onModernize, onRetire, isSaving, desk }) {
  const items = buildArmyAttention(army, currentYear);
  const run = (item) => {
    if (item.kind === 'unit') onOpenView('weapons', { node: item.groupId, formation: desk });
    else if (Number(item.stack.modernizationLevel ?? 0) < 3) onModernize(item.stack);
    else onRetire(item.stack);
  };
  if (desk && !items.length) return null;
  return <GamePanel eyebrow={desk ? undefined : 'Odluke'} title={desk ? 'Potrebna pažnja' : 'Šta fali'} className="army-attention">
    {!items.length ? <EmptyState title="Nema upozorenja" message="Nema jedinica ispod 70% popune ni opreme za pregled prema stanju i starosti." /> :
      <ul className="army-attention-list">{items.map((item) => (
        <AttentionItem key={item.key} item={item} isSaving={isSaving} onRun={run} />
      ))}</ul>}
  </GamePanel>;
}

export default ArmyAttentionCard;
