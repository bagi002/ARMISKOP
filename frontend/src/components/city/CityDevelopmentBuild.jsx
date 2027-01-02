import { useState } from 'react';
import { formatEur } from '../../utils/cityEconomyUi';
import { isNameTaken } from '../../utils/economyEngine.js';
import { professionName } from '../../utils/cityDevelopmentUi';
import { describeLock, describePerk } from '../../utils/developmentPerkUi';
import { shortageText } from '../../utils/stateBudgetSpendUi';
import { GameButton, GamePanel, GameTabs } from '../ui';
import { DEVELOPMENT_EXPLANATIONS } from './CityDevelopmentRules';

// Otvaranje razvojne kompanije (REQ-SW-1635): izbor otvorene vrste, ime i cijena. Zaključana vrsta se ne nudi kao dugme.
function CityDevelopmentBuild({ options, companyNames, stateBudget, isBusy, onBuild }) {
  const open = options.types.filter((type) => type.isUnlocked);
  const locked = options.types.filter((type) => !type.isUnlocked);
  const [typeKey, setTypeKey] = useState(open[0]?.key ?? '');
  const [draftName, setDraftName] = useState(null);
  const type = open.find((entry) => entry.key === typeKey) ?? open[0];
  const name = draftName ?? type?.suggestedName ?? '';
  const trimmed = name.trim();
  const isTaken = isNameTaken(trimmed, companyNames);
  const canBuild = Boolean(type) && type.buildCost <= stateBudget;

  return (
    <GamePanel as="article" className="asset-detail ks-city-detail ks-city-build" aria-label="Nova razvojna kompanija" title="Nova razvojna kompanija">
      {!options.canOpen ? (
        <p className="ui-muted">
          {options.hasUniversity ? 'Grad je okupiran, pa se razvojna kompanija ne može otvoriti.'
            : 'Razvojna kompanija se otvara samo u gradu sa univerzitetom.'}
        </p>
      ) : (
        <form className="city-factory-build-row" onSubmit={async (event) => {
          event.preventDefault();
          if (await onBuild(type.key, trimmed, type.buildCost)) setDraftName(null);
        }}>
          <GameTabs asFilter label="Vrsta razvojne kompanije" activeKey={type.key}
            onChange={(key) => { setTypeKey(key); setDraftName(null); }}
            tabs={open.map((entry) => ({ key: entry.key, label: entry.label }))} />
          <p className="ui-muted">Struka: {professionName(type.profession)}. Počinje na nivou 1, sa 5 mjesta za inženjere.</p>
          {describePerk(type.key) ? <p className="ui-muted">{describePerk(type.key)}</p> : null}
          <input type="text" maxLength={60} value={name} aria-label="Ime nove razvojne kompanije" aria-invalid={isTaken}
            onChange={(event) => setDraftName(event.target.value)} />
          <GameButton type="submit" disabled={!canBuild || isBusy || trimmed === '' || isTaken}>
            {isBusy ? 'Otvaranje...' : canBuild ? `Otvori · ${formatEur(type.buildCost)}` : `${shortageText('development')} · ${formatEur(type.buildCost)}`}
          </GameButton>
          {isTaken ? <p className="so-note is-error">Razvojna kompanija sa ovim imenom već postoji.</p> : null}
        </form>
      )}
      {locked.length > 0 ? (
        <details className="ks-city-explain" open>
          <summary>Zaključane vrste ({locked.length})</summary>
          <ul>{locked.map((entry) => <li key={entry.key}><strong>{entry.label}</strong>: {describeLock(entry)}</li>)}</ul>
        </details>
      ) : null}
      {DEVELOPMENT_EXPLANATIONS.map((item) => (
        <details key={item.title} className="ks-city-explain"><summary>{item.title}</summary>{item.body}</details>
      ))}
    </GamePanel>
  );
}

export default CityDevelopmentBuild;
