import { useState } from 'react';
import { dismissGuide, isGuideDismissed, resolveModeGuide } from '../../utils/modeGuideUi';
import { GameButton, GamePanel } from '../ui';

// Objasnjenje pravila poteza po modu (REQ-SW-584): vidljivo dok ga igrac jednom ne zatvori.
function ModeGuide({ mode }) {
  const guide = resolveModeGuide(mode);
  const [isHidden, setHidden] = useState(() => isGuideDismissed(mode));
  if (!guide || isHidden) return null;

  const close = () => {
    dismissGuide(mode);
    setHidden(true);
  };

  return (
    <GamePanel className="hq-guide" data-tour="hq-guide" eyebrow="Brifing" title={guide.title} accent="blue">
      <dl className="hq-guide-list">
        {guide.items.map((item) => (
          <div key={item.key}>
            <dt>{item.title}</dt>
            <dd>{item.text}</dd>
          </div>
        ))}
      </dl>
      <GameButton variant="ghost" size="small" onClick={close}>Razumijem, ne prikazuj vise</GameButton>
    </GamePanel>
  );
}

export default ModeGuide;
