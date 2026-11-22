import { useCallback, useState } from 'react';
import { useConfirm } from '../ui';
import { useTutorial } from '../../tutorial/TutorialContext';
import TutorialOfferModal from './TutorialOfferModal';
import TutorialSpotlight from './TutorialSpotlight';

// Host tutorijala u partiji: ponuda + spotlight (REQ-SW-682, REQ-SW-683).
function TutorialHost() {
  const tutorial = useTutorial();
  const confirm = useConfirm();
  const [confirmingSkip, setConfirmingSkip] = useState(false);

  const requestSkip = useCallback(async () => {
    setConfirmingSkip(true);
    const ok = await confirm({
      title: 'Preskoci tutorijal?',
      message: 'Obilazak ce se zatvoriti. Mozes ga ponovo pokrenuti iz menija pauze.',
      confirmLabel: 'Preskoci',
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
      {tutorial.phase === 'running' && !confirmingSkip ? (
        <TutorialSpotlight
          step={tutorial.step}
          index={tutorial.index}
          total={tutorial.total}
          targetEl={tutorial.targetEl}
          targetReady={tutorial.targetReady}
          onNext={tutorial.next}
          onBack={tutorial.back}
          onSkip={requestSkip}
        />
      ) : null}
    </>
  );
}

export default TutorialHost;
