import { useState } from 'react';
import { ConfirmDialog, GameButton, GameModal, GamePanel, useToast } from '..';

// Pregled komponenti: modal, potvrda i obavjestenja (REQ-SW-571, samo dev).
function ShowcaseOverlays() {
  const [isModalOpen, setModalOpen] = useState(false);
  const [isConfirmOpen, setConfirmOpen] = useState(false);
  const { notify } = useToast();

  return (
    <GamePanel eyebrow="GameModal · ConfirmDialog · Toast" title="Prozori i obavjestenja">
      <div className="ui-showcase-row">
        <GameButton onClick={() => setModalOpen(true)}>Otvori dosije</GameButton>
        <GameButton variant="danger" onClick={() => setConfirmOpen(true)}>Obrisi partiju</GameButton>
        <GameButton onClick={() => notify({ title: 'Potez zavrsen', message: 'Potez 13 · April 1967', tone: 'gold' })}>Toast: info</GameButton>
        <GameButton onClick={() => notify({ title: 'Ugovor potpisan', message: 'Isporuka za 2 poteza.', tone: 'green' })}>Toast: uspjeh</GameButton>
        <GameButton onClick={() => notify({ title: 'Odbijeno', message: 'Samo vlasnik drzave moze to uraditi.', tone: 'red' })}>Toast: greska</GameButton>
      </div>
      <GameModal
        isOpen={isModalOpen}
        eyebrow="Depesa · Potez 12"
        title="Ponuda primirja"
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <GameButton variant="ghost" onClick={() => setModalOpen(false)}>Kasnije</GameButton>
            <GameButton variant="danger" onClick={() => setModalOpen(false)}>Odbij</GameButton>
            <GameButton variant="primary" onClick={() => setModalOpen(false)}>Prihvati</GameButton>
          </>
        }
      >
        <p>Vlada drzave Beta nudi primirje na sadasnjoj liniji fronta, uz razmjenu zarobljenika.</p>
      </GameModal>
      <ConfirmDialog
        isOpen={isConfirmOpen}
        title="Obrisati partiju?"
        message="Partija i sva njena istorija bice trajno obrisani."
        confirmLabel="Obrisi"
        tone="red"
        onConfirm={() => { setConfirmOpen(false); notify({ title: 'Obrisano', tone: 'red' }); }}
        onCancel={() => setConfirmOpen(false)}
      />
    </GamePanel>
  );
}

export default ShowcaseOverlays;
