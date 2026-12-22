import { GENERAL_STYLES, findGeneralStyle } from '../../../../../shared/military/generalStyles.js';
import { GameButton } from '../../ui';

const OTHER_STYLES = Object.freeze({
  off: { label: 'Isključen', summary: 'General ne radi ništa; svim jedinicama upravljaš sam.' },
  custom: { label: 'Prilagođeno', summary: 'Opcije su podešene ručno i ne odgovaraju nijednom stilu.' }
});

// Stil rada generala (REQ-SW-1373): izbor samo predlaže izmjenu, a primjenjuje se tek potvrdom u pregledu.
function GeneralStyleBar({ current, proposed, enabledCount, optionCount, busy, onPropose }) {
  const active = findGeneralStyle(current) ?? OTHER_STYLES[current];
  return (
    <section className="ks-panel ks-general-styles" aria-labelledby="general-stil">
      <div className="ks-general-current">
        <h2 id="general-stil">Stil: {active.label}</h2>
        <p>{OTHER_STYLES[current]?.summary ?? `Uključeno ${enabledCount} od ${optionCount} opcija.`}</p>
      </div>
      <div className="ks-general-choices" role="group" aria-label="Izbor stila">
        {GENERAL_STYLES.map((style) => (
          <button key={style.key} type="button" className={`ks-general-choice ${proposed === style.key ? 'is-proposed' : ''}`} aria-pressed={current === style.key}
            disabled={busy || current === style.key} onClick={() => onPropose(style.key)}>
            <strong>{style.label}{current === style.key ? <small>Izabran</small> : null}</strong>
            <span>{style.summary}</span>
          </button>
        ))}
      </div>
      <GameButton variant="ghost" size="small" disabled={busy || current === 'off'} title="Isključi svih osam opcija; parametri ostaju sačuvani" onClick={() => onPropose('off')}>Isključi sve</GameButton>
    </section>
  );
}

export default GeneralStyleBar;
