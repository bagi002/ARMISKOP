import { useCallback, useState } from 'react';
import { useConfirm } from '../ui';
import useForeignDialogOpen from '../../hooks/useForeignDialogOpen';
import { useTutorial } from '../../tutorial/TutorialContext';
import TutorialOfferModal from './TutorialOfferModal';
import TutorialSpotlight from './TutorialSpotlight';

// Host tutorijala u partiji: ponuda + spotlight (REQ-SW-682, REQ-SW-683).
// Dok je otvoren drugi modalni sloj (depeša, hronika, prelaz poteza), spotlight se sklanja (REQ-SW-1090).
function TutorialHost() {
  const tutorial = useTutorial();
  const confirm = useConfirm();
  const [confirmingSkip, setConfirmingSkip] = useState(false);
  const isRunning = tutorial.phase === 'running';
  const isCovered = useForeignDialogOpen(isRunning && !confirmingSkip);

  const requestSkip = useCallback(async () => {
    if (tutorial.isScreenHelp) {
      tutorial.skipAll();
      return;
    }
    setConfirmingSkip(true);
    const ok = await confirm({
      title: 'Preskočiti tutorijal?',
      message: 'Obilazak će se zatvoriti. Od ovog koraka ga nastavljaš iz menija pauze: Esc ili dugme Pauza, pa Tutorijal.',
      confirmLabel: 'Preskoči',
      cancelLabel: 'Nastavi obilazak'
    });
    setConfirmingSkip(false);
    if (ok) tutorial.skipAll();
  }, [confirm, tutorial]);

  if (!tutorial.enabled) return null;

  return (
    <>
      <TutorialOfferModal
        isOpen={tutorial.phase === 'offer'}
        onAccept={tutorial.accept}
        onDecline={tutorial.decline}
      />
      {isRunning && !confirmingSkip && !isCovered ? (
        <TutorialSpotlight
          isScreenHelp={tutorial.isScreenHelp}
          step={tutorial.step}
          index={tutorial.index}
          total={tutorial.total}
          targetEl={tutorial.targetEl}
          targetReady={tutorial.targetReady}
          targetMissing={tutorial.targetMissing}
          onNext={tutorial.next}
          onBack={tutorial.back}
          onSkip={requestSkip}
        />
      ) : null}
    </>
  );
}

export default TutorialHost;
