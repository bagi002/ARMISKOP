import { useMemo, useState } from 'react';
import { describeCategoryCount } from '../../../../../shared/military/armyShortagePolicy.js';
import { buildWeaponBrief, describeGain } from '../../../utils/armyWeaponBriefUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { GameButton } from '../../ui';
import WeaponCategoryTable from './WeaponCategoryTable';
import WeaponSwapPlan from './WeaponSwapPlan';

// Vrh kartice Naoružanje (REQ-SW-1435): jedna rečenica nalaza sa glavnom radnjom, pa kategorije sa svojim radnjama.
// Zamjena jačim prvo pokaže šta se mijenja i koliko poena donosi, a tek onda traži potvrdu.
function WeaponBrief({ army, commandCenter, formation, incomingByNode, isSaving, nodeActions, resolveOrderLink, activeCategory, onSelectCategory, renewal = null, onWornChange }) {
  const { index, rootNode, selectedNode } = commandCenter;
  const [asked, setAsked] = useState(null);
  const brief = useMemo(() => buildWeaponBrief({ army, index, node: selectedNode, rootNode, formation, incomingByNode }), [army, index, selectedNode, rootNode, formation, incomingByNode]);
  const { finding, lacksRifles, rows, upgrade } = brief;
  const target = finding.scope === 'army' ? rootNode : selectedNode;
  // Prijedlog se poslije svake izmjene vojske računa ponovo; kada više nema šta da se mijenja, provjera se zatvara.
  const plan = asked && (asked.category ? rows.find((row) => row.value === asked.category)?.upgrade : upgrade);
  const orderLink = finding.action === 'order' ? resolveOrderLink?.(finding.category.value) : null;
  const canSwapToo = finding.action !== 'upgrade' && upgrade.quantity > 0;
  const swap = async () => {
    await nodeActions.onUpgradeNode(target, asked.category ?? null);
    setAsked(null);
  };
  return (
    <>
      {plan?.quantity ? <WeaponSwapPlan plan={plan} isSaving={isSaving} onApply={swap} onCancel={() => setAsked(null)} /> : (
        <section className={`ks-weapon-finding is-${finding.tone}`} aria-label="Šta je sljedeće">
          <div>
            <p role="status">{finding.text}</p>
            {finding.note || lacksRifles ? <small>{[finding.note, lacksRifles ? 'Mjesto za ostalo naoružanje otvara se tek kada ljudi imaju puške.' : ''].filter(Boolean).join(' ')}</small> : null}
          </div>
          <footer>
            {canSwapToo ? <GameButton disabled={isSaving} onClick={() => setAsked({})}>Zamijeni jačim ({describeGain(upgrade.gain)})</GameButton> : null}
            {finding.action === 'refill' ? <GameButton variant="primary" disabled={isSaving} title="Prebaci najbolje naoružanje iz Rezerve do propisane popune" onClick={() => nodeActions.onRefillNode(target)}>{finding.scope === 'army' ? 'Popuni cijelu vojsku' : 'Popuni iz Rezerve'} ({formatRoundedNumber(finding.count)})</GameButton> : null}
            {finding.action === 'upgrade' ? <GameButton variant="primary" disabled={isSaving} onClick={() => setAsked({})}>Zamijeni jačim ({describeGain(upgrade.gain)})</GameButton> : null}
            {orderLink ? <GameButton variant="primary" to={orderLink}>Naruči {describeCategoryCount(finding.category.value, finding.category.toBuy, finding.category.label)}</GameButton> : null}
          </footer>
        </section>
      )}
      <WeaponCategoryTable brief={brief} isReserve={Boolean(selectedNode.isDefault)} isSaving={isSaving} activeCategory={activeCategory} onSelectCategory={onSelectCategory} resolveOrderLink={resolveOrderLink} renewal={renewal} onWornChange={onWornChange}
        onRefill={(category) => nodeActions.onRefillNode(selectedNode, category)} onUpgrade={(row) => setAsked({ category: row.value })} />
    </>
  );
}

export default WeaponBrief;
