// Jedino mjesto koje sljedeći tiketi reforme dopunjuju (REQ-SW-1573): izvori prihoda, vrste mjesta, ponude i grane.

// Kategorije knjige prihoda (shared/economy/stateIncomePolicy.js). Kategorija koje nema u spisku ide u „ostalo“.
// `razvoj: true` ulazi u godišnji prihod države (analiza, poglavlje 2: bez prihoda od teritorije).
const IZVORI_PRIHODA = [
  { kljuc: 'porez', naziv: 'Porez', razvoj: true, kategorije: ['city_tax', 'diaspora_tax'] },
  { kljuc: 'fabrike', naziv: 'Fabrike', razvoj: true, kategorije: ['factory_profit'] },
  { kljuc: 'kompanije', naziv: 'Kompanije', razvoj: true, kategorije: ['development_company_income'] },
  { kljuc: 'tehnologija', naziv: 'Tehnologija', razvoj: true, kategorije: ['technology_income'] },
  { kljuc: 'teritorija', naziv: 'Teritorija', razvoj: false, kategorije: ['territory_income'] }
];

// Vrste radnih mjesta inženjera. Redoslijed je prednost kad inženjer ima više oznaka (vlada prije fabrike).
// `kolona` je kolona u simulation_engineers; dok je nema, vrsta se ne prikazuje. `kapacitet` je SQL koji vraća
// (drzava, mjesta); bez njega vrsta nema ograničen broj mjesta.
const VRSTE_MJESTA = [
  { kljuc: 'vlada', naziv: 'Vlada', tabela: 'simulation_government_posts' },
  { kljuc: 'fabrika', naziv: 'Fabrike', kolona: 'factory_id' },
  { kljuc: 'centar', naziv: 'Naučni centri', kolona: 'workplace_type', vrijednost: 'science' },
  { kljuc: 'kompanija', naziv: 'Razvojne kompanije', kolona: 'workplace_type', vrijednost: 'development' }
];

// Tehnologija zemlje: tabela sa nivoom po državi i grani. Dok je nema, ispisuje se „još nema u igri“.
const TEHNOLOGIJA = { tabela: 'simulation_technology', drzava: 'state_id', grana: 'branch', nivo: 'level' };

// Ponude ministara iz shared/government/offers koje ulaze u vrijednost posljednjeg EUR (REQ-SW-1574).
const PONUDE = [
  { kljuc: 'prosvjeta', funkcija: 'planEducationOffer' },
  { kljuc: 'industrija', funkcija: 'planIndustryOffer' }
];

// Periodi rasta iz analize (poglavlje 8) i decenije poslije početka.
const PERIODI = [[1950, 1954], [1954, 1960], [1960, 1968], [1968, 1978], [1978, 1988], [1950, 1960], [1960, 1970], [1970, 1980], [1980, 1990]];
const GODINE_EUR = [1950, 1960, 1970, 1980, 1988];

// Godine u kojima alat grane.mjs mjeri vrijednost sljedećeg nivoa svake grane (REQ-SW-1702).
const GODINE_GRANA = [1955, 1970, 1985];

export { GODINE_EUR, GODINE_GRANA, IZVORI_PRIHODA, PERIODI, PONUDE, TEHNOLOGIJA, VRSTE_MJESTA };
