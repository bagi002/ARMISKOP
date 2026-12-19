import { describeForeignAutonomy } from './foreignAutonomyPolicy.js';
import { describeUniversityControl } from './universityControlPolicy.js';
import { WEAPON_LIMIT_CATEGORIES, effectiveWeaponLimits } from './weaponLimitPolicy.js';

// Pregledan odgovor KF na predlog clanice (Issue #336, REQ-SW-852): odluka, sta je dato (prije -> poslije),
// sta je odbijeno i posljedice. Racuna se iz tri slike pravila: prije, trazeno i poslije odgovora.

const NUMBER = new Intl.NumberFormat('sr-RS');

function armyText(rules) {
  if (!rules.armyAllowed) return 'bez vojske';
  return rules.armyLimit === null || rules.armyLimit === undefined
    ? 'bez ogranicenja' : `najvise ${NUMBER.format(rules.armyLimit)} vojnika`;
}

function weaponText(value) {
  if (value === null || value === undefined) return 'bez limita';
  return Number(value) === 0 ? 'zabranjeno' : `najvise ${NUMBER.format(value)}`;
}

// Polja koja KF moze da dodijeli; get vraca uporedivu vrijednost, show citljiv tekst.
function buildFields() {
  const fields = [
    { key: 'contribution', label: 'Doprinos KF', ask: 'doprinos', get: (rules) => rules.contributionPercent, show: (value) => `${value}%` },
    { key: 'un', label: 'Članstvo u UN', ask: 'UN', get: (rules) => Boolean(rules.unAllowed), show: (value) => (value ? 'dozvoljeno' : 'zabranjeno') },
    { key: 'army', label: 'Vojska', ask: 'vojska', get: (rules) => (rules.armyAllowed ? (rules.armyLimit ?? null) : 'none'), show: (value, rules) => armyText(rules) }
  ];
  for (const { category, label } of WEAPON_LIMIT_CATEGORIES) {
    fields.push({
      key: category,
      label: `Naoruzanje: ${label}`,
      ask: label.toLocaleLowerCase('sr'),
      get: (rules) => effectiveWeaponLimits(rules)?.[category] ?? null,
      show: (value) => weaponText(value)
    });
  }
  fields.push({
    key: 'university',
    label: 'Univerziteti',
    ask: 'univerziteti',
    get: (rules) => describeUniversityControl(rules.universityControl).label,
    show: (value) => value
  }, {
    key: 'foreign',
    label: 'Spoljni poslovi',
    ask: 'spoljni poslovi',
    get: (rules) => describeForeignAutonomy(rules.foreignAutonomy).label,
    show: (value) => value
  });
  return fields;
}

const FIELDS = buildFields();

// Trazene vrijednosti iz zahtjeva (samo ono sto je stvarno trazeno), u obliku pravila.
function requestedRules(request) {
  const merged = request?.rules ? { ...request.rules } : null;
  if (request?.contributionPercent !== null && request?.contributionPercent !== undefined) {
    return { ...(merged ?? {}), contributionPercent: Number(request.contributionPercent) };
  }
  return merged;
}

function buildRow(field, before, asked, after) {
  const from = field.get(before);
  const to = field.get(after);
  const wanted = asked ? field.get(asked) : undefined;
  const wantedShown = asked ? field.show(wanted, asked) : null;
  return {
    label: field.label,
    from: field.show(from, before),
    to: field.show(to, after),
    asked: wantedShown,
    changed: from !== to,
    declined: Boolean(asked) && wanted !== from && to === from,
    partial: Boolean(asked) && to !== from && wanted !== to
  };
}

function pickHeadline(outcome, granted, declined, partial) {
  if (outcome === 'expired') return 'Predlog je istekao bez odgovora';
  if (outcome === 'failed') return 'Predlog nije sproveden';
  if (outcome === 'rejected' || (!granted && !partial)) return 'Predlog odbijen';
  return declined || partial ? 'Predlog prihvacen djelimicno' : 'Predlog prihvacen u cjelini';
}

// before/after: pravila clanice (sa contributionPercent) prije i poslije odgovora; bez njih ostaje samo ishod.
function buildRightsAnswerDetail({ outcome, request, before = null, after = null }) {
  const asked = requestedRules(request);
  const merged = { ...(before ?? {}), ...(asked ?? {}) };
  const askedShown = !asked ? [] : before
    ? FIELDS.filter((field) => field.get(merged) !== field.get(before)).map((field) => `${field.ask} ${field.show(field.get(merged), merged)}`)
    : [asked.contributionPercent === undefined ? null : `doprinos ${asked.contributionPercent}%`, asked.rules ? 'prava' : null].filter(Boolean);
  if (!before || !after) {
    return { outcome, headline: pickHeadline(outcome, false, false, false), granted: [], declined: [], asked: askedShown };
  }
  const rows = FIELDS.map((field) => buildRow(field, before, asked ? merged : null, after));
  const granted = rows.filter((row) => row.changed);
  const declined = rows.filter((row) => row.declined);
  const partial = granted.filter((row) => row.partial);
  return {
    outcome,
    headline: pickHeadline(outcome, granted.length > 0, declined.length > 0, partial.length > 0),
    granted: granted.map(({ label, from, to, asked: wanted, partial: isPartial }) => ({
      label, from, to, ...(isPartial ? { asked: wanted } : {})
    })),
    declined: declined.map(({ label, from, asked: wanted }) => ({ label, current: from, asked: wanted })),
    asked: askedShown
  };
}

function describeAnswerChange(row) {
  const base = `${row.label}: ${row.from} -> ${row.to}`;
  return row.asked ? `${base} (trazio si ${row.asked})` : base;
}

function describeAnswerDecline(row) {
  return `${row.label}: ostaje ${row.current} (trazio si ${row.asked})`;
}

export { buildRightsAnswerDetail, describeAnswerChange, describeAnswerDecline };
