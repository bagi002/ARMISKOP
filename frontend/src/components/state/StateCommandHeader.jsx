import { Link } from 'react-router-dom';
import { cityPath, statePath } from '../../utils/cityEconomyUi';
import { resolveStateColor, resolveStateInitials } from '../../utils/stateOverviewUi';
import { resolveStateEyebrow } from '../../utils/playerStateUi';
import StateOwnerChip from '../StateOwnerChip';
import { Chip, GameButton, StatTile } from '../ui';

function StateLinks({ simulationId, state }) {
  if (state.confederation) {
    return (
      <span>
        Clanica konfederacije <Link to={statePath(simulationId, state.confederation.id)}>{state.confederation.name}</Link>
      </span>
    );
  }
  if (!state.members?.length) return null;
  return (
    <span className="sc-members">
      <span>Clanice</span>
      {state.members.map((member) => (
        <Link key={member.id} to={statePath(simulationId, member.id)} className="sc-member" style={{ '--member-color': resolveStateColor(member) }}>
          {member.name}
        </Link>
      ))}
    </span>
  );
}

// Prekidac izmedju drzava koje igrac vodi (konfederacija i republika, REQ-SW-612/613), u zaglavlju umjesto posebne trake.
function OwnedStateSwitch({ links }) {
  if (links.length < 2) return null;
  return (
    <nav className="sc-switch" aria-label="Moje drzave">
      {links.map((link) => (
        <Link key={link.id} to={link.to} className={`sc-switch-item${link.isCurrent ? ' is-current' : ''}`} aria-current={link.isCurrent ? 'page' : undefined}>
          {link.name}
        </Link>
      ))}
    </nav>
  );
}

// Zaglavlje "Moje drzave" (REQ-SW-621): traka i amblem u boji drzave, ime i oznake, glavni grad i clanstvo,
// prekidac mojih drzava, "Uredi" samo uz GM alate i cetiri plocice (riznica, poslije obracuna, teritorija, gradovi).
function StateCommandHeader({
  simulationId, simulationName, state, isMine, memberViewer = false, ownedLinks = [], tiles, mapReturnTo = null,
  onEdit = null, isOpeningEditor = false, onConvertToConfederation = null
}) {
  const color = resolveStateColor(state);
  return (
    <header className="sc-header" style={{ '--state-color': color }}>
      <div className="sc-strip" aria-hidden="true" />
      <div className="sc-identity">
        <span className="sc-emblem" aria-hidden="true">{resolveStateInitials(state.name)}</span>
        <div className="sc-title">
          <span className="ui-eyebrow">{resolveStateEyebrow({ simulationName, isMine, memberViewer })}</span>
          <div className="sc-name-row">
            <h1 className="ui-title">{state.name}</h1>
            <StateOwnerChip stateId={state.id} />
            {state.isConfederation ? <Chip tone="gold">Konfederacija</Chip> : null}
            {memberViewer ? <Chip tone="neutral">Samo pregled</Chip> : null}
            {state.isUnEntity ? <Chip tone="blue">UN</Chip> : null}
            {state.isExile ? <Chip tone="red">U egzilu</Chip> : null}
          </div>
          <div className="sc-relation">
            {state.capital
              ? <span>★ <Link to={cityPath(simulationId, state.capital.id)}>{state.capital.name}</Link></span>
              : <span>bez glavnog grada</span>}
            <StateLinks simulationId={simulationId} state={state} />
          </div>
        </div>
        <div className="sc-side">
          <OwnedStateSwitch links={ownedLinks} />
          {mapReturnTo ? <GameButton size="small" variant="ghost" to={mapReturnTo}>Nazad na mapu</GameButton> : null}
          {onConvertToConfederation && !state.isUnEntity && !state.isConfederation ? (
            <GameButton size="small" variant="ghost" onClick={onConvertToConfederation}
              title="Podijeli teritoriju na republike i pretvori drzavu u konfederaciju">
              Pretvori u konfederaciju
            </GameButton>
          ) : null}
          {onEdit && !state.isUnEntity ? (
            <GameButton size="small" variant="ghost" onClick={onEdit} disabled={isOpeningEditor} title="Ime, boja, tip i clanice drzave">
              {isOpeningEditor ? 'Otvaranje...' : '✎ Uredi'}
            </GameButton>
          ) : null}
        </div>
      </div>
      <div className="sc-tiles">
        {tiles.map((tile) => <StatTile key={tile.key} label={tile.label} value={tile.value} hint={tile.hint} tone={tile.tone} trend={tile.trend} />)}
      </div>
    </header>
  );
}

export default StateCommandHeader;
