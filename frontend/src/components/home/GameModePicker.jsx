import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useUiStyle } from '../../context/UiStyleContext';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import { GAME_MODES, isGameModeAvailable } from '../../utils/gameModeUi';
import GameModeIcon from './GameModeIcon';

const ITEMS = GAME_MODES.map((mode) => ({ key: mode.key, mode, disabled: !isGameModeAvailable(mode) }));

function ModeTileBody({ item, desk }) {
  const { mode, disabled } = item;
  return (
    <>
      {disabled ? <span className="mm-mode-status">{desk ? 'Kreiranje pauzirano' : 'Uskoro'}</span> : mode.isBeta && !desk ? <span className="mm-tile-ribbon">Beta</span> : null}
      <GameModeIcon modeKey={mode.key} />
      <span className="mm-tile-title">{mode.title}{desk && mode.isBeta ? <> <span className="mm-tile-beta">Beta</span></> : null}</span>
      <span className="mm-tile-players">{mode.players}</span>
      <span className="mm-tile-summary">{mode.summary}</span>
    </>
  );
}

// Zajednicki izbor moda za glavni meni i carobnjak (REQ-SW-569/579).
function GameModePicker({ mode, onChoose, onBack, linkTo }) {
  const desk = useUiStyle() === 'komanda';
  const tileRefs = useRef([]);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(ITEMS, {
    onActivate: (item) => onChoose(item.key),
    onBack
  });

  useEffect(() => {
    const index = ITEMS.findIndex((item) => item.key === mode && !item.disabled);
    if (index >= 0) setSelectedIndex(index);
  }, [mode, setSelectedIndex]);

  useEffect(() => {
    tileRefs.current[selectedIndex]?.focus({ preventScroll: true });
  }, [selectedIndex]);

  return (
    <div className="mm-tiles mm-mode-tiles">
      {ITEMS.map((item, index) => {
        const body = <ModeTileBody item={item} desk={desk} />;
        if (item.disabled) {
          return <div key={item.key} className="mm-tile is-disabled" aria-disabled="true">{body}</div>;
        }
        const props = {
          className: `mm-tile${index === selectedIndex ? ' is-selected' : ''}`,
          ref: (element) => { tileRefs.current[index] = element; },
          onFocus: () => setSelectedIndex(index),
          onMouseEnter: () => setSelectedIndex(index),
          style: { '--mm-delay': `${index * 70}ms` }
        };
        return linkTo ? (
          <Link key={item.key} to={linkTo(item.key)} {...props}>{body}</Link>
        ) : (
          <button key={item.key} type="button" onClick={() => onChoose(item.key)} {...props}>{body}</button>
        );
      })}
    </div>
  );
}

export default GameModePicker;
