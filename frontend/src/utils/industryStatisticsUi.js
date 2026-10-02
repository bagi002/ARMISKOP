import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber';
import { paletteColor } from './statisticsUi';

// Pokazatelji statistike marketa i kompanija (REQ-SW-182).
const SNAPSHOT_NOTE = 'Stanje na kraju poteza; potezi pre uvodjenja snimka industrije nemaju vrednost.';
const ROLLING_NOTE = 'Racuna se za poslednja 4 poteza, da jedna velika porudzbina ne bi zamaglila sliku.';

const formatUnits = (value) => `${formatRoundedNumber(value)} kom`;
const formatPercent = (value) => `${(Number(value ?? 0) * 100).toFixed(1)}%`;
const formatIndex = (value) => Number(value ?? 0).toFixed(2);

const MARKET_METRICS = [
  { key: 'orderUnits', label: 'Porudzbine (kom)', format: formatUnits, note: 'Komadi ugovoreni u potezu.' },
  { key: 'orderValue', label: 'Vrednost porudzbina', format: formatRoundedCurrency, note: 'Vrednost ugovora potpisanih u potezu.' },
  { key: 'avgOrderPrice', label: 'Ugovorena cena / kom', format: formatRoundedCurrency, note: 'Vrednost porudzbina / komadi; potez bez porudzbina nema vrednost. Nema zbira jer se kategorije ne porede po ceni.' },
  { key: 'deliveredUnits', label: 'Isporuceno (kom)', format: formatUnits, note: 'Komadi predati vojskama u potezu.' },
  { key: 'cancelledUnits', label: 'Otkazano (kom)', format: formatUnits, note: 'Nepredati komadi otkazanih ugovora.' },
  { key: 'avgPrice', label: 'Prosecna cena ponude', format: formatRoundedCurrency, note: `Prosek cena dostupnih ponuda. ${SNAPSHOT_NOTE}` },
  { key: 'minPrice', label: 'Najniza cena ponude', format: formatRoundedCurrency, note: SNAPSHOT_NOTE },
  { key: 'offerCount', label: 'Broj ponuda', format: formatRoundedNumber, note: SNAPSHOT_NOTE },
  { key: 'stockUnits', label: 'Zaliha na stanju', format: formatUnits, note: `Slobodna zaliha dostupnih ponuda. ${SNAPSHOT_NOTE}` },
  { key: 'capacityUnits', label: 'Kapacitet (kom/potez)', format: formatUnits, note: SNAPSHOT_NOTE },
  { key: 'backlogUnits', label: 'Zaostale narudzbine', format: formatUnits, note: `Ugovoreni a jos neproizvedeni komadi. ${SNAPSHOT_NOTE}` },
  { key: 'hhi', label: 'Koncentracija (HHI)', format: formatIndex, note: `Zbir kvadrata udela firmi u porudzbinama: 1 = jedna firma drzi sve. ${ROLLING_NOTE}` }
];

const COMPANY_METRICS = [
  { key: 'cash', label: 'Novac', format: formatRoundedCurrency, note: 'Novac na kraju poteza iz knjige firme (i za poteze pre snimka).' },
  { key: 'revenue', label: 'Prihod', format: formatRoundedCurrency, note: 'Naplacena prodaja u potezu.' },
  { key: 'expenses', label: 'Rashodi', format: formatRoundedCurrency, note: 'Proizvodnja, odrzavanje, skladiste, kamate, penali i ostali troskovi poteza.' },
  { key: 'netFlow', label: 'Neto tok', format: formatRoundedCurrency, note: 'Svi poslovni prilivi i odlivi poteza, bez kredita i GM korekcija.' },
  { key: 'orderValue', label: 'Ugovoreno', format: formatRoundedCurrency, note: 'Vrednost ugovora potpisanih u potezu.' },
  { key: 'orderUnits', label: 'Ugovoreno (kom)', format: formatUnits },
  { key: 'deliveredUnits', label: 'Isporuceno (kom)', format: formatUnits },
  { key: 'marketShare', label: 'Udeo na trzistu', format: formatPercent, note: `Udeo u vrednosti svih porudzbina. ${ROLLING_NOTE}` },
  { key: 'stockUnits', label: 'Zaliha (kom)', format: formatUnits, note: SNAPSHOT_NOTE },
  { key: 'stockValue', label: 'Vrednost zalihe', format: formatRoundedCurrency, note: `Po trosku proizvodnje. ${SNAPSHOT_NOTE}` },
  { key: 'backlogUnits', label: 'Zaostale narudzbine', format: formatUnits, note: SNAPSHOT_NOTE },
  { key: 'capacityUnits', label: 'Kapacitet (kom/potez)', format: formatUnits, note: SNAPSHOT_NOTE },
  { key: 'openContracts', label: 'Otvoreni ugovori', format: formatRoundedNumber, note: SNAPSHOT_NOTE },
  { key: 'onTimeRate', label: 'Isporuke na vreme', format: formatPercent, note: `Udeo serija predatih bez kasnjenja u poslednjih 12 poteza. ${SNAPSHOT_NOTE}` },
  { key: 'creditDrawn', label: 'Kredit', format: formatRoundedCurrency, note: 'Povuceni kredit na kraju poteza iz knjige firme.' }
];

function colorItems(items) {
  return items.map((item, index) => ({ ...item, id: item.id ?? item.key, color: paletteColor(index) }));
}

function lastValue(series, key) {
  const point = [...series].reverse().find((entry) => entry[key] !== null && entry[key] !== undefined);
  return point ? Number(point[key]) : null;
}

function sumLast(series, key, count = 4) {
  return series.slice(-count).reduce((sum, point) => sum + Number(point[key] ?? 0), 0);
}

export { COMPANY_METRICS, MARKET_METRICS, colorItems, formatIndex, formatPercent, formatUnits, lastValue, sumLast };
