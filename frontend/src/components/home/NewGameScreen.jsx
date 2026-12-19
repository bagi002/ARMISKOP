import { useNavigate } from 'react-router-dom';
import { buildNewGamePath } from '../../utils/gameModeUi';
import GameModePicker from './GameModePicker';

function NewGameScreen({ onBack }) {
  const navigate = useNavigate();
  return (
    <section className="mm-screen mm-new-game" aria-labelledby="mm-new-game-title">
      <header className="mm-screen-head">
        <button type="button" className="mm-back" onClick={onBack}>‹ Nazad</button>
        <h2 id="mm-new-game-title">Nova igra</h2>
        <p>Izaberi kako želiš da igraš.</p>
      </header>
      <GameModePicker linkTo={buildNewGamePath} onChoose={(mode) => navigate(buildNewGamePath(mode))} onBack={onBack} />
    </section>
  );
}

export default NewGameScreen;
