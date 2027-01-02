import { RELATION_MAX, RELATION_MIN } from '../../../shared/diplomacy/index.js';
import { TREATY_KINDS } from './diplomacyUi.js';
import { confederationTreatyBlock, offerDenial } from './diplomacyLimitsUi.js';
import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber.js';
import { signedEffect, treatyRule } from './relationsDeskUi.js';

// Stranica tuđe države (REQ-SW-1391): tabela „Mi i oni“, prijedlog radnje prema odnosu i grafikon odnosa. Čiste funkcije.
const UNKNOWN = 'nije poznato';
const OFFER_LABELS = Object.freeze({
  trade: 'Ponudi trgovinu', non_aggression: 'Ponudi pakt', passage: 'Ponudi prolaz', alliance: 'Ponudi savez'
});
// Šta prvo ima smisla ponuditi na kom nivou odnosa.
const OFFERS_BY_LEVEL = Object.freeze({
  hostile: ['ultimatum', 'non_aggression'],
  cold: ['non_aggression', 'trade'],
  neutral: ['trade', 'non_aggression'],
  warm: ['trade', 'non_aggression', 'passage'],
  friendly: ['alliance', 'trade', 'passage']
});

const isKnown = (value) => value !== null && value !== undefined && Number.isFinite(Number(value));
const percent = (value) => `${Number(value).toLocaleString('sr-RS', { maximumFractionDigits: 1 })}%`;
const perCapita = (value) => `${Number(value).toLocaleString('sr-RS', { maximumFractionDigits: 2 })} EUR`;
const area = (value) => `${formatRoundedNumber(value)} km²`;

const COMPARISON_GROUPS = Object.freeze([
  { key: 'army', label: 'Vojska', rows: [
    ['points', 'Vojna snaga', formatRoundedNumber], ['soldiers', 'Aktivni vojnici', formatRoundedNumber], ['armor', 'Tenkovi i oklop', formatRoundedNumber],
    ['guns', 'Artiljerija i PVO', formatRoundedNumber], ['aviation', 'Avioni i helikopteri', formatRoundedNumber]
  ] },
  { key: 'people', label: 'Stanovništvo', rows: [
    ['population', 'Stanovnici', formatRoundedNumber], ['territoryKm2', 'Teritorija', area], ['unemploymentPercent', 'Nezaposlenost', percent]
  ] },
  { key: 'economy', label: 'Ekonomija', rows: [
    ['budget', 'Budžet', formatRoundedCurrency], ['income', 'Prihod po potezu', formatRoundedCurrency], ['gdpPerCapita', 'BDP po stanovniku', perCapita]
  ] }
]);

// Udio naše strane u zbiru (0-100) za traku u redu; bez oba podatka nema trake.
function resolveOwnShare(own, other) {
  if (!isKnown(own) || !isKnown(other)) return null;
  const total = Number(own) + Number(other);
  return total > 0 ? Math.round((Number(own) / total) * 1000) / 10 : null;
}

// Srodno oružje stoji u istom redu; ako jedan dio nije poznat, nije poznat ni zbir.
function withWeaponTotals(profile) {
  const total = (...keys) => (keys.every((key) => isKnown(profile[key])) ? keys.reduce((sum, key) => sum + Number(profile[key]), 0) : null);
  return { ...profile, armor: total('tanks', 'armored'), guns: total('artillery', 'airDefense'), aviation: total('airplanes', 'helicopters') };
}

function buildComparisonGroups(comparison) {
  const own = withWeaponTotals(comparison.own);
  const other = withWeaponTotals(comparison.other);

  return COMPARISON_GROUPS.map((group) => ({
    ...group,
    rows: group.rows.map(([key, label, format]) => ({
      key,
      label,
      own: isKnown(own[key]) ? format(own[key]) : UNKNOWN,
      other: isKnown(other[key]) ? format(other[key]) : UNKNOWN,
      share: resolveOwnShare(own[key], other[key])
    }))
  }));
}

