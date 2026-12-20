import { Link } from 'react-router-dom';
import { cityPath, statePath } from '../../utils/cityEconomyUi';
import { resolveStateColor } from '../../utils/stateOverviewUi';
import { resolveStateEyebrow } from '../../utils/playerStateUi';
import StateOwnerChip from '../StateOwnerChip';
import { Chip, GameButton, StatTile } from '../ui';

function StateLinks({ simulationId, state }) {
  if (state.confederation) {
    return (
      <span>
        Članica konfederacije <Link to={statePath(simulationId, state.confederation.id)}>{state.confederation.name}</Link>
      </span>
    );
  }
  if (!state.members?.length) return null;
  return (
    <span className="sc-members">
      <span>Članice</span>
      {state.members.map((member) => (
        <Link key={member.id} to={statePath(simulationId, member.id)} className="sc-member" style={{ '--member-color': resolveStateColor(member) }}>
          {member.name}
        </Link>
      ))}
    </span>
  );
}

// Ostale države koje igrač vodi (konfederacija i republika, REQ-SW-612/613) kao linkovi, isto kao u Središtu.
// Izbor države je i u HUD-u; ova stranica samo pokazuje gdje se još može preći.
function OtherOwnedStates({ links }) {
  const others = links.filter((link) => !link.isCurrent);
  if (!others.length) return null;
  return (
    <span className="sc-other-states">
      <span>Vodiš i</span>
      <ul aria-label="Ostale države koje vodiš">
        {others.map((link) => <li key={link.id}><Link to={link.to}>{link.name}</Link></li>)}
      </ul>
    </span>
  );
}

// Zaglavlje "Moje države" (REQ-SW-621, REQ-SW-956): ime države u njenoj boji, oznake vlasništva, glavni grad i
// članstvo, ostale države igrača, radnje (povratak na mapu, GM "Uredi") i stalni pokazatelji. Partija, potez i
// budžet moje države su u HUD-u, pa se ovdje ne ponavljaju.
function StateCommandHeader({
  simulationId, state, isMine, memberViewer = false, ownedLinks = [], tiles, mapReturnTo = null, directoryReturnTo = null, directoryBackLabel = 'Nazad na države',
  onEdit = null, isOpeningEditor = false, onConvertToConfederation = null
}) {
  const color = resolveStateColor(state);
  const canConvert = onConvertToConfederation && !state.isUnEntity && !state.isConfederation;
  return (
    <header className={`sc-header${state.name.length > 40 ? ' is-long' : ''}`} style={{ '--state-color': color }}>
      <div className="sc-identity">
        <div className="sc-title">
          <span className="ui-eyebrow">{resolveStateEyebrow({ isMine, memberViewer })}</span>
          <div className="sc-name-row">
            <h1 className="ui-title"><span className="sc-state-dot" aria-hidden="true" />{state.name}</h1>
            <StateOwnerChip stateId={state.id} />
            {state.isConfederation ? <Chip tone="gold">Konfederacija</Chip> : null}
            {memberViewer ? <Chip tone="neutral">Samo pregled</Chip> : null}
            {state.isUnEntity ? <Chip tone="blue">UN</Chip> : null}
            {state.isExile ? <Chip tone="red">U egzilu</Chip> : null}
          </div>
          <div className="sc-relation">
            {state.capital
              ? <span>Glavni grad <Link to={cityPath(simulationId, state.capital.id)}>{state.capital.name}</Link></span>
              : <span>Bez glavnog grada</span>}
            <StateLinks simulationId={simulationId} state={state} />
            <OtherOwnedStates links={ownedLinks} />
          </div>
        </div>
        <div className="sc-side">
          {mapReturnTo ? <GameButton size="small" variant="secondary" to={mapReturnTo}>Nazad na mapu</GameButton> : null}
          {directoryReturnTo ? <GameButton size="small" variant="secondary" to={directoryReturnTo}>{directoryBackLabel}</GameButton> : null}
          {canConvert ? (
            <GameButton size="small" variant="ghost" onClick={onConvertToConfederation}
              title="Podijeli teritoriju na republike i pretvori državu u konfederaciju">
              Pretvori u konfederaciju
            </GameButton>
          ) : null}
          {onEdit && !state.isUnEntity ? (
            <GameButton size="small" variant="ghost" onClick={onEdit} busy={isOpeningEditor} busyLabel="Otvaranje…" title="Ime, boja, tip i članice države">
              Uredi
            </GameButton>
          ) : null}
        </div>
      </div>
      <div className="sc-tiles" role="group" aria-label="Pokazatelji države" style={{ '--sc-tile-count': tiles.length }}>
        {tiles.map((tile) => <StatTile key={tile.key} label={tile.label} value={tile.value} hint={tile.hint} tone={tile.tone} trend={tile.trend} />)}
      </div>
    </header>
  );
}

export default StateCommandHeader;
