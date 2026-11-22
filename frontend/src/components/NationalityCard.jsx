import NationalityDonut from './NationalityDonut';
import { buildNationalitySlices } from '../utils/nationalityUi';
import { formatPercent, formatPopulation } from '../utils/cityEconomyUi';
import { EmptyState, GamePanel } from './ui';

const TITLE = 'Stanovnistvo po nacionalnosti';

function CardShell({ variant, summary, children }) {
  if (variant === 'compact') {
    return (
      <GamePanel chamfered={false} className="economy-card city-panel nationality-card is-compact" title="Nacionalnosti" eyebrow={summary || undefined}>
        {children}
      </GamePanel>
    );
  }
  if (variant === 'embedded') {
    return (
      <div className="nationality-card is-embedded">
        <h3 className="ui-title">Nacionalnosti{summary ? <span className="ui-muted"> · {summary}</span> : null}</h3>
        {children}
      </div>
    );
  }
  if (variant === 'tile') {
    return (
      <GamePanel as="article" chamfered={false} className="state-stats-card nationality-card is-tile" title="Nacionalnosti" eyebrow={summary || undefined}>
        {children}
      </GamePanel>
    );
  }
  return (
    <GamePanel chamfered={false} className="economy-card nationality-card" title={TITLE} eyebrow={summary || undefined}>
      {children}
    </GamePanel>
  );
}

// Kartica nacionalnog sastava (REQ-SW-211, REQ-SW-630): "compact" za grad, "tile" za pregled drzave.
function NationalityCard({ nationalities, homeLabel, footnote, variant = 'panel' }) {
  if (!nationalities || nationalities.total <= 0) {
    return (
      <CardShell variant={variant}>
        <EmptyState title="Nema stanovnika" message="Nacionalni sastav ce se pojaviti kad grad ili drzava ima stanovnike." />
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
            const slice = slices.find((candidate) => candidate.key === String(entry.nationalityId));
            return (
              <li key={entry.nationalityId} className={entry.isHome ? 'is-home' : ''} title={`${entry.name}: ${formatPopulation(entry.population)} stanovnika`}>
                <span className="nationality-swatch" style={{ background: slice?.color ?? '#6b7a90' }} aria-hidden="true" />
                <span className="nationality-name">
                  {entry.name}
                  {entry.isHome ? <small>domaca</small> : null}
                </span>
                <span className="nationality-count">{formatPopulation(entry.population)}</span>
                <strong className="nationality-percent">{formatPercent(entry.percent)}</strong>
              </li>
            );
          })}
        </ul>
      </div>
      {footnote ? <p className="ui-muted nationality-footnote">{footnote}</p> : null}
    </CardShell>
  );
}

export default NationalityCard;
