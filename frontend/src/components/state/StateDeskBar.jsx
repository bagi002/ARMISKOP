import { useSearchParams } from 'react-router-dom';
import { dossierReturnLabel, ministryReturnPath } from '../../utils/diplomacyNavigationUi';
import { resolveStateColor } from '../../utils/stateOverviewUi';
import HudPopover from '../shell/HudPopover';
import { GameButton } from '../ui';
import StateCommandHeader from './StateCommandHeader';
import StateSectionNav from './StateSectionNav';

// Traka države u Komandnom stolu (REQ-SW-1285): ime, sekcije i povratak u jednom redu. Ime otvara cijelo postojeće
// zaglavlje (pokazatelji, vlasnik, glavni grad, članice, uređivanje, konfederacija), pa ništa iz njega ne nestaje.
function StateDeskBar({ header, groups, activeKey, onSelect, stateDesk = false, tour }) {
  const [params] = useSearchParams();
  const { state, simulationId, mapReturnTo, directoryReturnTo, directoryBackLabel = 'Nazad na države', memberViewer } = header;
  const ministry = ministryReturnPath(params, simulationId);
  const back = ministry ? [ministry, dossierReturnLabel(ministry)] : mapReturnTo ? [mapReturnTo, 'Nazad na mapu'] : directoryReturnTo ? [directoryReturnTo, directoryBackLabel] : null;
  const localGroups = stateDesk
    ? groups.map((group) => ({ ...group, items: group.items.filter(({ key }) => key === 'uprising') })).filter(({ items }) => items.length)
    : groups;
  return (
    <div className="ks-strip">
      <h1 className="visually-hidden">{state.name}</h1>
      <HudPopover className="ks-strip-state" trigger={(
        <>
          <i className="ks-swatch" aria-hidden="true" style={{ '--ks-drzava': resolveStateColor(state) }} />
          <span className="ks-strip-name" title={state.name}>{state.name}</span>
          {stateDesk && state.isExile ? <span className="ks-state-status">U egzilu</span> : null}
          {stateDesk && state.isConfederation ? <span className="ks-state-status">Konfederacija</span> : null}
          {memberViewer ? <span className="ks-tone-quiet">Samo pregled</span> : null}
        </>
      )}>
        {() => <StateCommandHeader {...header} />}
      </HudPopover>
      {localGroups.length ? <StateSectionNav groups={localGroups} activeKey={activeKey} onSelect={onSelect} data-tour={tour} /> : null}
      {back ? <GameButton size="small" className="ks-strip-back" to={back[0]}>{back[1]}</GameButton> : null}
    </div>
  );
}

export default StateDeskBar;
