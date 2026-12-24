import { useCityLink } from '../../../context/ConfederationViewContext';
import { describeSuggestion } from '../../../utils/cashHistoryUi';
import { GameButton } from '../../ui';

// Šta igrač može odmah platiti, od najvećeg dobitka po potezu (REQ-SW-1449). Iznose računa server.
function StateSuggestions({ simulationId, suggestions, onOpenDuty }) {
  const { cityHref } = useCityLink();
  if (!suggestions?.length) return null;
  const hrefOf = ({ cityId, stateId }) => {
    const href = cityHref(simulationId, cityId, stateId);
    return `${href}${href.includes('?') ? '&' : '?'}tab=factories`;
  };
  return (
    <section className="ks-suggestions" aria-label="Šta možeš uraditi">
      <h4>Šta možeš uraditi</h4>
      <ul>
        {suggestions.map(describeSuggestion).map((item) => (
          <li key={item.key}>
            <div><strong>{item.title}</strong><em>{item.gain}</em><p>{item.detail}</p></div>
            {item.city ? <GameButton size="small" to={hrefOf(item.city)}>{item.action}</GameButton>
              : <GameButton size="small" onClick={() => onOpenDuty(item.duty)}>{item.action}</GameButton>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default StateSuggestions;
