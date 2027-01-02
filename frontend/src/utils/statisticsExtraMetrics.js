import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber.js';
import { formatCompactMoney, formatGdpShare } from './militarySpendingUi.js';

// Dodatni pokazatelji drzave (REQ-SW-510) i grupe pokazatelja za Pregled i grafikon drzava.
const METRIC_GROUPS = [
  { key: 'all', label: 'Svi' },
  { key: 'society', label: 'Država i društvo' },
  { key: 'economy', label: 'Ekonomija' },
  { key: 'military', label: 'Vojska' }
];

const formatPercentValue = (value) => `${(Math.round(Number(value) * 10) / 10).toLocaleString('sr-RS')}%`;
const LATER_NOTE = ' Potezi prije uvođenja ovog pokazatelja nemaju vrijednost.';
// Izdvajanja za vojsku (REQ-SW-1294): svaki potez nosi zbir svojih posljednjih 12 mjeseci.
const SPENDING_NOTE = 'Vojni rashodi su nabavka, kupovina i modernizacija naoružanja, održavanje, plate vojnika i vazduhoplovne baze. '
  + 'Potez bez punih 12 mjeseci evidencije prihoda i rashoda nema vrijednost.';

const EXTRA_STATE_METRICS = [
  {
    key: 'expenses',
    group: 'economy',
    label: 'Rashodi po potezu',
    unit: 'EUR',
    format: (value) => formatRoundedCurrency(value),
    note: 'Svi rashodi države u potezu: plate, održavanje, nabavka, ulaganja ministara, obaveze.'
  },
  {
    key: 'balance',
    group: 'economy',
    label: 'Saldo poteza',
    unit: 'EUR',
    format: (value) => formatRoundedCurrency(value),
    note: 'Prihod po potezu minus rashodi po potezu. Negativan saldo znači da država troši iz kase.'
  },
  {
    key: 'unemploymentPercent',
    group: 'economy',
    label: 'Nezaposlenost',
    lowerIsBetter: true,
    unit: '% stanovnika',
    format: formatPercentValue,
    note: `Udio stanovnika gradova bez posla u fabrikama (konfederacija: sve članice). Manje je bolje.${LATER_NOTE}`
  },
  {
    key: 'factoryCount',
    group: 'economy',
    label: 'Fabrike',
    unit: 'fabrika',
    format: (value) => formatRoundedNumber(value),
    note: `Broj fabrika u gradovima države.${LATER_NOTE}`
  },
  {
    key: 'developmentCompanyCount',
    group: 'economy',
    label: 'Razvojne kompanije',
    unit: 'kompanija',
    format: (value) => formatRoundedNumber(value),
    note: `Broj razvojnih kompanija u gradovima države (konfederacija: sve članice).${LATER_NOTE}`
  },
  {
    key: 'developmentIncome',
    group: 'economy',
    label: 'Prihod razvojnih kompanija',
    unit: 'EUR',
    format: (value) => formatRoundedCurrency(value),
    note: 'Prihod svih razvojnih kompanija države u potezu; kod konfederacije je prikazan kod članica. To nisu proizvođači oružja.'
  },
  {
    key: 'scienceSpending',
    group: 'economy',
    label: 'Trošak naučnih centara',
    unit: 'EUR',
    lowerIsBetter: true,
    format: (value) => formatRoundedCurrency(value),
    note: 'Gradnja, čuvanje nivoa i oprema istraživača u potezu.'
  },
  {
    key: 'technologyLevels',
    group: 'society',
    label: 'Tehnologija (zbir nivoa)',
    unit: 'nivoa',
    format: (value) => formatRoundedNumber(value),
    note: `Zbir nivoa svih grana. Članice konfederacije imaju zajedničku tehnologiju.${LATER_NOTE}`
  },
  {
    key: 'engineerCount',
    group: 'society',
    label: 'Inženjeri',
    unit: 'inženjera',
    format: (value) => formatRoundedNumber(value),
    note: `Svi inženjeri koji žive i rade u državi, i bez posla (konfederacija: sve članice).${LATER_NOTE}`
  },
  {
    key: 'scienceCenterCount',
    group: 'society',
    label: 'Naučni centri',
    unit: 'centara',
    format: (value) => formatRoundedNumber(value),
    note: `Broj naučnih centara u gradovima države.${LATER_NOTE}`
  },
  {
    key: 'universityCount',
    group: 'society',
    label: 'Univerziteti',
    unit: 'univerziteta',
    format: (value) => formatRoundedNumber(value),
    note: `Broj univerziteta u gradovima države.${LATER_NOTE}`
  },
  {
    key: 'infrastructureAvg',
    group: 'society',
    label: 'Infrastruktura',
    unit: 'prosječan nivo',
    format: (value) => (Math.round(Number(value) * 10) / 10).toLocaleString('sr-RS'),
    note: `Prosječan nivo infrastrukture gradova, ponderisan brojem stanovnika.${LATER_NOTE}`
  },
  {
    key: 'soldiers',
    group: 'military',
    label: 'Vojnici',
    unit: 'vojnika',
    format: (value) => formatRoundedNumber(value),
    note: `Vojnici u jedinicama svih vojski države (čovjek sa puškom), i u rezervnom sastavu.${LATER_NOTE}`
  },
  {
    key: 'militaryGdpShare',
    group: 'military',
    label: 'Izdvajanja za vojsku (% BDP-a)',
    unit: '% BDP-a',
    format: formatGdpShare,
    note: `Izdvajanja za vojsku u 12 mjeseci do kraja poteza podijeljena BDP-om (bruto prihodom; konfederacija: svih članica) u istih 12 mjeseci. ${SPENDING_NOTE}`
  },
  {
    key: 'militarySpendingYear',
    group: 'military',
    label: 'Izdvajanja za vojsku (12 mjeseci)',
    unit: 'EUR za 12 mjeseci',
    format: formatCompactMoney,
    note: `Zbir vojnih rashoda u 12 mjeseci do kraja poteza. ${SPENDING_NOTE}`
  }
];

function metricsOfGroup(metrics, groupKey) {
  return groupKey === 'all' ? metrics : metrics.filter((metric) => metric.group === groupKey);
}

export { EXTRA_STATE_METRICS, METRIC_GROUPS, metricsOfGroup };
