// Organizacija vojske po godini partije (REQ-SW-1533): 1940–60. velika pješadija i artiljerija sa mnogo rezervista,
// 1980–2000. današnji sastav, od 2000. manje, pokretne i profesionalne jedinice. Između godina vrijednosti se mijenjaju
// postepeno, pa se vojska ne prekraja odjednom. Sastav (forceMix) vrijedi samo za nove jedinice.
const PERIODS = Object.freeze([
  {
    year: 1950, label: 'masovna vojska sa mnogo rezervista', unitScale: 1, activeFactor: 0.7,
    forceMix: { infantry: 0.44, mechanized: 0.09, armored: 0.12, artillery: 0.18, air_defense: 0.08, aviation: 0.08, helicopter: 0.01 }
  },
  {
    year: 1970, label: 'mehanizovana vojska', unitScale: 1, activeFactor: 0.85,
    forceMix: { infantry: 0.34, mechanized: 0.14, armored: 0.12, artillery: 0.15, air_defense: 0.1, aviation: 0.1, helicopter: 0.05 }
  },
  {
    year: 1990, label: 'vojska združenih rodova', unitScale: 1, activeFactor: 1,
    forceMix: { infantry: 0.26, mechanized: 0.16, armored: 0.1, artillery: 0.12, air_defense: 0.12, aviation: 0.14, helicopter: 0.1 }
  },
  {
    year: 2010, label: 'manja profesionalna vojska', unitScale: 0.8, activeFactor: 1.4,
    forceMix: { infantry: 0.2, mechanized: 0.21, armored: 0.08, artillery: 0.1, air_defense: 0.13, aviation: 0.15, helicopter: 0.13 }
  }
]);

const between = (from, to, part) => from + (to - from) * part;

// { label, unitScale, activeFactor, forceMix } za godinu; prije prve i poslije posljednje važi krajnji period.
function resolvePeriodOrganization(year) {
  const value = Number(year);
  if (!Number.isFinite(value)) return null;
  const next = PERIODS.findIndex((period) => period.year >= value);
  if (next <= 0) return next === 0 ? PERIODS[0] : PERIODS.at(-1);
  const [from, to] = [PERIODS[next - 1], PERIODS[next]];
  const part = (value - from.year) / (to.year - from.year);
  return {
    label: (part < 0.5 ? from : to).label,
    unitScale: between(from.unitScale, to.unitScale, part),
    activeFactor: between(from.activeFactor, to.activeFactor, part),
    forceMix: Object.fromEntries(Object.keys(from.forceMix).map((type) => [type, between(from.forceMix[type], to.forceMix[type], part)]))
  };
}

// Udio snage koji ostaje spreman: izbor generala (stil) pomjeren prema običaju tog doba. Prijetnja susjeda ostaje ista.
function resolvePeriodActivePercent(keepActivePercent, organization) {
  if (!organization) return Number(keepActivePercent);
  return Math.min(100, Math.round(Number(keepActivePercent) * organization.activeFactor));
}

export { resolvePeriodActivePercent, resolvePeriodOrganization };
