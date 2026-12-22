import { formatRoundedNumber } from '../../../utils/displayNumber';
import { armyCategoryLabels } from '../../../utils/simulationArmyDetailsUi';

function categoryLabel(key) {
  return armyCategoryLabels.find((category) => category.value === key)?.label ?? key;
}

// Zahtjev generala za budžet po potezu: obavezno, popuna i rast; samo prikaz (REQ-SW-399, REQ-SW-401, REQ-SW-1373).
function GeneralBudgetCard({ budget, request }) {
  if (!request) return null;
  const parts = request.mandatoryParts ?? {};
  return (
    <section className="ks-panel ks-general-budget" aria-labelledby="general-budzet">
      <header>
        <h2 id="general-budzet">Zahtjev za budžet</h2>
        <strong>{formatRoundedNumber(request.total)} EUR po potezu</strong>
      </header>
      <p className="ui-muted">
        U kasi vojske je {formatRoundedNumber(budget?.balance ?? 0)} EUR, a poslije obaveza ostaje {formatRoundedNumber(budget?.spendable ?? 0)} EUR.
        Budžet raspodjeljuje vlada.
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
              {line.unitPrice === null ? ' (nema ponude)' : ` × ${formatRoundedNumber(line.unitPrice)} EUR`}
            </small>
          ))}
        </div>
        <div>
          <dt>Rast</dt>
          <dd>{formatRoundedNumber(request.growth)} EUR</dd>
          {request.growthLines.map((line, index) => (
            <small key={index}>{line.label}: nedostaje {formatRoundedNumber(line.missingPoints)} poena</small>
          ))}
          {request.growthLines.length ? <small>prosječno {formatRoundedNumber(request.pricePerPoint)} EUR po poenu</small> : null}
        </div>
      </dl>
    </section>
  );
}

export default GeneralBudgetCard;
