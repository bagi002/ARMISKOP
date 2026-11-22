import { useState } from 'react';
import { formatEur } from '../utils/cityEconomyUi';
import { isNameTaken } from '../utils/economyEngine.js';
import { shortageText } from '../utils/stateBudgetSpendUi';
import { GameButton } from './ui';


// draftName null znaci da se koristi predlog servera (osvezava se posle svake izgradnje).
function CityFactoryBuildRow({ suggestedName, cityFactoryNames, buildCost, stateBudget, isBusy, onBuild }) {
  const [draftName, setDraftName] = useState(null);
  const factoryName = draftName ?? suggestedName;
  const trimmedName = factoryName.trim();
  const canBuild = buildCost <= stateBudget;
  const isTakenInCity = isNameTaken(trimmedName, cityFactoryNames);

  return (
    <form
      className="city-factory-build-row"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await onBuild(trimmedName)) setDraftName(null);
      }}
    >
      <span className="city-factory-build-label">+ Nova fabrika</span>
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
        <GameButton variant="ghost" title={`Vrati predlog: ${suggestedName}`} onClick={() => setDraftName(null)}>
          Predlog
        </GameButton>
      ) : null}
      <GameButton type="submit" disabled={!canBuild || isBusy || trimmedName === '' || isTakenInCity}>
        {isBusy ? 'Izgradnja...' : canBuild ? `Izgradi · ${formatEur(buildCost)}` : `${shortageText('factory')} · ${formatEur(buildCost)}`}
      </GameButton>
      {isTakenInCity ? <p className="so-note is-error">Fabrika sa ovim imenom vec postoji u gradu.</p> : null}
    </form>
  );
}

export default CityFactoryBuildRow;
