import { filterRenewalStacks } from '../../../utils/armyWeaponStackPresentationUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { GameButton } from '../../ui';

const FIXES = Object.freeze([
  { key: 'upgrade', label: 'Za modernizaciju', title: 'Samo oprema za obnovu koju modernizacija još može popraviti' },
  { key: 'replace', label: 'Za zamjenu', title: 'Samo oprema za obnovu kojoj modernizacija više ne pomaže' }
]);

// Dugme „Za obnovu“ i, dok je uključeno, uži izbor (REQ-SW-1518). Broj uz dugme je broj redova koje će spisak pokazati.
function RenewalFilter({ renewal, stacks, onWornChange }) {
  const count = (key) => filterRenewalStacks(stacks, renewal.idsByFix[key]).length;
  const total = count('all');
  if (total === 0 && !renewal.isActive) return null;
  const worn = renewal.category?.value ?? true;
  return (
    <>
      <GameButton size="small" variant={renewal.isActive ? 'secondary' : 'ghost'} aria-pressed={renewal.isActive} title="Stanje ispod 70% ili poeni ispod 60% prosjeka ponude na tržištu. Cijela vojska se broji bez Rezerve."
        onClick={() => onWornChange(!renewal.isActive)}>Za obnovu{renewal.category ? `: ${renewal.category.label}` : ''} ({formatRoundedNumber(total)})</GameButton>
      {renewal.isActive ? FIXES.map(({ key, label, title }) => (
        <GameButton key={key} size="small" variant={renewal.fix === key ? 'secondary' : 'ghost'} aria-pressed={renewal.fix === key} title={title}
          disabled={count(key) === 0 && renewal.fix !== key} onClick={() => onWornChange(worn, renewal.fix === key ? null : key)}>{label} ({formatRoundedNumber(count(key))})</GameButton>
      )) : null}
    </>
  );
}

export default RenewalFilter;
