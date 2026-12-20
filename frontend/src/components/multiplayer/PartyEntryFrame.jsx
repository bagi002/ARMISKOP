import { StyleScope } from '../komanda';
import useUiModule from '../../hooks/useUiModule';
import MenuBackdrop from '../home/MenuBackdrop';
import { Chip } from '../ui';
import { resolveGameMode } from '../../utils/gameModeUi';
import { ENTRY_TITLE_ID } from '../../utils/partyEntryUi';

// Zajednički okvir ulaza u partiju (REQ-SW-962): partija i način igre, naslov koji prima fokus i sadržaj faze.
function PartyEntryFrame({ simulationName, mode, title, summary, hints, children }) {
  const desk = useUiModule('entry');
  return (
    <StyleScope active={desk} className={`mm-root pe-root${desk ? ' ks-entry-party' : ''}`}>
      {!desk ? <MenuBackdrop /> : null}
      <main className="pe-layout" aria-labelledby={ENTRY_TITLE_ID}>
        <header className="pe-head">
          <div className="pe-head-main">
            <h1 id={ENTRY_TITLE_ID} tabIndex={-1}>{title}</h1>
            {summary ? <p>{summary}</p> : null}
          </div>
          {simulationName ? (
            <p className="pe-party">
              <span className="pe-party-name">{simulationName}</span>
              <Chip>{resolveGameMode(mode).title}</Chip>
            </p>
          ) : null}
        </header>
        {children}
      </main>
      <footer className="mm-footer">
        <span>Ulaz u partiju</span>
        {hints ? <span className="mm-hints">{hints}</span> : null}
      </footer>
    </StyleScope>
  );
}

export default PartyEntryFrame;
