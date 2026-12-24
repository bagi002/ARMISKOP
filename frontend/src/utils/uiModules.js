// Izbor prikaza po modulu (REQ-SW-1285): Komandni sto je jedini stil igre i važi čim ekran pređe na njega.
// Povratak na postojeći prikaz je razvojni prekidač na /dev/ui: pamti se u ovom pregledaču, a adresa, podaci i
// partija se ne mijenjaju.
const UI_MODULES_STORAGE_KEY = 'armiskop.uiModules';
const CLASSIC_VIEW = 'postojeci';
const KOMANDA_VIEW = 'komanda';
const UI_MODULES = Object.freeze([
  Object.freeze({ key: 'map', label: 'Mapa', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'headquarters', label: 'Središte', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'state', label: 'Država · Pregled i Teritorija', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'economy', label: 'Država · Ekonomija', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'market', label: 'Vojska · Nabavka', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'wars', label: 'Vojska · Ratovi i bitke', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'armies', label: 'Vojska · Vojske', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'government', label: 'Država · Vlada', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'defense', label: 'Vojska · Odbrana', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'relations', label: 'Odnosi', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'entry', label: 'Ulaz · Nova igra, Biblioteka i Čekaonica', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'mapEditor', label: 'Ulaz · Editor mapa', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'chronicle', label: 'Svijet · Hronika', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'statistics', label: 'Svijet · Statistika', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'un', label: 'Svijet · UN', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'worldDirectories', label: 'Svijet · Registri', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'companies', label: 'Svijet · Kompanije', defaultView: KOMANDA_VIEW }),
  Object.freeze({ key: 'worldDiplomacy', label: 'Svijet · Odnosi i sporazumi', defaultView: KOMANDA_VIEW })
]);

let choices = {};
const listeners = new Set();

function findModule(key) {
  return UI_MODULES.find((module) => module.key === key) ?? null;
}

function normalizeChoices(value) {
  const source = value && typeof value === 'object' ? value : {};
  return Object.fromEntries(UI_MODULES
    .filter(({ key }) => source[key] === CLASSIC_VIEW || source[key] === KOMANDA_VIEW)
    .map(({ key }) => [key, source[key]]));
}

function installUiModules() {
  try {
    choices = normalizeChoices(JSON.parse(globalThis.localStorage?.getItem(UI_MODULES_STORAGE_KEY) ?? '{}'));
  } catch {
    choices = {};
  }
}

// Nepoznat modul uvijek ostaje na postojećem prikazu.
function getModuleView(key) {
  return choices[key] ?? findModule(key)?.defaultView ?? CLASSIC_VIEW;
}

function setModuleView(key, view) {
  if (!findModule(key)) return CLASSIC_VIEW;
  choices = { ...choices, [key]: view === KOMANDA_VIEW ? KOMANDA_VIEW : CLASSIC_VIEW };
  try {
    globalThis.localStorage?.setItem(UI_MODULES_STORAGE_KEY, JSON.stringify(choices));
  } catch {
    // Izbor važi i bez pamćenja ako localStorage nije dostupan.
  }
  listeners.forEach((listener) => listener());
  return choices[key];
}

function toggleModuleView(key) {
  return setModuleView(key, getModuleView(key) === KOMANDA_VIEW ? CLASSIC_VIEW : KOMANDA_VIEW);
}

function subscribeUiModules(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export {
  CLASSIC_VIEW, KOMANDA_VIEW, UI_MODULES, UI_MODULES_STORAGE_KEY,
  getModuleView, installUiModules, setModuleView, subscribeUiModules, toggleModuleView
};
