import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber.js';

// Dodatni pokazatelji drzave (REQ-SW-510) i grupe pokazatelja za Pregled i grafikon drzava.
const METRIC_GROUPS = [
  { key: 'all', label: 'Svi' },
  { key: 'society', label: 'Drzava i drustvo' },
  { key: 'economy', label: 'Ekonomija' },
  { key: 'military', label: 'Vojska' }
];

const formatPercentValue = (value) => `${(Math.round(Number(value) * 10) / 10).toLocaleString('sr-RS')}%`;
const LATER_NOTE = ' Potezi pre uvodjenja ovog pokazatelja nemaju vrednost.';

const EXTRA_STATE_METRICS = [
  {
    key: 'expenses',
    group: 'economy',
    label: 'Rashodi po potezu',
    format: (value) => formatRoundedCurrency(value),
    note: 'Svi rashodi drzave u potezu: plate, odrzavanje, nabavka, ulaganja ministara, obaveze.'
  },
  {
    key: 'balance',
    group: 'economy',
    label: 'Saldo poteza',
    format: (value) => formatRoundedCurrency(value),
    note: 'Prihod po potezu minus rashodi po potezu. Negativan saldo znaci da drzava trosi iz kase.'
  },
  {
    key: 'unemploymentPercent',
    group: 'economy',
    label: 'Nezaposlenost',
    lowerIsBetter: true,
    format: formatPercentValue,
    note: `Udio stanovnika gradova bez posla u fabrikama (konfederacija: sve clanice). Manje je bolje.${LATER_NOTE}`
  },
  {
    key: 'factoryCount',
    group: 'economy',
    label: 'Fabrike',
    format: (value) => formatRoundedNumber(value),
    note: `Broj fabrika u gradovima drzave.${LATER_NOTE}`
  },
  {
    key: 'universityCount',
    group: 'society',
    label: 'Univerziteti',
    format: (value) => formatRoundedNumber(value),
    note: `Broj univerziteta u gradovima drzave.${LATER_NOTE}`
  },
  {
    key: 'infrastructureAvg',
    group: 'society',
    label: 'Infrastruktura',
    format: (value) => (Math.round(Number(value) * 10) / 10).toLocaleString('sr-RS'),
    note: `Prosjecan nivo infrastrukture gradova, ponderisan brojem stanovnika.${LATER_NOTE}`
  },
  {
    key: 'soldiers',
    group: 'military',
    label: 'Vojnici',
    format: (value) => formatRoundedNumber(value),
    note: `Vojnici u jedinicama svih vojski drzave (covjek sa puskom), i u rezervnom sastavu.${LATER_NOTE}`
  }
];

function metricsOfGroup(metrics, groupKey) {
  return groupKey === 'all' ? metrics : metrics.filter((metric) => metric.group === groupKey);
}

export { EXTRA_STATE_METRICS, METRIC_GROUPS, metricsOfGroup };
