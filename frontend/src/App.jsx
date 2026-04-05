import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './layout/AppLayout';
import HomePage from './pages/HomePage';
import CreateSimulationPage from './pages/CreateSimulationPage';
import SimulationsListPage from './pages/SimulationsListPage';
import SimulationHomePage from './pages/SimulationHomePage';
import SimulationStatesPage from './pages/SimulationStatesPage';
import SimulationMarketPage from './pages/SimulationMarketPage';
import SimulationArmiesPage from './pages/SimulationArmiesPage';
import SimulationArmyDetailsPage from './pages/SimulationArmyDetailsPage';
import SimulationUnPage from './pages/SimulationUnPage';

function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/simulations" element={<SimulationsListPage />} />
        <Route path="/simulations/new" element={<CreateSimulationPage />} />
        <Route path="/simulations/:simulationId" element={<SimulationHomePage />} />
        <Route path="/simulations/:simulationId/states" element={<SimulationStatesPage />} />
        <Route path="/simulations/:simulationId/armies" element={<SimulationArmiesPage />} />
        <Route path="/simulations/:simulationId/armies/:armyId" element={<SimulationArmyDetailsPage />} />
        <Route path="/simulations/:simulationId/market" element={<SimulationMarketPage />} />
        <Route path="/simulations/:simulationId/un" element={<SimulationUnPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
