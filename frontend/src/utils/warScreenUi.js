import { resolveHeadquartersReturn } from './headquartersReturnUi.js';
import { resolveMapReturnPath } from './mapReturnContext.js';
import { resolveDirectoryReturnPath, RETURN_PARAM, withReturnPath } from './cityReturnPath.js';
import { resolveArmyBattleReturn } from './warDeskUi.js';
import { formatPoints, formatTerritory, formatWarDate, formatWarDuration } from './simulationWarsUi.js';

// Ratovi, bitke i pregovori u varijanti Štab (REQ-SW-958): naslov spiska, putanja "Ratovi i bitke › rat › bitka",
// povratak na mapu (?from=, #456), status rata i bitke kao tekst uz boju i sažete činjenice zaglavlja.
// Pravila obračuna, mira i bitaka su na serveru; ovdje je samo prikaz.

function resolveWarListHeading({ mineOnly = false } = {}) {
  return mineOnly
    ? { title: 'Moji ratovi', description: 'Ratovi u kojima učestvuju tvoje države. Ostale vidiš pod „Svi“.' }
    : { title: 'Ratovi i bitke', description: 'Bitke nastaju kada se jedinice zaraćenih strana sretnu na mapi. Otvori rat da pratiš bitke i pregovaraš o miru.' };
}

// Prazan filter: tekst po statusu i razlogu (pretraga, moji ratovi, nema uslova za rat).
function describeEmptyWarList({ activeTab, searchTerm = '', mineOnly = false, canCreateWar = false, createLabel = 'Kreiraj rat' } = {}) {
  const title = { active: 'Nema aktivnih ratova', peace: 'Nema pregovora o miru u toku', completed: 'Nema završenih ratova' }[activeTab] ?? 'Nema ratova';
  if (searchTerm.trim()) return { title, message: 'Nijedan rat ne odgovara pretrazi. Promijeni pojam pretrage.' };
  if (mineOnly) return { title, message: 'Tvoje države ovdje nemaju ratova. Ostale ratove vidiš pod „Svi“.' };
  if (activeTab === 'peace') return { title, message: 'Ponudu mira otvara dugme „Ponudi mir“ u detalju aktivnog rata.' };
  if (activeTab === 'completed') return { title, message: 'Završeni ratovi i potpisani mirovi pojaviće se ovdje.' };
  return { title, message: canCreateWar ? `Novi rat počinje dugmetom „${createLabel}“.` : 'Za rat su potrebne najmanje dvije države ili konfederacije.' };
}

// Status rata kao tekst uz boju: aktivan, primirje do datuma ili završen sa razlogom.
function describeWarStatus(war) {
  if (war?.status !== 'active') {
    return { label: 'Završen', tone: 'neutral', hint: war?.completionReasonLabel ?? null };
  }
  const ceasefire = war.activeCeasefire;
  if (ceasefire) {
    return { label: `Primirje do ${formatWarDate(ceasefire.ceasefireUntilYear, ceasefire.ceasefireUntilMonth)}`, tone: 'gold', hint: ceasefire.name ?? null };
  }
  return { label: 'Aktivan', tone: 'red', hint: null };
}

function describeBattleStatus(battle) {
  if (battle?.status === 'active') return { label: 'U toku', tone: 'red', hint: 'krug se igra pri sljedećem potezu' };
  return { label: 'Završena', tone: 'neutral', hint: [battle?.outcomeLabel, battle?.completionReasonLabel].filter(Boolean).join(' · ') || null };
}

// Izvor (mapa ili registar) ide s rata na bitku i nazad.
function carryMapReturn(href, searchParams) {
  return withReturnPath(href, searchParams?.get?.(RETURN_PARAM));
}

function resolveWarMapLink(searchParams, simulationId) {
  const back = searchParams ? resolveMapReturnPath(searchParams, simulationId) : null;
  if (back) return { to: back, label: 'Nazad na mapu' };
  return resolveArmyBattleReturn(searchParams, simulationId) ?? { to: `/simulations/${simulationId}/map`, label: 'Otvori mapu' };
}

// Putanja: spisak ratova › rat › bitka; zadnja karika je trenutni ekran (bez linka).
function buildWarCrumbs(simulationId, war, battle = null, searchParams = null, desk = false) {
  const from = searchParams && resolveDirectoryReturnPath(searchParams, simulationId, 'wars');
  const home = resolveHeadquartersReturn(searchParams, simulationId);
  const crumbs = [{ key: 'wars', label: home ? 'Središte' : 'Ratovi i bitke', to: home ?? from ?? `/simulations/${simulationId}/wars` }];
  if (!war) return crumbs;
  const warPath = `/simulations/${simulationId}/wars/${war.id}`;
  const warHref = !desk ? warPath : battle?.status === 'completed'
    ? `${warPath}?tab=reports&report=battles` : `${warPath}?tab=battles`;
  crumbs.push({ key: 'war', label: war.name, to: battle ? carryMapReturn(warHref, searchParams) : null });
  if (battle) crumbs.push({ key: 'battle', label: battle.name, to: null });
  return crumbs;
}

// Teritorija aktivnog rata je razlika onoga što strane drže na mapi (REQ-SW-1451).
// Činjenice zaglavlja rata: početak, trajanje, vodi, bitke, gubici strana i teritorija (ranije dva reda pločica).
function buildWarHeadFacts({ war, sides, activeBattles = [], completedBattles = [] }) {
  const loss = (side) => `${side?.losses?.quantity ?? 0} kom.`;
  const facts = [
    { key: 'start', label: 'Početak', value: formatWarDate(war.startYear, war.startMonth) },
    war.status === 'completed'
      ? { key: 'end', label: 'Završetak', value: formatWarDate(war.endYear, war.endMonth) }
      : { key: 'duration', label: 'Trajanje', value: formatWarDuration(war.durationMonths) },
    { key: 'leader', label: 'Vodi', value: war.leadingSideName ?? 'Neriješeno' },
    { key: 'battles', label: 'Bitke', value: `${activeBattles.length} u toku`, hint: `${completedBattles.length} završenih`, tone: activeBattles.length ? 'red' : null },
    { key: 'loss-a', label: `Gubici · ${war.sideAName}`, value: loss(sides?.A), hint: `${formatPoints(sides?.A?.losses?.points)} poena` },
    { key: 'loss-b', label: `Gubici · ${war.sideBName}`, value: loss(sides?.B), hint: `${formatPoints(sides?.B?.losses?.points)} poena` },
    { key: 'territory', label: `Teritorija: ${war.sideAName}`, value: formatTerritory(war.heldTerritory ? war.heldTerritory.A - war.heldTerritory.B : war.netTerritoryForSideA) }
  ];
  return facts;
}

export {
  buildWarCrumbs, buildWarHeadFacts, carryMapReturn, describeBattleStatus, describeEmptyWarList, describeWarStatus,
  resolveWarListHeading, resolveWarMapLink
};
