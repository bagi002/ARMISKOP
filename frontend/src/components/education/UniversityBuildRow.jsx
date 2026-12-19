import { useState } from 'react';
import { formatEur } from '../../utils/cityEconomyUi';
import { isNameTaken } from '../../utils/economyEngine.js';
import { PROFILE_OPTIONS } from '../../utils/educationUi';
import { shortageText } from '../../utils/stateBudgetSpendUi';
import { GameButton } from '../ui';


// draftName null znaci da se koristi predlog servera (osvezava se posle svake izgradnje).
function UniversityBuildRow({ suggestedName, cityUniversityNames, costs, stateBudget, isBusy, onBuild }) {
  const [draftName, setDraftName] = useState(null);
  const [profile, setProfile] = useState('general');
  const name = (draftName ?? suggestedName).trim();
  const canAfford = costs.buildCost <= stateBudget;
  const isTaken = isNameTaken(name, cityUniversityNames);

  if (!costs.canBuild) {
    return <p className="city-empty-note so-note">Grad je okupiran: univerzitet se ne može graditi dok okupacija traje.</p>;
  }

  return (
    <form
      className="city-factory-build-row university-build-row"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await onBuild(name, profile)) setDraftName(null);
      }}
    >
      <span className="city-factory-build-label">+ Novi univerzitet</span>
      <input
        type="text"
        maxLength={80}
        value={draftName ?? suggestedName}
        aria-label="Ime novog univerziteta"
        aria-invalid={isTaken}
        placeholder={suggestedName}
        onChange={(event) => setDraftName(event.target.value)}
      />
      <label className="university-build-profile">
        <span>Usmjerenje</span>
        <select
          value={profile}
          aria-label="Usmjerenje novog univerziteta"
          title={PROFILE_OPTIONS.find((option) => option.value === profile)?.title ?? ''}
          onChange={(event) => setProfile(event.target.value)}
        >
          {PROFILE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value} title={option.title}>{option.label}</option>
          ))}
        </select>
      </label>
      <GameButton type="submit" disabled={!canAfford || isBusy || name === '' || isTaken}>
        {isBusy ? 'Izgradnja...' : canAfford ? 'Izgradi' : shortageText('university')}
      </GameButton>
      <span className={`city-action-cost ${canAfford ? '' : 'negative'}`}>{formatEur(costs.buildCost)}</span>
      {isTaken ? <p className="so-note is-error">Univerzitet sa ovim imenom već postoji u gradu.</p> : null}
    </form>
  );
}

export default UniversityBuildRow;
