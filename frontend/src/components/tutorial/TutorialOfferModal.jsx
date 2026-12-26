import { GameButton, GameModal } from '../ui';

// Modal ponude tutorijala pri prvom ulasku (REQ-SW-682, REQ-SW-1090).
function TutorialOfferModal({ isOpen, onAccept, onDecline }) {
  return (
    <GameModal
      isOpen={isOpen}
      eyebrow="Brifing"
      title="Želiš li tutorijal?"
      subtitle="Obilazak Središta, gornjeg komandnog menija, mape i kontrole poteza. Kasnije ga otvaraš iz menija pauze, a znak „?“ objašnjava samo otvoreni ekran."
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
