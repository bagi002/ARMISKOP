// Trziste rada drzave (REQ-SW-522). Racionalizacija smanjuje radna mjesta za isti ucinak: dok ima nezaposlenih
// fabrike su popunjene, pa ona ne dize profit i samo pravi nezaposlene; vrijedi tek kada radnika fali.
const SHORTAGE_FULL_BOOST_PERCENT = 20;
const MAX_RATIONALIZATION_BOOST = 1;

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

// Mnozilac koristi racionalizacije: 0 pri nezaposlenosti od praga navise, 1 pri 0%, do 2 kada fali radnika.
// Prag 0 iskljucuje uticaj trzista rada (mnozilac 1).
function resolveRationalizationFactor(labor, thresholdPercent) {
  const threshold = Number(thresholdPercent) || 0;
  if (threshold <= 0 || !labor || labor.residents <= 0) return 1;
  if (labor.shortagePercent > 0) {
    return 1 + MAX_RATIONALIZATION_BOOST * Math.min(1, labor.shortagePercent / SHORTAGE_FULL_BOOST_PERCENT);
  }
  return Math.max(0, 1 - labor.unemploymentPercent / threshold);
}

function describeLabor(labor) {
  const base = `nezaposlenost ${labor.unemploymentPercent.toFixed(1)}%`;
  return labor.shortagePercent > 0 ? `${base}, nepopunjeno ${labor.shortagePercent.toFixed(1)}% radnih mjesta` : base;
}

export { describeLabor, resolveRationalizationFactor, summarizeLaborMarket };
