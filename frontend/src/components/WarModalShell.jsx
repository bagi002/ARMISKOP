import GameModal from './ui/GameModal';

// Omotac ratnih i upravljackih modala (REQ-SW-590): GameModal sa nadnaslovom (kicker); dok radnja traje
// (isBusy) modal se ne zatvara. `className` nosi sirinu modala (npr. carobnjak mira).
function WarModalShell({ kicker, title, isBusy, onClose, className = '', children }) {
  return (
    <GameModal isOpen eyebrow={kicker} title={title} onClose={isBusy ? undefined : onClose} className={className}>
      {children}
    </GameModal>
  );
}

export default WarModalShell;
