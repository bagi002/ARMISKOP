import { useState } from 'react';
import { formatEur } from '../utils/cityEconomyUi';
import { isNameTaken } from '../utils/economyEngine.js';

// draftName null znaci da se koristi predlog servera (osvezava se posle svake izgradnje).
function CityFactoryBuildCard({ suggestedName, cityFactoryNames, buildCost, stateBudget, isBusy, onBuild }) {
  const [draftName, setDraftName] = useState(null);
  const factoryName = draftName ?? suggestedName;
  const trimmedName = factoryName.trim();
  const canBuild = buildCost <= stateBudget;
  const isTakenInCity = isNameTaken(trimmedName, cityFactoryNames);

  return (
    <form
      className="city-factory-card city-factory-build-card"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await onBuild(trimmedName)) setDraftName(null);
      }}
    >
      <header>
        <h3>+ Nova fabrika</h3>
        <span className={`city-action-cost ${canBuild ? '' : 'negative'}`}>{formatEur(buildCost)}</span>
      </header>
      <p className="muted-text">
        Pocinje na nivou 1 sa 0 XP. Svaka fabrika u gradu poskupljuje sledecu. Ime mora biti jedinstveno u simulaciji.
      </p>
      <div className="city-factory-name-row">
        <input
          type="text"
          maxLength={60}
          value={factoryName}
          aria-label="Ime nove fabrike"
          aria-invalid={isTakenInCity}
          placeholder={suggestedName}
          onChange={(event) => setDraftName(event.target.value)}
        />
        {draftName !== null && draftName !== suggestedName ? (
          <button type="button" className="button secondary" title={`Vrati predlog: ${suggestedName}`} onClick={() => setDraftName(null)}>
            Predlog
          </button>
        ) : null}
      </div>
      {isTakenInCity ? <p className="form-message error">Fabrika sa ovim imenom vec postoji u gradu.</p> : null}
      <button type="submit" className="button primary" disabled={!canBuild || isBusy || trimmedName === '' || isTakenInCity}>
        {isBusy ? 'Izgradnja...' : canBuild ? 'Izgradi' : 'Nedovoljno budzeta'}
      </button>
    </form>
  );
}

export default CityFactoryBuildCard;
