import { Link } from 'react-router-dom';
import { formatRoundedCurrency } from '../../utils/displayNumber';
import { GamePanel } from '../ui';
import PanelHead from './PanelHead';

// Potrosnja konfederacije cija je clanica moja drzava (REQ-SW-656); vodi na Tok novca konfederacije.
function ConfederationSpend({ notices = [], simulationId }) {
  if (!notices.length) return null;
  return (
    <GamePanel className="hq-confederation">
      <PanelHead title="Moja konfederacija" />
      <ul>
        {notices.map((notice) => (
          <li key={notice.id}>
            <Link to={`/simulations/${simulationId}/states/${notice.id}?tab=economy&view=flow`}>
              <span>{notice.name}</span>
              <strong>{Number(notice.turnNumber) < 0 ? 'još nema zatvorenog poteza' : `potrošila ${formatRoundedCurrency(notice.total)} u potezu ${notice.turnNumber}`}</strong>
            </Link>
          </li>
        ))}
      </ul>
    </GamePanel>
  );
}

export default ConfederationSpend;
