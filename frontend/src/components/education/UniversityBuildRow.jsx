import { useState } from 'react';
import { formatEur } from '../../utils/cityEconomyUi';
import { isNameTaken } from '../../utils/economyEngine.js';
import { PROFILE_OPTIONS } from '../../utils/educationUi';
import { shortageText } from '../../utils/stateBudgetSpendUi';

// draftName null znaci da se koristi predlog servera (osvezava se posle svake izgradnje).
function UniversityBuildRow({ suggestedName, cityUniversityNames, costs, stateBudget, isBusy, onBuild }) {
  const [draftName, setDraftName] = useState(null);
  const [profile, setProfile] = useState('general');
  const name = (draftName ?? suggestedName).trim();
  const canAfford = costs.buildCost <= stateBudget;
  const isTaken = isNameTaken(name, cityUniversityNames);

  if (!costs.canBuild) {
    return <p className="city-empty-note muted-text">Grad je okupiran: univerzitet se ne moze graditi dok okupacija traje.</p>;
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
      <select value={profile} aria-label="Profil novog univerziteta" onChange={(event) => setProfile(event.target.value)}>
        {PROFILE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <button type="submit" className="button secondary" disabled={!canAfford || isBusy || name === '' || isTaken}>
        {isBusy ? 'Izgradnja...' : canAfford ? `Izgradi · ${formatEur(costs.buildCost)}` : `${shortageText('university')} · ${formatEur(costs.buildCost)}`}
      </button>
      {isTaken ? <p className="form-message error">Univerzitet sa ovim imenom vec postoji u gradu.</p> : null}
    </form>
  );
}

export default UniversityBuildRow;
