import { GameButton } from '../../ui';

// Grupisanje naoruzanja po tipu (REQ-SW-895): komadi se mijenjaju medju jedinicama iste zone, komad za komad,
// pa svaka jedinica ima sto manje razlicitih tipova; kolicine i popunjenost ostaju iste.
function ArmyConsolidateWeaponsButton({ node, isSaving = false, onConsolidateWeapons }) {
  if (!onConsolidateWeapons || node.isDefault) return null;
  const scopeLabel = node.isArmyRoot ? 'cijele vojske' : node.type === 'holding' ? 'jedinica ovog holdinga' : 'ove jedinice';
  return (
    <GameButton
      variant="ghost"
      disabled={isSaving}
      title={`Grupisi naoruzanje ${scopeLabel} po tipu: sto manje razlicitih tipova po jedinici, komad za komad, bez promjene kolicina`}
      onClick={() => onConsolidateWeapons(node)}
    >
      Grupisi naoruzanje po tipu
    </GameButton>
  );
}

export default ArmyConsolidateWeaponsButton;
