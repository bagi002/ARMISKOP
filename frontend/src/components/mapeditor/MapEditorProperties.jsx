import { formatRoundedNumber } from '../../utils/displayNumber';
import { MAP_EDITOR_STEPS } from '../../utils/mapDraftUi';
import { GamePanel } from '../ui';
import { START_YEAR_MAX, START_YEAR_MIN } from '../../../../shared/game/index.js';

// Desni panel svojstava (REQ-SW-585): ime, opis i predlozena godina mape, brojke i prva prepreka za cuvanje.
function MapEditorProperties({ draft, stepKey, message }) {
  const step = MAP_EDITOR_STEPS.find((entry) => entry.key === stepKey);
  const mapped = draft.entries.filter((entry) => entry.km2 > 0);
  const stats = [
    { label: 'Drzave', value: draft.statesForSubmit.length },
    { label: 'Teritorija', value: `${formatRoundedNumber(mapped.reduce((sum, entry) => sum + entry.km2, 0))} km²` },
    { label: 'Gradovi', value: draft.cityMarkers.length }
  ];
  return (
    <aside className="me-props" aria-label="Svojstva mape">
      <GamePanel eyebrow="Mapa" title="Svojstva" chamfered={false}>
        <label className="me-field">
          Ime mape
          <input type="text" value={draft.name} maxLength={80} onChange={(event) => draft.setName(event.target.value)} placeholder="npr. Arhipelag Sjever" />
        </label>
        <label className="me-field">
          Opis
          <textarea rows={3} maxLength={400} value={draft.description} onChange={(event) => draft.setDescription(event.target.value)} />
        </label>
        <label className="me-field">
          Predlozena pocetna godina
          <input type="number" min={START_YEAR_MIN} max={START_YEAR_MAX} value={draft.startYear} onChange={(event) => draft.setStartYear(event.target.value)} />
        </label>
        <dl className="me-stats">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
      </GamePanel>
      {step ? <p className="me-hint">{step.hint}</p> : null}
      {message.text ? <p className={`form-message ${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>{message.text}</p> : null}
      {!message.text && draft.problem ? <p className="me-problem">{draft.problem}</p> : null}
    </aside>
  );
}

export default MapEditorProperties;
