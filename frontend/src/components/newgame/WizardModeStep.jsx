import { useEffect, useMemo, useRef } from 'react';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import { GAME_MODES } from '../../utils/gameModeUi';
import GameModeIcon from '../home/GameModeIcon';

// Korak 1: mod igre kao plocice glavnog menija (REQ-SW-579); Enter bira i ide dalje, Esc nazad.
function WizardModeStep({ mode, onChoose, onBack }) {
  const tileRefs = useRef([]);
  const items = useMemo(() => GAME_MODES.map((entry) => ({ key: entry.key, mode: entry })), []);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate: (item) => onChoose(item.key), onBack });

  useEffect(() => {
    const index = items.findIndex((item) => item.key === mode);
    if (index >= 0) setSelectedIndex(index);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    tileRefs.current[selectedIndex]?.focus({ preventScroll: true });
  }, [selectedIndex]);

  return (
    <div className="mm-tiles">
      {items.map((item, index) => (
        <button key={item.key} type="button" ref={(element) => { tileRefs.current[index] = element; }}
          className={`mm-tile${index === selectedIndex ? ' is-selected' : ''}`} style={{ '--mm-delay': `${index * 70}ms` }}
          onMouseEnter={() => setSelectedIndex(index)} onClick={() => onChoose(item.key)}>
          {item.mode.isBeta ? <span className="mm-tile-ribbon">Beta</span> : null}
          <GameModeIcon modeKey={item.key} />
          <span className="mm-tile-title">{item.mode.title}</span>
          <span className="mm-tile-players">{item.mode.players}</span>
          <span className="mm-tile-summary">{item.mode.summary}</span>
        </button>
      ))}
    </div>
  );
}

export default WizardModeStep;
