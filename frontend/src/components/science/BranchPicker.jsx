import { GameButton } from '../ui';

// Izbor grane centra (REQ-SW-1624). Kad vlada vodi budžet ili ulaganja prosvjete, granu bira vlada.
function BranchPicker({ center, branches, isBusy, canEdit, onSelect }) {
  if (center.isGovernmentLed) {
    return <p className="ui-muted">Granu bira vlada: {branches.find((branch) => branch.key === center.branch)?.label}.</p>;
  }
  return (
    <div className="science-branch-picker" role="group" aria-label={`Grana: ${center.name}`}>
      {branches.map((branch) => (
        <GameButton key={branch.key} size="small" aria-pressed={branch.key === center.branch} disabled={!canEdit || isBusy}
          title={`Djeluje na ${branch.affects}`} onClick={() => { if (branch.key !== center.branch) onSelect(branch.key); }}>
          {branch.label}
        </GameButton>
      ))}
    </div>
  );
}

export default BranchPicker;
