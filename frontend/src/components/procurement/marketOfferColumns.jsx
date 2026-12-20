import { barPercent } from '../../utils/procurementTone';
import { categoryLabel, formatInteger, formatWeaponStat } from '../../utils/procurementUi';
import { buildStatBars, categoryTone } from '../../utils/weaponCategoryUi';
import WeaponCategoryArt from '../market/WeaponCategoryArt';
import { Chip } from '../ui';

const STAT_COLUMNS = [
  { key: 'attack', label: 'Napad', title: 'Napad po jedinici' },
  { key: 'defense', label: 'Odbrana', title: 'Odbrana po jedinici' },
  { key: 'health', label: 'Zdravlje', title: 'Zdravlje po jedinici' }
];

// Broj i tanka traka: koliki je dio najjače vrijednosti iste kategorije, da se artikli porede bez otvaranja detalja.
function StatCell({ offer, statKey }) {
  const stat = buildStatBars(offer).find(({ key }) => key === statKey);
  return (
    <span className={`ks-market-stat stat-${statKey}`}>
      <strong>{formatWeaponStat(stat.value)}</strong>
      <svg viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
        <rect className="bar-track" x="0" y="0" width="100" height="4" />
        <rect className="bar-fill" x="0" y="0" width={barPercent(stat.share, 1)} height="4" />
      </svg>
    </span>
  );
}

// Kolone registra ponuda u Nabavci (REQ-SW-1326): artikl, dostupnost, karakteristike, borbeni poeni, cijena i rok.
function offerColumns(statusById) {
  return [
    { key: 'name', label: 'Artikl', longText: true, rowHeader: true, sortable: true, render: (offer) => (
      <div className="ks-market-row-product">
        <span className={`ks-market-thumb weapon-card-art tone-${categoryTone(offer.category)}`}>
          <WeaponCategoryArt category={offer.category} seed={offer.id} className="chip" />
        </span>
        <span><strong>{offer.name}</strong><small>{offer.companyName} · {categoryLabel(offer.category)}</small></span>
      </div>
    ) },
    { key: 'stock', label: 'Dostupnost', sortable: true, render: (offer) => {
      const status = statusById.get(offer.id);
      return <Chip tone={status.tone} title={status.reason}>{status.label}</Chip>;
    } },
    ...STAT_COLUMNS.map(({ key, label, title }) => ({
      key, label, title, numeric: true, sortable: true, render: (offer) => <StatCell offer={offer} statKey={key} />
    })),
    { key: 'power', label: 'BP', title: 'Borbeni poeni po jedinici', numeric: true, sortable: true, render: (offer) => formatInteger(offer.combatPoints) },
    { key: 'price', label: 'Cijena / kom', numeric: true, sortable: true, render: (offer) => statusById.get(offer.id).price },
    { key: 'lead', label: 'Rok', sortable: true, render: (offer) => statusById.get(offer.id).lead }
  ];
}

export default offerColumns;
