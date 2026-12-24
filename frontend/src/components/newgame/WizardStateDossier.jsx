import { useMemo } from 'react';
import { evaluateStartDifficulty } from '../../../../shared/game/startDifficulty.js';
import { buildNeighborRows, buildStartFacts, describeFirstGoal, describeSlotKind } from '../../utils/newGameStateProfile';
import LibraryFacts from '../home/LibraryFacts';
import { GameButton, GamePanel } from '../ui';

function Difficulty({ difficulty }) {
  return (
    <section className={`ng-difficulty is-${difficulty.key}`} aria-label="Težina početka">
      <h3>Težina: <strong>{difficulty.label}</strong> <span className="ng-difficulty-marks" aria-hidden="true">{'▮'.repeat(difficulty.rank)}{'▯'.repeat(3 - difficulty.rank)}</span></h3>
      <ul>
        {difficulty.reasons.map((reason) => (
          <li key={reason.text} className={`is-${reason.tone}`}>
            <span aria-hidden="true">{reason.tone === 'bad' ? '▲' : '✓'}</span>
            <span>{reason.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Izabrana država (REQ-SW-1438): težina sa razlozima, polazno stanje, susjedi i prvi cilj. Bez podataka nema ocjene.
function WizardStateDossier({ template, slot, startYear, neighbors, onLead, onStartNow, isSaving }) {
  const difficulty = useMemo(() => evaluateStartDifficulty(template, slot, neighbors), [template, slot, neighbors]);
  const facts = useMemo(() => buildStartFacts(template, slot), [template, slot]);
  const rows = useMemo(() => buildNeighborRows(template, slot, neighbors), [template, slot, neighbors]);
  const goal = describeFirstGoal(template, slot, startYear);
  return (
    <GamePanel as="aside" main className="ng-dossier" aria-label="Izabrana država" aria-live="polite">
      <header>
        <h2>{slot.label}</h2>
        <p>{describeSlotKind(slot)}</p>
        {slot.hint ? <p className="ng-hint">{slot.hint}</p> : null}
      </header>
      {difficulty ? <Difficulty difficulty={difficulty} /> : null}
      <LibraryFacts facts={facts} />
      {rows.length ? (
        <section className="ng-neighbors" aria-label="Susjedi">
          <h3>Susjedi: {rows.length}</h3>
          <ul>
            {rows.map((row) => <li key={row.name}><span>{row.name}</span><span className={`is-${row.tone}`}>{row.level} <b>{row.relation}</b></span></li>)}
          </ul>
        </section>
      ) : null}
      <section className="ng-first-goal" aria-label="Prvi cilj">
        <h3>Prvi cilj: {goal.title}</h3>
        <p>{goal.text}</p>
      </section>
      <div className="ng-dossier-actions">
        <GameButton variant="primary" shortcut="Enter" onClick={onLead} disabled={isSaving}>Vodi ovu državu</GameButton>
        <GameButton onClick={onStartNow} busy={isSaving} busyLabel="Kreiranje…" title="Partija dobija ime i početnu godinu scenarija.">Započni odmah</GameButton>
      </div>
    </GamePanel>
  );
}

export default WizardStateDossier;
