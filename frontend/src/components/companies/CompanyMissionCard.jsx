import { PRODUCT_MIX_LABELS, formatParameterValue } from '../../utils/companyAgentUi';
import { POSITION_LABELS, categoryLabel } from '../../utils/procurementUi';

function formatPositions(positions) {
  return [...new Set(positions ?? [])].map((position) => POSITION_LABELS[position] ?? position).join(', ') || '-';
}

// Misija kako je citaju pravila (REQ-SW-156, REQ-SW-170): fokus, pozicije, profil proizvoda i nagib pocetnih parametara.
function CompanyMissionCard({ mission }) {
  return (
    <section className="panel-card companies-mission-card">
      <header>
        <p className="muted-text companies-eyebrow">Misija u pravilima</p>
        <h3>{mission.title}</h3>
      </header>
      <dl className="companies-mission-facts">
        <div><dt>Glavna kategorija (70% kapaciteta)</dt><dd>{categoryLabel(mission.primaryCategory)} · {formatPositions(mission.positions?.primary)}</dd></div>
        <div><dt>Sporedna kategorija (30%)</dt><dd>{categoryLabel(mission.secondaryCategory)} · {formatPositions(mission.positions?.secondary)}</dd></div>
        <div><dt>Profil novih proizvoda</dt><dd>{PRODUCT_MIX_LABELS[mission.productMix] ?? mission.productMix}</dd></div>
      </dl>
      <div>
        <h4>Pocetni nagib parametara</h4>
        {mission.tilt.length === 0 ? (
          <p className="muted-text">Misija ne menja pocetne parametre; firma se razlikuje fokusom i tezinama ciljeva.</p>
        ) : (
          <ul className="companies-tilt-list">
            {mission.tilt.map((entry) => (
              <li key={entry.key}>
                <strong>{entry.label}</strong>: {formatParameterValue(entry.value)}
                <span className="muted-text"> (sablon {formatParameterValue(entry.templateValue)})</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="muted-text companies-note">
        Misija nema slobodan tekst: pravila citaju samo fokus, pozicije, nagib parametara i tezine ciljeva. GM menja tezine ciljeva, a parametre agent dalje sam pomera prema trzistu.
      </p>
    </section>
  );
}

export default CompanyMissionCard;
