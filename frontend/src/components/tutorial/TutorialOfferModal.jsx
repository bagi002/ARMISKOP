import { GameButton, GameModal } from '../ui';

// Modal ponude tutorijala pri prvom ulasku (REQ-SW-682).
function TutorialOfferModal({ isOpen, onAccept, onDecline }) {
  return (
    <GameModal
      isOpen={isOpen}
      eyebrow="Brifing"
      title="Zelis li tutorijal?"
      subtitle="Kratki vođeni obilazak pokazuje gdje je sta u partiji — Srediste, meni, drzava, vojske, diplomatija. Mozes ga kasnije ponovo pokrenuti iz Pauza."
      onClose={onDecline}
      footer={(
        <>
          <GameButton variant="ghost" onClick={onDecline}>Ne, hvala</GameButton>
          <GameButton variant="primary" onClick={onAccept}>Da, pokreni</GameButton>
        </>
      )}
    >
      <p className="tutorial-offer-copy">
        Tour ne izvrsava naredbe umjesto tebe. Samo ističe elemente i otvara ekrane dok pritisnes Dalje.
      </p>
    </GameModal>
  );
}

export default TutorialOfferModal;
