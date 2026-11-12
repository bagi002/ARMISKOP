import { OCCUPATION_PENALTY_PERCENT } from '../utils/cityOccupationUi';
import { formatEur } from '../utils/cityEconomyUi';

// Upozorenje za okupiran grad (REQ-SW-130, REQ-SW-131, REQ-SW-214, REQ-SW-215).
function CityOccupationBanner({ city }) {
  if (!city.isOccupied) return null;
  const owner = city.occupiedFromStateName ? ` drzave ${city.occupiedFromStateName}` : '';
  const income = city.occupationPenaltyExempt
    ? 'Daje pun prihod, bez kazne okupacije, jer je vecina stanovnika nacionalnosti okupatora'
    : `Tokom rata daje ${100 - OCCUPATION_PENALTY_PERCENT}% prihoda (-${formatEur(city.occupationPenalty)} po potezu)`;
  return (
    <div className="city-occupation-banner" role="status">
      <strong>Okupiran grad{owner}</strong>
      <span>
        {income}, a deo stanovnika se svakog poteza iseljava u gradove maticne drzave. Posle mirovnog sporazuma grad
        postaje punopravno vlasnistvo.
      </span>
    </div>
  );
}

export default CityOccupationBanner;
