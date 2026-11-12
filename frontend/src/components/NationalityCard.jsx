import NationalityDonut from './NationalityDonut';
import { buildNationalitySlices } from '../utils/nationalityUi';
import { formatPercent, formatPopulation } from '../utils/cityEconomyUi';

const TITLE = 'Stanovnistvo po nacionalnosti';

function CardShell({ variant, summary, children }) {
  if (variant === 'compact') {
    return (
      <section className="panel-card economy-card city-panel nationality-card is-compact">
        <div className="city-panel-heading">
          <h2>Nacionalnosti</h2>
          {summary ? <span className="muted-text">{summary}</span> : null}
        </div>
        {children}
      </section>
    );
  }
  if (variant === 'embedded') {
    return (
      <div className="nationality-card is-embedded">
        <h3 className="dash-subhead">Nacionalnosti{summary ? <span className="muted-text"> · {summary}</span> : null}</h3>
        {children}
      </div>
    );
  }
  if (variant === 'tile') {
    return (
      <article className="state-stats-card nationality-card is-tile">
        <header className="state-stats-card-head">
          <h3>Nacionalnosti</h3>
          {summary ? <span className="muted-text">{summary}</span> : null}
        </header>
        {children}
      </article>
    );
  }
  return (
    <section className="panel-card economy-card nationality-card">
      <header className="nationality-card-head">
        <h2>{TITLE}</h2>
        {summary ? <span className="muted-text">{summary}</span> : null}
      </header>
      {children}
    </section>
  );
}

// Kartica nacionalnog sastava (REQ-SW-211): "compact" za stranicu grada, "tile" za pregled drzave (REQ-SW-212).
function NationalityCard({ nationalities, homeLabel, footnote, variant = 'panel' }) {
  if (!nationalities || nationalities.total <= 0) {
    return (
      <CardShell variant={variant}>
        <p className="muted-text">Nema stanovnika.</p>
      </CardShell>
    );
  }

  const slices = buildNationalitySlices(nationalities.entries);
  const summary = `${nationalities.entries.length} nacionalnosti · ${formatPopulation(nationalities.total)} stanovnika`;

  return (
    <CardShell variant={variant} summary={summary}>
      <div className="nationality-card-body">
        <NationalityDonut slices={slices} centerValue={formatPercent(nationalities.homePercent, 0)} centerLabel={homeLabel} />
        <ul className="nationality-list">
          {nationalities.entries.map((entry) => {
            const slice = slices.find((candidate) => candidate.key === String(entry.stateId));
            return (
              <li key={entry.stateId} className={entry.isHome ? 'is-home' : ''} title={`${entry.stateName}: ${formatPopulation(entry.population)} stanovnika`}>
                <span className="nationality-swatch" style={{ background: slice?.color ?? '#6b7a90' }} aria-hidden="true" />
                <span className="nationality-name">
                  {entry.stateName}
                  {entry.isHome ? <small>domaca</small> : null}
                </span>
                <span className="nationality-count">{formatPopulation(entry.population)}</span>
                <strong className="nationality-percent">{formatPercent(entry.percent)}</strong>
              </li>
            );
          })}
        </ul>
      </div>
      {footnote ? <p className="muted-text nationality-footnote">{footnote}</p> : null}
    </CardShell>
  );
}

export default NationalityCard;
