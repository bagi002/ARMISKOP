import GameButton from './GameButton';
import GameModal from './GameModal';

// Potvrda igre umjesto potvrde pregledaca: Enter potvrdjuje (fokus je na potvrdi), Esc odustaje (REQ-SW-571).
// Dok je radnja u toku (`isBusy`) potvrda je zauzeta, a prozor se ne zatvara.
function ConfirmDialog({ isOpen, title, message, confirmLabel = 'Potvrdi', cancelLabel = 'Odustani', tone, isBusy, uiStyle, onConfirm, onCancel }) {
  return (
    <GameModal
      isOpen={isOpen}
      eyebrow="Potvrda"
      title={title}
      tone={tone}
      uiStyle={uiStyle}
      onClose={isBusy ? undefined : onCancel}
      footer={
        <>
          <GameButton variant="ghost" onClick={onCancel} disabled={isBusy}>{cancelLabel}</GameButton>
          <GameButton variant={tone === 'red' ? 'danger' : 'primary'} onClick={onConfirm} busy={Boolean(isBusy)} data-autofocus shortcut="Enter">
            {confirmLabel}
          </GameButton>
        </>
      }
    >
      {message}
    </GameModal>
  );
}

export default ConfirmDialog;
