import BattleForceSelectionTree from './BattleForceSelectionTree';

function ForceColumn({ title, tone, forces, selectedGroupIds, summary, onChange, isBusy, emptyLabel }) {
  return (
    <section className={`battle-force-column ${tone}`}>
      <header>
        <h4>{title}</h4>
        <span>
          {summary.unitCount} jedinica / {summary.quantity} kom.
        </span>
      </header>
      <BattleForceSelectionTree
        forces={forces}
        selectedGroupIds={selectedGroupIds}
        onChange={onChange}
        isBusy={isBusy}
        emptyLabel={emptyLabel}
      />
    </section>
  );
}

function BattleWizardForcesStep({
  attackerForces,
  defenderForces,
  attackerSummary,
  defenderSummary,
  draft,
  onChange,
  isBusy
}) {
  return (
    <div className="battle-wizard-panel battle-forces-grid">
      <ForceColumn
        title="Napadacke snage"
        tone="attacker"
        forces={attackerForces}
        selectedGroupIds={draft.attackerGroupIds}
        summary={attackerSummary}
        onChange={(attackerGroupIds) => onChange({ attackerGroupIds })}
        isBusy={isBusy}
        emptyLabel="Izaberi vodeceg napadaca u prvom koraku."
      />
      <ForceColumn
        title="Odbrambene snage"
        tone="defender"
        forces={defenderForces}
        selectedGroupIds={draft.defenderGroupIds}
        summary={defenderSummary}
        onChange={(defenderGroupIds) => onChange({ defenderGroupIds })}
        isBusy={isBusy}
        emptyLabel="Izaberi ciljanu odbrambenu drzavu u prvom koraku."
      />
    </div>
  );
}

export default BattleWizardForcesStep;
