import { useState } from 'react';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { GameButton, GameModal } from '../../ui';

// Prebacivanje naoruzanja iz Rezerve u izabranu jedinicu (#366): izbor vrste, a kolicina se
// bira u postojecem modalu za prebacivanje (cilj je unaprijed izabran). Naruceno naoruzanje uvijek stize u Rezervu.
// renderTrigger mijenja dugme redom spiska radnji u ploci Rasporeda (REQ-SW-1417).
function ArmyNodeReserveTransfer({ unit, reserveStacks, onPick, isMain = true, renderTrigger = null }) {
  const [isOpen, setIsOpen] = useState(false);
  const hasStacks = reserveStacks.length > 0;
  const pick = (stack) => {
    setIsOpen(false);
    onPick(stack, unit.id);
  };

  const open = () => setIsOpen(true);

  return (
    <>
      {renderTrigger ? renderTrigger({ hasStacks, open }) : (
        <GameButton variant={isMain ? 'primary' : 'ghost'} disabled={!hasStacks} title={hasStacks ? 'Prebaci naoružanje iz Rezerve u ovu jedinicu' : 'Rezerva je prazna'} onClick={open}>
          Prebaci iz Rezerve
        </GameButton>
      )}
      {isOpen ? (
        <GameModal isOpen eyebrow="Vojska" title="Prebaci iz Rezerve" subtitle={`Cilj: ${unit.name ?? 'jedinica'}`} onClose={() => setIsOpen(false)}>
          <ul className="army-reserve-pick-list">
            {reserveStacks.map((stack) => (
              <li key={stack.id}>
                <GameButton variant="ghost" onClick={() => pick(stack)}>
                  {stack.name} · {stack.categoryLabel ?? stack.category} · {formatRoundedNumber(stack.quantity)} kom
                </GameButton>
              </li>
            ))}
          </ul>
        </GameModal>
      ) : null}
    </>
  );
}

export default ArmyNodeReserveTransfer;
