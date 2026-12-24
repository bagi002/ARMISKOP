import useHudHeight from '../../hooks/useHudHeight';
import { GameButton } from '../ui';
import { TOUR } from '../../tutorial/tutorialTargets';
import { formatRoundedCurrency } from '../../utils/displayNumber';
import { resolveGameMode } from '../../utils/gameModeUi';
import ScreenHelp from '../tutorial/ScreenHelp';
import DeskDestinations from './DeskDestinations';
import DeskNav from './DeskNav';
import DeskTreasury from './DeskTreasury';
import DispatchTray from './DispatchTray';
import HudSearchButton from './HudSearchButton';
import HudStateSlot from './HudStateSlot';
import TurnControl from './TurnControl';

const CONNECTION_LOST = 'Veza je prekinuta';

function HudStat({ label, value }) {
  return (
    <div className="gs-hud-stat">
      <span className="gs-slot-label">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ConnectionLost({ error }) {
  return <span className="gs-slot-label is-offline" title={error}>{CONNECTION_LOST}</span>;
}

function ConnectionStatus({ error }) {
  return <span className="visually-hidden" role="status">{error ? `${CONNECTION_LOST}. ${error}` : ''}</span>;
}

function HudTitle({ name, summary, connectionError }) {
  return (
    <div className="gs-hud-title">
      {connectionError ? <ConnectionLost error={connectionError} />
        : <span className="gs-slot-label">ARMISKOP{summary ? ` · ${resolveGameMode(summary.mode).title}` : ''}</span>}
      <ConnectionStatus error={connectionError} />
      <strong title={name}>{name}</strong>
    </div>
  );
}

// Ime partije, mod i ko igra. Poruka polja države (GM, bez države, izbor igrača) ostaje vidljiva i bez lijevog menija.
function DeskTitle({ name, summary, connectionError, slot }) {
  const who = slot?.kind === 'message' ? `${slot.label}: ${slot.value}` : slot?.color ? slot.label : null;
  return (
    <div className="gs-hud-title">
      <ConnectionStatus error={connectionError} />
      <strong title={name}>{name}</strong>
      {connectionError ? <ConnectionLost error={connectionError} /> : (
        <span className="gs-slot-label">
          {summary ? resolveGameMode(summary.mode).title : 'ARMISKOP'}
          {who ? <span className="ks-hud-who">{slot.color ? <i className="gs-player-dot" style={{ background: slot.color }} aria-hidden="true" /> : null}{who}</span> : null}
        </span>
      )}
    </div>
  );
}

// Gornji HUD partije (REQ-SW-572, REQ-SW-953): partija, drzava, datum i potez, budzet, depese, pauza i krajnje desno
// kontrola poteza. Raspored je isti na svim ekranima i u svim modovima. Prekid veze mijenja samo natpis uz ime
// partije, pa se ništa ne pomjera i ne prekriva (REQ-SW-1209). `desk` (REQ-SW-1285) je okvir Komandnog stola: glavni
// meni je u traci, a depeše i kontrola poteza ostaju isti elementi, pa promjena prikaza ne gubi njihovo stanje.
function GameHud({
  summary, loadFailed = false, connectionError = '', stateSlot, simulationId, onAdvanced, onPause, onToggleRail, isRailOpen,
  desk = false, navProfile = 'full', ownedStates = [], activeKey = null, activeStateId = null, singleArmyId = null,
  deskEntry = null, deskDestinations = [], unDecisions = [], deskNote = '', deskDestinationKey = null, contextRef, onSearch
}) {
  const name = summary?.name ?? (loadFailed ? 'Partija nije učitana' : 'Učitavanje…');
  const turn = <HudStat label={summary ? `Potez ${summary.turnNumber}` : 'Potez'} value={summary?.dateLabel ?? '—'} />;
  const play = desk && navProfile === 'play';
  const headerRef = useHudHeight();
  const showDestinations = play && (deskDestinations.length > 0 || Boolean(deskNote));
  return (
    <header ref={headerRef} className={`gs-hud${desk ? ' ks-hud' : ''}${play ? ' is-play' : ''}${showDestinations ? ' has-destinations' : ''}`} data-ui-style={desk ? 'komanda' : undefined} data-tour={TOUR.hud}>
      {desk ? (
        <>
          <DeskTitle name={name} summary={summary} connectionError={connectionError} slot={play ? null : stateSlot} />
          {play ? <HudStateSlot slot={stateSlot} /> : null}
          <DeskNav simulationId={simulationId} navProfile={navProfile} ownedStates={ownedStates} activeKey={activeKey} stateSlot={stateSlot} activeStateId={activeStateId} singleArmyId={singleArmyId} activeEntry={deskEntry} />
        </>
      ) : (
        <>
          <button type="button" className="gs-hud-menu" onClick={onToggleRail} aria-expanded={isRailOpen} aria-controls="gs-rail" aria-label="Komandni meni">
            <svg viewBox="0 0 18 14" width="18" height="14" aria-hidden="true"><path d="M1 1h16M1 7h16M1 13h16" /></svg>
          </button>
          <HudTitle name={name} summary={summary} connectionError={connectionError} />
          <HudStateSlot slot={stateSlot} />
        </>
      )}
      <div className="gs-hud-stats" role="group" aria-label="Stanje partije">
        {turn}
        {desk && activeStateId ? (
          <DeskTreasury simulationId={simulationId} stateId={activeStateId} budget={summary?.budget} turnNumber={summary?.turnNumber} label="U kasama" />
        ) : <HudStat label={summary?.budgetLabel ?? 'Budžet'} value={Number.isFinite(summary?.budget) ? formatRoundedCurrency(summary.budget) : '—'} />}
      </div>
      <div className="gs-hud-actions">
        <HudSearchButton onClick={onSearch} />
        <DispatchTray simulationId={simulationId} unDecisions={unDecisions} />
        <ScreenHelp profile="full" />
        <GameButton size="small" className="gs-pause-button" onClick={onPause} shortcut="Esc" title={desk ? 'Meni pauze (Esc)' : undefined} data-tour={TOUR.pause}>
          {desk ? <svg viewBox="0 0 14 16" width="12" height="14" aria-hidden="true"><path d="M3 2v12M11 2v12" fill="none" stroke="currentColor" strokeWidth="2" /></svg> : null}
          <span data-tour={desk ? TOUR.railPause : undefined}>Pauza</span>
        </GameButton>
        <TurnControl simulationId={simulationId} onAdvanced={onAdvanced} turnNumber={summary?.turnNumber} />
      </div>
      {showDestinations ? (
        <DeskDestinations
          entryLabel={deskEntry === 'state' ? 'Država' : deskEntry === 'military' ? 'Vojska' : 'Svijet'}
          destinations={deskDestinations}
          activeKey={deskDestinationKey}
          note={deskNote}
          contextRef={contextRef}
        />
      ) : null}
    </header>
  );
}

export default GameHud;
