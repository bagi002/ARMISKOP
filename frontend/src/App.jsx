import { useLayoutEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import AppLayout from './layout/AppLayout';
import HomePage from './pages/HomePage';
import UiKitPage from './pages/UiKitPage';
import CreateSimulationPage from './pages/CreateSimulationPage';
import MapEditorPage from './pages/MapEditorPage';
import SimulationHomePage from './pages/SimulationHomePage';
import SimulationStatesPage from './pages/SimulationStatesPage';
import SimulationMapPage from './pages/SimulationMapPage';
import SimulationCitiesPage from './pages/SimulationCitiesPage';
import SimulationFactoriesPage from './pages/SimulationFactoriesPage';
import SimulationEngineersPage from './pages/SimulationEngineersPage';
import SimulationUniversitiesPage from './pages/SimulationUniversitiesPage';
import SimulationStatisticsPage from './pages/SimulationStatisticsPage';
import SimulationChroniclePage from './pages/SimulationChroniclePage';
import SimulationCityPage from './pages/SimulationCityPage';
import SimulationStatePage from './pages/SimulationStatePage';
import MyStateRedirect from './components/multiplayer/MyStateRedirect';
import SimulationMarketPage from './pages/SimulationMarketPage';
import SimulationCompaniesPage from './pages/SimulationCompaniesPage';
import SimulationArmiesPage from './pages/SimulationArmiesPage';
import SimulationArmyDetailsPage from './pages/SimulationArmyDetailsPage';
import SimulationUnPage from './pages/SimulationUnPage';
import SimulationDiplomacyPage from './pages/SimulationDiplomacyPage';
import SimulationWarsPage from './pages/SimulationWarsPage';
import SimulationWarDetailPage from './pages/SimulationWarDetailPage';
import SimulationBattleDetailPage from './pages/SimulationBattleDetailPage';
import OwnedEntityRoute from './components/multiplayer/OwnedEntityRoute';
import RouteNotFound from './components/shell/RouteNotFound';
import { applyUiVariant } from './utils/uiVariant';

function LegacyEconomyRedirect() {
  const { simulationId } = useParams();
  return <Navigate to={`/simulations/${simulationId}/cities`} replace />;
}

function App() {
  const { pathname } = useLocation();
  // Varijanta Atlas/Stab na korijenu stranice, pa je dijele i portali (modali, fioke, pauza; REQ-SW-951).
  useLayoutEffect(() => { applyUiVariant(pathname); }, [pathname]);

  return (
    <Routes>
      {/* Glavni meni igre je preko cijelog ekrana, bez zaglavlja i bocnog menija (REQ-SW-569). */}
      <Route path="/" element={<HomePage />} />
      {/* Nova igra je ekran glavnog menija, bez okvira aplikacije (REQ-SW-579). */}
      <Route path="/simulations/new" element={<CreateSimulationPage />} />
      {/* Lista partija je ekran "Ucitaj partiju" glavnog menija (REQ-SW-584). */}
      <Route path="/simulations" element={<HomePage initialScreen="load" />} />
      {/* Mape i editor mapa su van partije, preko cijelog ekrana (REQ-SW-585). */}
      <Route path="/maps" element={<HomePage initialScreen="maps" />} />
      <Route path="/maps/new" element={<MapEditorPage />} />
      <Route path="/maps/:mapId/edit" element={<MapEditorPage />} />
      {/* Pregled komponenti dizajn sistema, samo u dev rezimu (REQ-SW-571). */}
      {import.meta.env.DEV ? <Route path="/dev/ui" element={<UiKitPage />} /> : null}
      <Route element={<AppLayout />}>
        <Route path="/simulations/:simulationId" element={<SimulationHomePage />} />
        <Route path="/simulations/:simulationId/states" element={<SimulationStatesPage />} />
        {/* Stara adresa huba "Moja drzava" vodi na stranicu igraceve drzave (REQ-SW-613). */}
        <Route path="/simulations/:simulationId/my-state" element={<MyStateRedirect />} />
        <Route path="/simulations/:simulationId/states/:stateId" element={<OwnedEntityRoute kind="state"><SimulationStatePage /></OwnedEntityRoute>} />
        <Route path="/simulations/:simulationId/map" element={<SimulationMapPage />} />
        <Route path="/simulations/:simulationId/cities" element={<SimulationCitiesPage />} />
        <Route path="/simulations/:simulationId/factories" element={<SimulationFactoriesPage />} />
        <Route path="/simulations/:simulationId/engineers" element={<SimulationEngineersPage />} />
        <Route path="/simulations/:simulationId/universities" element={<SimulationUniversitiesPage />} />
        <Route path="/simulations/:simulationId/statistics" element={<SimulationStatisticsPage />} />
        <Route path="/simulations/:simulationId/chronicle" element={<SimulationChroniclePage />} />
        <Route path="/simulations/:simulationId/economy" element={<LegacyEconomyRedirect />} />
        <Route path="/simulations/:simulationId/cities/:cityId" element={<SimulationCityPage />} />
        <Route path="/simulations/:simulationId/armies" element={<SimulationArmiesPage />} />
        <Route path="/simulations/:simulationId/armies/:armyId" element={<OwnedEntityRoute kind="army"><SimulationArmyDetailsPage /></OwnedEntityRoute>} />
        <Route path="/simulations/:simulationId/market" element={<SimulationMarketPage />} />
        <Route path="/simulations/:simulationId/companies" element={<SimulationCompaniesPage />} />
        <Route path="/simulations/:simulationId/companies/:companyId/:section?" element={<SimulationCompaniesPage />} />
        <Route path="/simulations/:simulationId/un" element={<SimulationUnPage />} />
        <Route path="/simulations/:simulationId/diplomacy" element={<SimulationDiplomacyPage />} />
        <Route path="/simulations/:simulationId/wars" element={<SimulationWarsPage />} />
        <Route path="/simulations/:simulationId/wars/:warId" element={<SimulationWarDetailPage />} />
        <Route
          path="/simulations/:simulationId/wars/:warId/battles/:battleId"
          element={<SimulationBattleDetailPage />}
        />
        {/* Nepoznata adresa: u partiji povratak u njeno Središte, izvan nje glavni meni (REQ-SW-1197). */}
        <Route path="/simulations/:simulationId/*" element={<RouteNotFound />} />
        <Route path="*" element={<RouteNotFound />} />
      </Route>
    </Routes>
  );
}

export default App;
