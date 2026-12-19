// Trziste rada drzave (REQ-SW-522, REQ-SW-1121). Racionalizacija smanjuje radna mjesta za isti ucinak: dok ima
// nezaposlenih fabrike su popunjene, pa ona ne dize profit i samo pravi nezaposlene; vrijedi tek kada radnika fali.
const SHORTAGE_FULL_BOOST_PERCENT = 20;
const MAX_RATIONALIZATION_BOOST = 1;
const DEFAULT_LABOR_TIGHT_PERCENT = 3;
// Iznad ovoga AI tretira trziste kao labavo: prvo fabrike/poslovi, infrastruktura samo cuva (REQ-SW-713).
const DEFAULT_LABOR_SLACK_PERCENT = 10;
// Umjerena nezaposlenost: iznad praga cilja "Zaposljavanje" Profiter vise nije dobar izbor (REQ-SW-728).
const DEFAULT_LABOR_MODERATE_PERCENT = 5;
// Do ove stope (ukljucivo) nezaposlenost se tretira kao najjaci signal manjka radnika (REQ-SW-553, Issue #21):
// zaokruzivanje raspodjele radnika ostavlja par "nezaposlenih" i pri punom kapacitetu. Stvarna stopa se ne mijenja.
const FULL_SIGNAL_UNEMPLOYMENT_PERCENT = 0.5;

// cities: [{ employed, unemployed, jobCapacity, isOccupied? }]; okupirani gradovi se ne racunaju.
function summarizeLaborMarket(cities = []) {
  const own = cities.filter((city) => !city.isOccupied);
  const sum = (pick) => own.reduce((total, city) => total + Math.max(0, Number(pick(city)) || 0), 0);
  const employed = sum((city) => city.employed);
  const unemployed = sum((city) => city.unemployed);
  const jobs = sum((city) => city.jobCapacity);
  const unfilledJobs = sum((city) => (Number(city.jobCapacity) || 0) - (Number(city.employed) || 0));
  const residents = employed + unemployed;
  return {
    residents, employed, unemployed, jobs, unfilledJobs,
    unemploymentPercent: residents > 0 ? (unemployed / residents) * 100 : 0,
    shortagePercent: jobs > 0 ? (unfilledJobs / jobs) * 100 : 0
  };
}

// Mnozilac koristi racionalizacije (REQ-SW-522, REQ-SW-553):
// 0 na pragu nezaposlenosti i iznad; linearno do punog maksimuma (2) pri FULL_SIGNAL_UNEMPLOYMENT_PERCENT (0,5%)
// i ispod — (skoro) nula nezaposlenih je najjaci znak za racionalizaciju i ulaganje u univerzitete.
// Nepopunjena radna mjesta drze maksimum. Prag 0 iskljucuje uticaj (mnozilac 1).
function resolveRationalizationFactor(labor, thresholdPercent) {
  const threshold = Number(thresholdPercent) || 0;
  if (threshold <= 0 || !labor || labor.residents <= 0) return 1;
  if (labor.unemploymentPercent >= threshold) return 0;
  const span = threshold - FULL_SIGNAL_UNEMPLOYMENT_PERCENT;
  const tightness = span > 0
    ? Math.min(1, 1 - (labor.unemploymentPercent - FULL_SIGNAL_UNEMPLOYMENT_PERCENT) / span)
    : 1;
  const fromUnemployment = tightness * (1 + MAX_RATIONALIZATION_BOOST);
  if (labor.shortagePercent > 0) {
    const fromShortage = 1 + MAX_RATIONALIZATION_BOOST * Math.min(1, labor.shortagePercent / SHORTAGE_FULL_BOOST_PERCENT);
    return Math.min(1 + MAX_RATIONALIZATION_BOOST, Math.max(fromUnemployment, fromShortage));
  }
  return fromUnemployment;
}

function describeLabor(labor) {
  const base = `nezaposlenost ${labor.unemploymentPercent.toFixed(1)}%`;
  return labor.shortagePercent > 0 ? `${base}, nepopunjeno ${labor.shortagePercent.toFixed(1)}% radnih mjesta` : base;
}

// Trziste je zategnuto: nema smisla siriti fabrike; treba inzenjeri / racionalizacija (REQ-SW-1121).
function isLaborTight(labor, thresholdPercent = DEFAULT_LABOR_TIGHT_PERCENT) {
  const threshold = Number(thresholdPercent);
  if (!labor || labor.residents <= 0 || !Number.isFinite(threshold)) return false;
  return labor.unemploymentPercent <= threshold;
}

// Trziste je labavo: visoka nezaposlenost — industrija zaposljava, infrastruktura ne guta priliv (REQ-SW-713).
function isLaborSlack(labor, thresholdPercent = DEFAULT_LABOR_SLACK_PERCENT) {
  const threshold = Number(thresholdPercent);
  if (!labor || labor.residents <= 0 || !Number.isFinite(threshold)) return false;
  return labor.unemploymentPercent >= threshold;
}

// Nezaposlenost do 0,5% (ukljucivo) = najjaci signal za univerzitete i profil racionalizacije (REQ-SW-553, #21).
function laborZeroUnemployment(labor) {
  return Boolean(labor && labor.residents > 0 && labor.unemploymentPercent <= FULL_SIGNAL_UNEMPLOYMENT_PERCENT);
}

export {
  DEFAULT_LABOR_MODERATE_PERCENT,
  DEFAULT_LABOR_SLACK_PERCENT,
  DEFAULT_LABOR_TIGHT_PERCENT,
  describeLabor,
  FULL_SIGNAL_UNEMPLOYMENT_PERCENT,
  isLaborSlack,
  isLaborTight,
  laborZeroUnemployment,
  MAX_RATIONALIZATION_BOOST,
  resolveRationalizationFactor,
  SHORTAGE_FULL_BOOST_PERCENT,
  summarizeLaborMarket
};
