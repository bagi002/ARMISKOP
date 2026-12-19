import { GameButton, GameModal } from '../ui';

// Modal ponude tutorijala pri prvom ulasku (REQ-SW-682, REQ-SW-1090).
function TutorialOfferModal({ isOpen, onAccept, onDecline }) {
  return (
    <GameModal
      isOpen={isOpen}
      eyebrow="Brifing"
      title="Želiš li tutorijal?"
      subtitle="Kratak vođeni obilazak HUD-a, Središta, lijeve navigacije, mape i kontrole poteza. Kasnije ga ponovo otvaraš iz menija pauze."
      onClose={onDecline}
      footer={(
        <>
          <GameButton variant="ghost" onClick={onDecline}>Ne, hvala</GameButton>
          <GameButton variant="primary" onClick={onAccept} data-autofocus="">Pokreni obilazak</GameButton>
        </>
      )}
    >
      <p className="tutorial-offer-copy">
        Obilazak ne izvršava naredbe umjesto tebe. Samo ističe dijelove ekrana i otvara ekrane dok pritiskaš Dalje.
      </p>
    </GameModal>
  );
}

export default TutorialOfferModal;
