import { useState } from 'react';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { GameButton, GameModal } from '../../ui';

// Prebacivanje naoruzanja iz Rezerve u izabranu jedinicu (#366): izbor vrste, a kolicina se
// bira u postojecem modalu za prebacivanje (cilj je unaprijed izabran). Naruceno naoruzanje uvijek stize u Rezervu.
function ArmyNodeReserveTransfer({ unit, reserveStacks, onPick }) {
  const [isOpen, setIsOpen] = useState(false);
  const hasStacks = reserveStacks.length > 0;
  const pick = (stack) => {
    setIsOpen(false);
    onPick(stack, unit.id);
  };

  return (
    <>
      <GameButton variant="primary" disabled={!hasStacks} title={hasStacks ? 'Prebaci naoružanje iz Rezerve u ovu jedinicu' : 'Rezerva je prazna'} onClick={() => setIsOpen(true)}>
        Prebaci iz Rezerve
      </GameButton>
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
