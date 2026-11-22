import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import { GAME_MODES, buildNewGamePath, isGameModeAvailable } from '../../utils/gameModeUi';
import GameModeIcon from './GameModeIcon';

function ModeTileBody({ mode, isAvailable }) {
  return (
    <>
      {isAvailable ? (mode.isBeta ? <span className="mm-tile-ribbon">Beta</span> : null) : <span className="mm-tile-ribbon">Uskoro</span>}
      <GameModeIcon modeKey={mode.key} />
      <span className="mm-tile-title">{mode.title}</span>
      <span className="mm-tile-players">{mode.players}</span>
      <span className="mm-tile-summary">{mode.summary}</span>
    </>
  );
}

// Ekran "Nova igra": cetiri moda kao velike plocice; Esc ili "Nazad" vraca u glavni meni (REQ-SW-569).
function NewGameScreen({ onBack }) {
  const navigate = useNavigate();
  const tileRefs = useRef([]);
  const items = useMemo(
    () => GAME_MODES.map((mode) => ({ key: mode.key, mode, disabled: !isGameModeAvailable(mode), to: buildNewGamePath(mode.key) })),
    []
  );
  const onActivate = useCallback((item) => navigate(item.to), [navigate]);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate, onBack });

  useEffect(() => {
    tileRefs.current[selectedIndex]?.focus({ preventScroll: true });
  }, [selectedIndex]);

  return (
    <section className="mm-screen mm-new-game" aria-labelledby="mm-new-game-title">
      <header className="mm-screen-head">
        <button type="button" className="mm-back" onClick={onBack}>‹ Nazad</button>
        <h2 id="mm-new-game-title">Nova igra</h2>
        <p>Izaberi kako zelis da igras.</p>
      </header>
      <div className="mm-tiles">
        {items.map((item, index) => {
          const className = `mm-tile${index === selectedIndex ? ' is-selected' : ''}${item.disabled ? ' is-disabled' : ''}`;
          const shared = {
            className,
            ref: (element) => { tileRefs.current[index] = element; },
            onMouseEnter: () => !item.disabled && setSelectedIndex(index),
            style: { '--mm-delay': `${index * 70}ms` }
          };
          return item.disabled ? (
            <div key={item.key} aria-disabled="true" {...shared}><ModeTileBody mode={item.mode} isAvailable={false} /></div>
          ) : (
            <Link key={item.key} to={item.to} {...shared}><ModeTileBody mode={item.mode} isAvailable /></Link>
          );
        })}
      </div>
    </section>
  );
}

export default NewGameScreen;
