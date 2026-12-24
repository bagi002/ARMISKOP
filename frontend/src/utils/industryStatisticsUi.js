import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber';
import { paletteColor } from './statisticsUi';

// Pokazatelji statistike marketa i kompanija (REQ-SW-182).
const SNAPSHOT_NOTE = 'Stanje na kraju poteza; potezi prije uvođenja snimka industrije nemaju vrijednost.';
const ROLLING_NOTE = 'Računa se za posljednja 4 poteza, da jedna velika porudžbina ne bi zamaglila sliku.';

const formatUnits = (value) => `${formatRoundedNumber(value)} kom`;
const formatPercent = (value) => `${(Number(value ?? 0) * 100).toFixed(1)}%`;
const formatIndex = (value) => Number(value ?? 0).toFixed(2);

const MARKET_METRICS = [
  { key: 'orderUnits', label: 'Porudžbine (kom)', format: formatUnits, note: 'Komadi ugovoreni u potezu.' },
  { key: 'orderValue', label: 'Vrijednost porudžbina', format: formatRoundedCurrency, note: 'Vrijednost ugovora potpisanih u potezu.' },
  { key: 'avgOrderPrice', label: 'Ugovorena cijena / kom', format: formatRoundedCurrency, note: 'Vrijednost porudžbina / komadi; potez bez porudžbina nema vrijednost. Nema zbira jer se kategorije ne porede po cijeni.' },
  { key: 'deliveredUnits', label: 'Isporučeno (kom)', format: formatUnits, note: 'Komadi predati vojskama u potezu.' },
  { key: 'cancelledUnits', label: 'Otkazano (kom)', format: formatUnits, note: 'Nepredati komadi otkazanih ugovora.' },
  { key: 'avgPrice', label: 'Prosječna cijena ponude', format: formatRoundedCurrency, note: `Prosjek cijena dostupnih ponuda. ${SNAPSHOT_NOTE}` },
  { key: 'minPrice', label: 'Najniža cijena ponude', format: formatRoundedCurrency, note: SNAPSHOT_NOTE },
  { key: 'offerCount', label: 'Broj ponuda', format: formatRoundedNumber, note: SNAPSHOT_NOTE },
  { key: 'stockUnits', label: 'Zaliha na stanju', format: formatUnits, note: `Slobodna zaliha dostupnih ponuda. ${SNAPSHOT_NOTE}` },
  { key: 'capacityUnits', label: 'Kapacitet (kom/potez)', format: formatUnits, note: SNAPSHOT_NOTE },
  { key: 'backlogUnits', label: 'Zaostale narudžbine', format: formatUnits, note: `Ugovoreni a još neproizvedeni komadi. ${SNAPSHOT_NOTE}` },
  { key: 'hhi', label: 'Koncentracija (HHI)', format: formatIndex, note: `Zbir kvadrata udjela firmi u porudžbinama: 1 = jedna firma drži sve. ${ROLLING_NOTE}` }
];

const COMPANY_METRICS = [
  { key: 'cash', label: 'Novac', format: formatRoundedCurrency, note: 'Novac na kraju poteza iz knjige firme (i za poteze prije snimka).' },
  { key: 'revenue', label: 'Prihod', format: formatRoundedCurrency, note: 'Naplaćena prodaja u potezu.' },
  { key: 'expenses', label: 'Rashodi', format: formatRoundedCurrency, note: 'Proizvodnja, održavanje, skladište, kamate, penali i ostali troškovi poteza.' },
  { key: 'netFlow', label: 'Neto tok', format: formatRoundedCurrency, note: 'Svi poslovni prilivi i odlivi poteza, bez kredita i GM korekcija.' },
  { key: 'orderValue', label: 'Ugovoreno', format: formatRoundedCurrency, note: 'Vrijednost ugovora potpisanih u potezu.' },
  { key: 'orderUnits', label: 'Ugovoreno (kom)', format: formatUnits },
  { key: 'deliveredUnits', label: 'Isporučeno (kom)', format: formatUnits },
  { key: 'marketShare', label: 'Udio na tržištu', format: formatPercent, note: `Udio u vrijednosti svih porudžbina. ${ROLLING_NOTE}` },
  { key: 'stockUnits', label: 'Zaliha (kom)', format: formatUnits, note: SNAPSHOT_NOTE },
  { key: 'stockValue', label: 'Vrijednost zalihe', format: formatRoundedCurrency, note: `Po trošku proizvodnje. ${SNAPSHOT_NOTE}` },
  { key: 'backlogUnits', label: 'Zaostale narudžbine', format: formatUnits, note: SNAPSHOT_NOTE },
  { key: 'capacityUnits', label: 'Kapacitet (kom/potez)', format: formatUnits, note: SNAPSHOT_NOTE },
  { key: 'openContracts', label: 'Otvoreni ugovori', format: formatRoundedNumber, note: SNAPSHOT_NOTE },
  { key: 'onTimeRate', label: 'Isporuke na vrijeme', format: formatPercent, note: `Udio serija predatih bez kašnjenja u posljednjih 12 poteza. ${SNAPSHOT_NOTE}` },
  { key: 'creditDrawn', label: 'Kredit', format: formatRoundedCurrency, note: 'Povučeni kredit na kraju poteza iz knjige firme.' }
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
