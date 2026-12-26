import { PRODUCT_MIX_LABELS, formatParameterValue } from '../../utils/companyAgentUi';
import { POSITION_LABELS, categoryLabel, formatPercent } from '../../utils/procurementUi';
import { GamePanel } from '../ui';

const RANK_LABELS = { primary: 'Glavna kategorija', secondary: 'Sporedna kategorija', tertiary: 'Dodatna kategorija' };

function formatPositions(positions) {
  return [...new Set(positions ?? [])].map((position) => POSITION_LABELS[position] ?? position).join(', ') || '-';
}

// Misija kako je citaju pravila (REQ-SW-156, REQ-SW-170): fokus, pozicije, profil proizvoda i nagib pocetnih parametara.
function CompanyMissionCard({ mission }) {
  return (
    <GamePanel eyebrow="Misija u pravilima" title={mission.title} chamfered={false} className="companies-mission-card">
      <dl className="companies-mission-facts">
        {(mission.categories ?? []).map((entry) => (
          <div key={entry.rank}><dt>{RANK_LABELS[entry.rank]} ({formatPercent(entry.share, 0)} početnog kapaciteta)</dt><dd>{categoryLabel(entry.category)} · {formatPositions(entry.positions)}</dd></div>
        ))}
        <div><dt>Profil novih proizvoda</dt><dd>{PRODUCT_MIX_LABELS[mission.productMix] ?? mission.productMix}</dd></div>
      </dl>
      <div>
        <h4>Početni nagib parametara</h4>
        {mission.tilt.length === 0 ? (
          <p className="so-note">Misija ne mijenja početne parametre; firma se razlikuje fokusom i težinama ciljeva.</p>
        ) : (
          <ul className="companies-tilt-list">
            {mission.tilt.map((entry) => (
              <li key={entry.key}>
                <strong>{entry.label}</strong>: {formatParameterValue(entry.value)}
                <span className="ui-muted"> (šablon {formatParameterValue(entry.templateValue)})</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="so-note companies-note">
        Misija nema slobodan tekst: pravila čitaju samo fokus, pozicije, nagib parametara i težine ciljeva. GM mijenja težine ciljeva, a parametre agent dalje sam pomjera prema tržištu.
      </p>
    </GamePanel>
  );
}

export default CompanyMissionCard;
