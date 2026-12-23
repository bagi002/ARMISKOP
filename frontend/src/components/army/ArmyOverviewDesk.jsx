import ArmyAttentionCard from './ArmyAttentionCard';
import BriefShortage from './brief/BriefShortage';
import BriefStrength from './brief/BriefStrength';
import BriefValue from './brief/BriefValue';

// Pregled na Komandnom stolu (REQ-SW-1421): koga imam, šta mi fali i koliko vrijedi i košta. Jedinice i oprema koje
// traže odluku stoje ispod vrijednosti samo kada ih ima; ostalo je na karticama Raspored, Naoružanje i Nabavke.
function ArmyOverviewDesk({ army, simulation, branchBalance, shortage, onOpenView, onOpenCategory, isSaving, onModernize, onRetire, onRefill, resolveOrderLink }) {
  return (
    <div className="ks-army-brief">
      <BriefStrength army={army} onOpenUnits={() => onOpenView('structure', { layout: 'list' })} />
      <BriefShortage army={army} shortage={shortage} isSaving={isSaving} resolveOrderLink={resolveOrderLink} onRefill={onRefill} onOpenCategory={onOpenCategory} />
      <div className="ks-brief-side">
        <BriefValue army={army} balance={branchBalance} onOpenView={onOpenView} />
        <ArmyAttentionCard desk army={army} currentYear={simulation?.currentYear ?? simulation?.startYear} onOpenView={onOpenView}
          isSaving={isSaving} onModernize={onModernize} onRetire={onRetire} />
      </div>
    </div>
  );
}

export default ArmyOverviewDesk;
