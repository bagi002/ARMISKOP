import { buildArmyAttention } from '../../utils/armyReviewUi';
import { EmptyState, GameButton, GamePanel } from '../ui';

// Jedinice sa slabom popunom i oprema za obnovu u ranijem prikazu (REQ-SW-626); na Komandnom stolu ih Pregled broji i vodi na Raspored i Naoružanje.
function ArmyAttentionCard({ army, currentYear, onOpenView, onModernize, onRetire, isSaving }) {
  const items = buildArmyAttention(army, currentYear);
  const run = (item) => {
    if (item.kind === 'unit') onOpenView('weapons', { node: item.groupId });
    else if (Number(item.stack.modernizationLevel ?? 0) < 3) onModernize(item.stack);
    else onRetire(item.stack);
  };
  return <GamePanel eyebrow="Odluke" title="Šta fali" className="army-attention">
    {!items.length ? <EmptyState title="Nema upozorenja" message="Nema jedinica ispod 70% popune ni opreme za pregled prema stanju i starosti." /> :
      <ul className="army-attention-list">{items.map((item) => (
        <li key={item.key}>
          <div><strong>{item.title}</strong><span className="ui-muted">{item.description}</span></div>
          <GameButton size="small" disabled={isSaving} onClick={() => run(item)}>{item.action}</GameButton>
        </li>
      ))}</ul>}
  </GamePanel>;
}

export default ArmyAttentionCard;
