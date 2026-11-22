import ArmyNodeHeader from './node/ArmyNodeHeader';
import { GameButton, GameModal } from '../ui';

// Bocni panel cvora (REQ-SW-502): uvijek zatvoriv (Esc / klik van / ESC dugme) da backdrop ne
// blokira cijeli UI dok traje druga radnja; akcije i dalje zatvaraju panel prije svog modala.
function ArmyNodePopup({ commandCenter, nodeActions, isSaving, onOpenWeapons, onClose }) {
  const closeThen = (handler) => (...args) => { onClose(); return handler(...args); };
  const actions = Object.fromEntries(Object.entries(nodeActions).map(([key, handler]) =>
    [key, typeof handler === 'function' ? closeThen(handler) : handler]));
  return <GameModal isOpen size="side" eyebrow="Raspored vojske" title="Detalji cvora" onClose={onClose}
    footer={<GameButton disabled={isSaving} onClick={closeThen(onOpenWeapons)}>Naoruzanje cvora →</GameButton>}>
    <ArmyNodeHeader commandCenter={commandCenter} nodeActions={actions} isSaving={isSaving}
      onSelectCategory={(category) => closeThen(onOpenWeapons)({ cat: category })} />
  </GameModal>;
}

export default ArmyNodePopup;
