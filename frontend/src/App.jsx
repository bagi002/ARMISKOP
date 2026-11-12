import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import AppLayout from './layout/AppLayout';
import HomePage from './pages/HomePage';
import CreateSimulationPage from './pages/CreateSimulationPage';
import SimulationsListPage from './pages/SimulationsListPage';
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

function LegacyEconomyRedirect() {
  const { simulationId } = useParams();
  return <Navigate to={`/simulations/${simulationId}/cities`} replace />;
}

function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/simulations" element={<SimulationsListPage />} />
        <Route path="/simulations/new" element={<CreateSimulationPage />} />
        <Route path="/simulations/:simulationId" element={<SimulationHomePage />} />
        <Route path="/simulations/:simulationId/states" element={<SimulationStatesPage />} />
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
        <Route path="/simulations/:simulationId/armies/:armyId" element={<SimulationArmyDetailsPage />} />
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
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
