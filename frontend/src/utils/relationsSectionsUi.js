// Odjeljci dosijea države i stare adrese kartica Odnosa (REQ-SW-1364). Čiste funkcije.
const PANEL_ROUTES = Object.freeze({
  treaties: { filter: 'treaties', section: 'treaties' },
  embassies: { filter: 'embassies', section: 'embassy' },
  kin: { filter: 'kin', section: 'kin' }
});
// Filter otvara odjeljak o kojem govori; ostali filteri ne diraju otvoreni odjeljak.
const SECTION_BY_FILTER = Object.freeze({ awaiting: 'relation', treaties: 'treaties', embassies: 'embassy', kin: 'kin' });

function buildDossierSections(row, { canAct = false, historyCount = 0 } = {}) {
  const embassies = Number(Boolean(row.embassy)) + Number(Boolean(row.hostedEmbassy));
  return [
    { key: 'relation', label: 'Odnos', badge: row.awaitingCount || null, hint: row.awaitingCount ? 'Broj predmeta koji čekaju odgovor' : undefined },
    { key: 'treaties', label: 'Sporazumi', badge: row.treaties.length || null, hint: 'Važeći i mogući sporazumi' },
    { key: 'embassy', label: 'Ambasada', badge: embassies || null, hint: 'Naša ambasada u toj državi i njihova kod nas' },
    canAct ? { key: 'kin', label: 'Sunarodnici', hint: 'Naša nacija u toj državi: vlada u egzilu, ustanak i rast nacije' } : null,
    { key: 'history', label: 'Istorija', badge: historyCount || null, hint: 'Događaji i završeni predmeti' }
  ].filter(Boolean);
}

// Adresa Odnosa u Komandnom stolu. Kartice Sporazumi, Ambasade i Sunarodnici više ne postoje: `?panel=` tih kartica
// otvara registar sa filterom, a `?from=` ambasadu te države kod nas. `canonical` su parametri koji to zamjenjuju
// pri prvoj izmjeni, da stara adresa ne vraća filter koji je igrač promijenio.
function resolveDeskAddress({ panel, rawPanel, rawFilter, section, selectedId, from }, canAct) {
  const route = rawPanel ? PANEL_ROUTES[rawPanel] : null;
  const fromEmbassy = Boolean(from) && (!rawPanel || rawPanel === 'embassies');
  const wantsKin = [rawFilter, section, rawPanel].includes('kin') && !canAct;
  let filter = rawFilter ?? (fromEmbassy ? 'all' : route?.filter) ?? 'all';
  let current = section ?? (fromEmbassy ? 'embassy' : route?.section) ?? 'relation';
  // Podatke o sunarodnicima dobija samo onaj ko vodi državu.
  if (wantsKin && filter === 'kin') filter = 'all';
  if (wantsKin && current === 'kin') current = 'relation';
  const isLegacy = Boolean(route) || fromEmbassy;
  const picked = selectedId ?? (fromEmbassy ? from : null);
  return {
    panel: isLegacy ? 'states' : panel,
    filter,
    section: current,
    selectedId: picked,
    hostedSenderId: fromEmbassy ? Number(from) : null,
    canonical: isLegacy ? {
      panel: null, from: null, with: picked,
      filter: filter === 'all' ? null : filter,
      section: current === 'relation' ? null : current
    } : {}
  };
}

function filterChanges(key) {
  const section = SECTION_BY_FILTER[key];
  return { filter: key === 'all' ? null : key, ...(section ? { section: section === 'relation' ? null : section } : {}) };
}

const EMPTY_FILTERS = Object.freeze({
  treaties: { title: 'Nema važećih sporazuma', message: 'Prikaži sve države, izaberi jednu i u odjeljku Sporazumi pošalji ponudu.' },
  embassies: { title: 'Nema ambasada', message: 'Prikaži sve države, izaberi jednu i u odjeljku Ambasada izgradi prvu.' },
  kin: { title: 'Nema sunarodnika u drugim državama', message: 'Udio svoje nacije u tuđem gradu podižeš iz odjeljka Sunarodnici bilo koje države.' },
  awaiting: { title: 'Ništa ne čeka odgovor', message: 'Novu ponudu šalješ iz dosijea države.' }
});

function describeEmptyFilter(filter, query) {
  return (!query && EMPTY_FILTERS[filter]) || { title: 'Nema država za ovaj izbor' };
}

const isUntouched = (row) => !row.treaties.length && !row.embassy && !row.hostedEmbassy && !row.awaitingCount && !row.sentCount
  && !row.atWar && !row.atWarThroughConfederation && !row.isWarPartner && !row.hasCasusBelli;

// Prazna partija: dok nema nijednog sporazuma, ambasade, ponude ni rata, dosije kaže šta se može prvo uraditi.
function buildFirstSteps(rows) {
  if (!rows.length || !rows.every(isUntouched)) return [];
  const partners = rows.filter((row) => !row.confederationLink)
    .sort((a, b) => Number(Boolean(b.isNeighbor)) - Number(Boolean(a.isNeighbor)) || b.value - a.value || a.name.localeCompare(b.name));
  const embassyHost = partners.find((row) => !row.embassyBlocker);
  const kinHost = rows.filter((row) => row.kin?.population > 0).sort((a, b) => b.kin.population - a.kin.population)[0];
  return [
    partners[0] && {
      key: 'treaty', stateId: partners[0].stateId, label: `Ponudi sporazum: ${partners[0].name}`,
      text: partners[0].isNeighbor ? 'Susjed sa kojim imaš najbolji odnos.' : 'Država sa kojom imaš najbolji odnos.'
    },
    embassyHost && {
      key: 'embassy', stateId: embassyHost.stateId, label: `Otvori ambasadu: ${embassyHost.name}`,
      text: 'Diplomate svakog poteza popravljaju odnos.'
    },
    kinHost && {
      key: 'kin', stateId: kinHost.stateId, label: `Pogledaj sunarodnike: ${kinHost.name}`,
      text: 'Država u kojoj živi najviše pripadnika tvoje nacije.'
    }
  ].filter(Boolean);
}

export { buildDossierSections, buildFirstSteps, describeEmptyFilter, filterChanges, resolveDeskAddress };
