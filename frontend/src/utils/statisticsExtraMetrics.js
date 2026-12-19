import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber.js';

// Dodatni pokazatelji drzave (REQ-SW-510) i grupe pokazatelja za Pregled i grafikon drzava.
const METRIC_GROUPS = [
  { key: 'all', label: 'Svi' },
  { key: 'society', label: 'Država i društvo' },
  { key: 'economy', label: 'Ekonomija' },
  { key: 'military', label: 'Vojska' }
];

const formatPercentValue = (value) => `${(Math.round(Number(value) * 10) / 10).toLocaleString('sr-RS')}%`;
const LATER_NOTE = ' Potezi prije uvođenja ovog pokazatelja nemaju vrijednost.';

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
  }
];

function metricsOfGroup(metrics, groupKey) {
  return groupKey === 'all' ? metrics : metrics.filter((metric) => metric.group === groupKey);
}

export { EXTRA_STATE_METRICS, METRIC_GROUPS, metricsOfGroup };
