import { buildArmyAttention } from '../../utils/armyReviewUi';
import { EmptyState, GameButton, GamePanel } from '../ui';

function ArmyAttentionCard({ army, currentYear, onOpenView, onModernize, onRetire, isSaving, desk }) {
  const items = buildArmyAttention(army, currentYear);
  return <GamePanel eyebrow={desk ? undefined : 'Odluke'} title={desk ? 'Potrebna pažnja' : 'Šta fali'} className="army-attention">
    {!items.length ? desk ? <p className="ks-army-calm">Ništa ne čeka: nema jedinica ispod 70% popune ni istrošene opreme.</p> : <EmptyState title="Nema upozorenja" message="Nema jedinica ispod 70% popune ni opreme za pregled prema stanju i starosti." /> :
      <ul className="army-attention-list">{items.map((item) => <li key={item.key}>
        <div><strong>{item.title}</strong><span className="ui-muted">{item.description}</span></div>
        <GameButton size="small" variant={desk && item === items[0] ? 'primary' : 'secondary'} disabled={isSaving} onClick={() => {
          if (item.kind === 'unit') onOpenView('weapons', { node: item.groupId, formation: desk });
          else if (Number(item.stack.modernizationLevel ?? 0) < 3) onModernize(item.stack);
          else onRetire(item.stack);
        }}>{item.action}</GameButton>
      </li>)}</ul>}
  </GamePanel>;
}

export default ArmyAttentionCard;
