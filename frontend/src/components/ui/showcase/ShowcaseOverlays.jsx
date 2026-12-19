import { useState } from 'react';
import { ConfirmDialog, GameButton, GameModal, GamePanel, useToast } from '..';

// Pregled komponenti: modal, potvrda i obavjestenja (REQ-SW-571, REQ-SW-952, samo dev).
function ShowcaseOverlays() {
  const [isModalOpen, setModalOpen] = useState(false);
  const [isConfirmOpen, setConfirmOpen] = useState(false);
  const [isSideOpen, setSideOpen] = useState(false);
  const [isBusy, setBusy] = useState(false);
  const { notify } = useToast();
  const remove = () => {
    setBusy(true);
    setTimeout(() => { setBusy(false); setConfirmOpen(false); notify({ title: 'Obrisano', tone: 'red' }); }, 1500);
  };

  return (
    <GamePanel eyebrow="GameModal · ConfirmDialog · Toast" title="Prozori i obavještenja">
      <div className="ui-showcase-row">
        <GameButton onClick={() => setModalOpen(true)}>Otvori dosije</GameButton>
        <GameButton onClick={() => setSideOpen(true)}>Otvori bočni panel</GameButton>
        <GameButton variant="danger" onClick={() => setConfirmOpen(true)}>Obriši partiju</GameButton>
        <GameButton onClick={() => notify({ title: 'Potez završen', message: 'Potez 13 · April 1967', tone: 'gold' })}>Toast: info</GameButton>
        <GameButton onClick={() => notify({ title: 'Ugovor potpisan', message: 'Isporuka za 2 poteza.', tone: 'green' })}>Toast: uspjeh</GameButton>
        <GameButton onClick={() => notify({ title: 'Odbijeno', message: 'Samo vlasnik države može to uraditi.', tone: 'red' })}>Toast: greška</GameButton>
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
        <p>Vlada države Beta nudi primirje na sadašnjoj liniji fronta, uz razmjenu zarobljenika.</p>
      </GameModal>
      <GameModal isOpen={isSideOpen} size="side" eyebrow="Bočni panel" title="Detalj vojske" onClose={() => setSideOpen(false)}>
        <p>Stranica iza panela ostaje dostupna. Esc zatvara panel i vraća fokus na dugme.</p>
      </GameModal>
      <ConfirmDialog
        isOpen={isConfirmOpen}
        isBusy={isBusy}
        title="Obrisati partiju?"
        message="Partija i sva njena istorija biće trajno obrisani."
        confirmLabel="Obriši"
        tone="red"
        onConfirm={remove}
        onCancel={() => setConfirmOpen(false)}
      />
    </GamePanel>
  );
}

export default ShowcaseOverlays;
