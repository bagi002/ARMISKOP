import { useMemo } from 'react';
import { buildWizardSummary } from '../../utils/newGameSummaryUi';
import { suggestGameName } from '../../utils/newGameName';
import { fieldElementId } from '../../utils/newGameWizardState';
import { useUiStyle } from '../../context/UiStyleContext';
import { describeFirstGoal, findChosenSlot } from '../../utils/newGameStateProfile';
import LibraryPreview from '../home/LibraryPreview';
import { FormField, GameButton, GamePanel } from '../ui';
import { START_YEAR_MAX, START_YEAR_MIN } from '../../../../shared/game/index.js';

const fieldError = (wizard, field) => (wizard.errorField === field ? wizard.error : '');

function SummaryAssignments({ summary }) {
  if (summary.isSingle) {
    const states = summary.players[0]?.states ?? [];
    return (
      <div className="ng-summary-assign">
        <span className="ng-summary-label">Tvoja država</span>
        <strong>{states.join(', ') || '—'}</strong>
      </div>
    );
  }
  return (
    <ul className="ng-summary-players" aria-label="Dodjela država">
      {summary.players.map((player) => (
        <li key={player.key} style={{ '--ng-owner-color': player.color }}>
          <span className="ng-summary-player">{player.name}</span>
          <span>{player.states.join(', ') || '—'}</span>
        </li>
      ))}
    </ul>
  );
}

function describeRole(slot) {
  if (slot.kind === 'confederation') return `${slot.name} je konfederacija od ${slot.memberCount} članica. ${slot.hint}`;
  if (slot.kind === 'member') return `${slot.name} je u konfederaciji ${slot.confederationName}. ${slot.hint}`;
  return `Vodiš državu ${slot.name}.`;
}

// Kratak uvod (REQ-SW-1438): ko si, kada počinje partija i prvi cilj iz scenarija.
function StartIntro({ wizard, summary }) {
  const slot = findChosenSlot(wizard.template, wizard.control);
  if (!slot) return null;
  const goal = describeFirstGoal(wizard.template, slot, Number(wizard.startYear));
  return (
    <section className="ng-intro" aria-label="Uvod">
      <p>
        {summary.startYear ? `Januar ${summary.startYear}. ` : ''}
        {describeRole(slot)}
      </p>
      <p><strong>Prvi cilj: {goal.title}.</strong> {goal.text}</p>
    </section>
  );
}

// Korak 4 "Pregled" (REQ-SW-579, REQ-SW-961): ime partije (predlog po državi i godini, REQ-SW-1460), početna godina i
// sažetak koji prikazuje tačno ono što se šalje: naziv, godinu, način igre, scenario i dodjelu država.
function WizardBriefingStep({ wizard, actions }) {
  const desk = useUiStyle() === 'komanda';
  const summary = useMemo(() => buildWizardSummary(wizard), [wizard]);
  return (
    <div className="ng-briefing">
      <div className="ng-briefing-form">
        <FormField label="Ime partije" help={`Prazno ime postaje „${suggestGameName(wizard)}“.`}>
          <input id={fieldElementId('name')} type="text" value={wizard.name} maxLength={120} onChange={(event) => actions.setName(event.target.value)} />
        </FormField>
        <FormField label="Početna godina" required help={`Od ${START_YEAR_MIN} do ${START_YEAR_MAX}.`} error={fieldError(wizard, 'startYear')}>
          <input id={fieldElementId('startYear')} type="number" inputMode="numeric" min={START_YEAR_MIN} max={START_YEAR_MAX} value={wizard.startYear}
            onChange={(event) => actions.setStartYear(event.target.value)} />
        </FormField>
        <GameButton variant="primary" shortcut="Enter" onClick={actions.next} busy={wizard.isSaving} busyLabel="Kreiranje…">Započni partiju</GameButton>
      </div>
      <GamePanel as="aside" main className="ng-summary" aria-label="Pregled partije" aria-live="polite">
        <span className="ng-summary-eyebrow">{summary.modeTitle} · {summary.scenarioName}</span>
        <h3 className="ng-summary-title">{summary.name}</h3>
        <dl className="mm-library-facts ng-summary-facts">
          <div><dt>Početna godina</dt><dd className="is-numeric">{summary.startYear || '—'}</dd></div>
          <div><dt>Način igre</dt><dd>{summary.modeTitle}</dd></div>
          <div><dt>Scenarij</dt><dd>{summary.scenarioName}</dd></div>
        </dl>
        <SummaryAssignments summary={summary} />
        {summary.isSingle ? <StartIntro wizard={wizard} summary={summary} /> : null}
        {desk && wizard.template.id ? <LibraryPreview mapId={wizard.template.id} caption="Početna karta scenarija" /> : null}
        <p className="ng-summary-note">Ostale države vode njihove vlade.</p>
      </GamePanel>
    </div>
  );
}

export default WizardBriefingStep;
