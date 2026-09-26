import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './layout/AppLayout';
import HomePage from './pages/HomePage';
import CreateSimulationPage from './pages/CreateSimulationPage';
import SimulationsListPage from './pages/SimulationsListPage';
import SimulationHomePage from './pages/SimulationHomePage';
import SimulationStatesPage from './pages/SimulationStatesPage';
import SimulationMapPage from './pages/SimulationMapPage';
import SimulationMarketPage from './pages/SimulationMarketPage';
import SimulationArmiesPage from './pages/SimulationArmiesPage';
import SimulationArmyDetailsPage from './pages/SimulationArmyDetailsPage';
import SimulationUnPage from './pages/SimulationUnPage';
import SimulationWarsPage from './pages/SimulationWarsPage';
import SimulationWarDetailPage from './pages/SimulationWarDetailPage';
import SimulationBattleDetailPage from './pages/SimulationBattleDetailPage';

function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/simulations" element={<SimulationsListPage />} />
        <Route path="/simulations/new" element={<CreateSimulationPage />} />
        <Route path="/simulations/:simulationId" element={<SimulationHomePage />} />
        <Route path="/simulations/:simulationId/states" element={<SimulationStatesPage />} />
        <Route path="/simulations/:simulationId/map" element={<SimulationMapPage />} />
        <Route path="/simulations/:simulationId/armies" element={<SimulationArmiesPage />} />
        <Route path="/simulations/:simulationId/armies/:armyId" element={<SimulationArmyDetailsPage />} />
        <Route path="/simulations/:simulationId/market" element={<SimulationMarketPage />} />
        <Route path="/simulations/:simulationId/un" element={<SimulationUnPage />} />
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
