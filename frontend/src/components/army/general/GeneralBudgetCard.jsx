import GamePanel from '../../ui/GamePanel';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { armyCategoryLabels } from '../../../utils/simulationArmyDetailsUi';

function categoryLabel(key) {
  return armyCategoryLabels.find((category) => category.value === key)?.label ?? key;
}

// Zahtjev generala za budzet po potezu: obavezno, popuna i rast; samo prikaz (REQ-SW-399, REQ-SW-401).
function GeneralBudgetCard({ budget, request }) {
  if (!request) return null;
  const parts = request.mandatoryParts ?? {};
  return (
    <GamePanel chamfered={false} className="army-card general-card">
      <header className="army-card-head">
        <h2>Zahtjev za budžet</h2>
        <strong className="army-card-head-value">{formatRoundedNumber(request.total)} EUR / potez</strong>
      </header>
      <p className="dir-hint">
        Kasa vojske: {formatRoundedNumber(budget?.balance ?? 0)} EUR, raspoloživo poslije obaveza {formatRoundedNumber(budget?.spendable ?? 0)} EUR.
        Zahtjev se samo prikazuje; budžet raspodjeljuje vlada.
      </p>
      <dl className="general-budget">
        <div>
          <dt>Obavezno</dt>
          <dd>{formatRoundedNumber(request.mandatory)} EUR</dd>
          <small>plate {formatRoundedNumber(parts.salaries ?? 0)}, održavanje {formatRoundedNumber(parts.upkeep ?? 0)}, rate {formatRoundedNumber(parts.installments ?? 0)}</small>
        </div>
        <div>
          <dt>Popuna</dt>
          <dd>{formatRoundedNumber(request.fill)} EUR</dd>
          {request.fillLines.map((line) => (
            <small key={line.category}>
              {categoryLabel(line.category)}: manjak {formatRoundedNumber(line.missing)}
              {line.unitPrice === null ? ' (nema ponude)' : ` x ${formatRoundedNumber(line.unitPrice)} EUR`}
            </small>
          ))}
        </div>
        <div>
          <dt>Rast</dt>
          <dd>{formatRoundedNumber(request.growth)} EUR</dd>
          {request.growthLines.map((line, index) => (
            <small key={index}>{line.label}: nedostaje {formatRoundedNumber(line.missingPoints)} poena</small>
          ))}
          {request.growthLines.length ? <small>prosjecno {formatRoundedNumber(request.pricePerPoint)} EUR po poenu</small> : null}
        </div>
      </dl>
    </GamePanel>
  );
}

export default GeneralBudgetCard;
