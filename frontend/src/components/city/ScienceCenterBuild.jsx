import { formatEur } from '../../utils/cityEconomyUi';
import { GameButton } from '../ui';

// Gradnja centra uz univerzitet koji ga još nema (REQ-SW-1624).
function ScienceCenterBuild({ university, costs, fund, isBusy, onBuild }) {
  const missing = costs.buildCost - fund.amount;
  return (
    <section aria-label="Naučni centar" className="science-center-build">
      <h3>Naučni centar</h3>
      <p className="ui-muted">
        Inženjeri u centru dižu tehnologiju države. Ima 3 mjesta po nivou, a oprema staje {formatEur(costs.equipmentPerResearcher)} po
        istraživaču i potezu.
      </p>
      {missing > 0 ? <p className="negative">{fund.label}: nedostaje {formatEur(missing)}.</p> : null}
      <GameButton variant="secondary" disabled={isBusy || missing > 0} onClick={() => onBuild(university.id)}>
        {isBusy ? 'Gradnja...' : `Sagradi naučni centar · ${formatEur(costs.buildCost)}`}
      </GameButton>
    </section>
  );
}

export default ScienceCenterBuild;