function listPartners(profile, isAlliance) {
  const groups = new Map();
  profile.agreements.filter((entry) => (entry.kind === 'alliance') === isAlliance).forEach((entry) => {
    const label = isAlliance ? null : TREATY_KINDS[entry.kind]?.label ?? entry.kind;
    groups.set(entry.partnerId, { stateId: entry.partnerId, name: entry.partnerName, labels: [...(groups.get(entry.partnerId)?.labels ?? []), label].filter(Boolean) });
  });
  return [...groups.values()];
}

function buildPartnerRows({ own, other }) {
  return [
    { key: 'allies', label: 'Saveznici', own: listPartners(own, true), other: listPartners(other, true) },
    { key: 'agreements', label: 'Drugi sporazumi', own: listPartners(own, false), other: listPartners(other, false) }
  ];
}

// Glavna radnja prema odnosu. Rat i otvorena ponuda imaju prednost, a zabranjena ili već sklopljena vrsta se preskače.
function resolveForeignStep(row, { limits = null } = {}) {
  if (row.atWar) return { kind: 'war', warId: row.warIds[0], label: 'Otvori rat', text: `U ratu smo. Mir i borbe se vode u ratnoj sobi.` };
  if (row.awaitingCount) return { kind: 'talks', label: 'Odgovori na ponudu', text: `${row.name} čeka naš odgovor.` };
  if (row.sentCount) return { kind: 'talks', label: 'Pogledaj ponudu', text: `Naša ponuda čeka odgovor. Poslije odgovora možeš poslati novu.` };
  const signed = new Set(row.treaties.map((treaty) => treaty.kind));
  const kind = OFFERS_BY_LEVEL[row.level].find((entry) => !signed.has(entry) && !(entry === 'passage' && signed.has('alliance'))
    && !offerDenial(limits, row.stateId, entry));
  if (kind === 'ultimatum') {
    return { kind, label: 'Pošalji ultimatum', text: 'Odnos je neprijateljski. Ako odbiju ultimatum, dobijamo povod za rat.' };
  }
  if (kind) {
    return {
      kind: 'treaty', treatyKind: kind, label: OFFER_LABELS[kind],
      text: `${TREATY_KINDS[kind].label} popravlja odnos ${signedEffect(TREATY_KINDS[kind].perTurn)} po potezu. ${treatyRule(kind)}`
    };
  }
  const internal = confederationTreatyBlock(limits, row.stateId);
  if (internal) return { kind: 'none', text: internal };
  return { kind: 'none', text: `Sada nema novog sporazuma koji ima smisla za ovaj odnos.${!row.embassy && !row.embassyBlocker ? ' Odnos dalje popravlja ambasada.' : ''}` };
}

// Tačke grafikona odnosa u okviru width × height. Skala uvijek sadrži nulu i raspon od bar 20, da mala promjena ne izgleda kao skok.
function buildRelationChart(history, width, height, padding = 10) {
  if ((history?.length ?? 0) < 2) return null;
  const values = history.map((point) => point.value);
  const span = Math.max(20, Math.max(0, ...values) - Math.min(0, ...values));
  const middle = (Math.max(0, ...values) + Math.min(0, ...values)) / 2;
  const top = Math.min(RELATION_MAX, Math.max(middle + span / 2, ...values));
  const bottom = Math.max(RELATION_MIN, Math.min(middle - span / 2, ...values));
  const y = (value) => Math.round((padding + ((top - value) / (top - bottom)) * (height - padding * 2)) * 10) / 10;
  const step = (width - padding * 2) / (history.length - 1);
  return { zero: y(0), points: history.map((point, index) => ({ ...point, x: Math.round((padding + index * step) * 10) / 10, y: y(point.value) })) };
}

export { UNKNOWN, buildComparisonGroups, buildPartnerRows, buildRelationChart, resolveForeignStep, resolveOwnShare };
