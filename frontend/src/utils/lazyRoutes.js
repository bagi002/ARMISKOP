import { lazy } from 'react';

// Podjela koda po ekranima (REQ-SW-1404, #925): početni ekran ostaje odmah učitan, a ostali ekrani stižu po potrebi.
const loadCreateSimulationPage = () => import('../pages/CreateSimulationPage');
const loadMapEditorPage = () => import('../pages/MapEditorPage');
const loadUiKitPage = () => import('../pages/UiKitPage');
const loadSimulationHomePage = () => import('../pages/SimulationHomePage');
const loadSimulationStatesPage = () => import('../pages/SimulationStatesPage');
const loadSimulationMapPage = () => import('../pages/SimulationMapPage');
const loadSimulationCitiesPage = () => import('../pages/SimulationCitiesPage');
const loadSimulationFactoriesPage = () => import('../pages/SimulationFactoriesPage');
const loadSimulationEngineersPage = () => import('../pages/SimulationEngineersPage');
const loadSimulationDevelopmentCompaniesPage = () => import('../pages/SimulationDevelopmentCompaniesPage');
const loadSimulationUniversitiesPage = () => import('../pages/SimulationUniversitiesPage');
const loadSimulationStatisticsPage = () => import('../pages/SimulationStatisticsPage');
const loadSimulationChroniclePage = () => import('../pages/SimulationChroniclePage');
const loadSimulationCityPage = () => import('../pages/SimulationCityPage');
const loadSimulationStatePage = () => import('../pages/SimulationStatePage');
const loadSimulationMarketPage = () => import('../pages/SimulationMarketPage');
const loadSimulationCompaniesPage = () => import('../pages/SimulationCompaniesPage');
const loadSimulationArmiesPage = () => import('../pages/SimulationArmiesPage');
const loadSimulationArmyDetailsPage = () => import('../pages/SimulationArmyDetailsPage');
const loadSimulationUnPage = () => import('../pages/SimulationUnPage');
const loadSimulationDiplomacyPage = () => import('../pages/SimulationDiplomacyPage');
const loadSimulationWarsPage = () => import('../pages/SimulationWarsPage');
const loadSimulationWarDetailPage = () => import('../pages/SimulationWarDetailPage');
const loadSimulationBattleDetailPage = () => import('../pages/SimulationBattleDetailPage');

const CreateSimulationPage = lazy(loadCreateSimulationPage);
const MapEditorPage = lazy(loadMapEditorPage);
const UiKitPage = lazy(loadUiKitPage);
const SimulationHomePage = lazy(loadSimulationHomePage);
const SimulationStatesPage = lazy(loadSimulationStatesPage);
const SimulationMapPage = lazy(loadSimulationMapPage);
const SimulationCitiesPage = lazy(loadSimulationCitiesPage);
const SimulationFactoriesPage = lazy(loadSimulationFactoriesPage);
const SimulationEngineersPage = lazy(loadSimulationEngineersPage);
const SimulationDevelopmentCompaniesPage = lazy(loadSimulationDevelopmentCompaniesPage);
const SimulationUniversitiesPage = lazy(loadSimulationUniversitiesPage);
const SimulationStatisticsPage = lazy(loadSimulationStatisticsPage);
const SimulationChroniclePage = lazy(loadSimulationChroniclePage);
const SimulationCityPage = lazy(loadSimulationCityPage);
const SimulationStatePage = lazy(loadSimulationStatePage);
const SimulationMarketPage = lazy(loadSimulationMarketPage);
const SimulationCompaniesPage = lazy(loadSimulationCompaniesPage);
const SimulationArmiesPage = lazy(loadSimulationArmiesPage);
const SimulationArmyDetailsPage = lazy(loadSimulationArmyDetailsPage);
const SimulationUnPage = lazy(loadSimulationUnPage);
const SimulationDiplomacyPage = lazy(loadSimulationDiplomacyPage);
const SimulationWarsPage = lazy(loadSimulationWarsPage);
const SimulationWarDetailPage = lazy(loadSimulationWarDetailPage);
const SimulationBattleDetailPage = lazy(loadSimulationBattleDetailPage);

// Kod ekrana partije po imenu iz screenPreload.js: najava pokazivačem i zadržavanje prethodnog ekrana (REQ-SW-1420).
const screenPages = Object.freeze({
  home: loadSimulationHomePage,
  map: loadSimulationMapPage,
  states: loadSimulationStatesPage,
  state: loadSimulationStatePage,
  armies: loadSimulationArmiesPage,
  army: loadSimulationArmyDetailsPage,
  market: loadSimulationMarketPage,
  cities: loadSimulationCitiesPage,
  city: loadSimulationCityPage,
  factories: loadSimulationFactoriesPage,
  universities: loadSimulationUniversitiesPage,
  engineers: loadSimulationEngineersPage,
  'development-companies': loadSimulationDevelopmentCompaniesPage,
  companies: loadSimulationCompaniesPage,
  statistics: loadSimulationStatisticsPage,
  chronicle: loadSimulationChroniclePage,
  diplomacy: loadSimulationDiplomacyPage,
  un: loadSimulationUnPage,
  wars: loadSimulationWarsPage,
  war: loadSimulationWarDetailPage,
  battle: loadSimulationBattleDetailPage
});

let prefetched = false;

// Poslije ulaska u partiju unaprijed povući najčešće ekrane (Mapa, Država, Vojska) bez blokiranja prikaza.
function prefetchGamePages() {
  if (prefetched) return;
  prefetched = true;
  Promise.allSettled([
    loadSimulationMapPage(),
    loadSimulationStatePage(),
    loadSimulationArmiesPage()
  ]);
}

function resetPrefetchForTest() {
  prefetched = false;
}

export {
  CreateSimulationPage,
  MapEditorPage,
  SimulationArmiesPage,
  SimulationArmyDetailsPage,
  SimulationBattleDetailPage,
  SimulationChroniclePage,
  SimulationCitiesPage,
  SimulationCityPage,
  SimulationCompaniesPage,
  SimulationDiplomacyPage,
  SimulationEngineersPage,
  SimulationDevelopmentCompaniesPage,
  SimulationFactoriesPage,
  SimulationHomePage,
  SimulationMapPage,
  SimulationMarketPage,
  SimulationStatePage,
  SimulationStatesPage,
  SimulationStatisticsPage,
  SimulationUnPage,
  SimulationUniversitiesPage,
  SimulationWarDetailPage,
  SimulationWarsPage,
  UiKitPage,
  prefetchGamePages,
  resetPrefetchForTest,
  screenPages
};
