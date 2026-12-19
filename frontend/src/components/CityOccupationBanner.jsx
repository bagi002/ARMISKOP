import { OCCUPATION_PENALTY_PERCENT } from '../utils/cityOccupationUi';
import { formatEur } from '../utils/cityEconomyUi';

// Upozorenje za okupiran grad (REQ-SW-130, REQ-SW-131, REQ-SW-214, REQ-SW-215).
function CityOccupationBanner({ city }) {
  if (!city.isOccupied) return null;
  const owner = city.occupiedFromStateName ? ` države ${city.occupiedFromStateName}` : '';
  const income = city.occupationPenaltyExempt
    ? 'Daje pun prihod, bez kazne okupacije, jer je većina stanovnika nacionalnosti okupatora'
    : `Tokom rata daje ${100 - OCCUPATION_PENALTY_PERCENT}% prihoda (-${formatEur(city.occupationPenalty)} po potezu)`;
  return (
    <div className="city-occupation-banner" role="status">
      <strong>Okupiran grad{owner}</strong>
      <span>
        {income}, a dio stanovnika se svakog poteza iseljava u gradove matične države. Poslije mirovnog sporazuma grad
        postaje punopravno vlasništvo.
      </span>
    </div>
  );
}

export default CityOccupationBanner;
