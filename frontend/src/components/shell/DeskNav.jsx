import { useRef } from 'react';
import { Link } from 'react-router-dom';
import useShortcutMode from '../../hooks/useShortcutMode';
import { useSlidingLine } from '../../hooks/useTabMotion';
import { TOUR } from '../../tutorial/tutorialTargets';
import { buildDeskEntries } from '../../utils/deskNavUi';
import { NAV_SHORTCUTS } from '../../utils/gameShellUi';
import { PLAY_DESK_ENTRIES, resolvePlayEntryHref } from '../../utils/playDeskNav';
import { formatShortcut } from '../../utils/shortcutPreference';
import { resolveNavHref } from '../../utils/simulationNavigation';
import HudPopover from './HudPopover';

const GM_ENTRIES = buildDeskEntries('full');

// Vodič traži stavku menija; dok je spisak zatvoren, pokazuje ulaz pod kojim se ona nalazi.
const withTourTargets = (label, targets) => targets.reduce((node, target) => <span data-tour={target}>{node}</span>, label);

function OwnedStates({ slot, close }) {
  if (slot?.kind !== 'choice') return null;
  return (
    <>
      <h2 className="gs-popover-title">Države koje vodiš</h2>
      <ul className="gs-popover-list">
        {slot.options.map((option) => (
          <li key={option.id}>
            <Link to={option.to} onClick={close} aria-current={option.isActive ? 'true' : undefined}>
              <span className="gs-popover-name">{option.name}</span>
              {option.budget ? <span className="gs-popover-value">{option.budget}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function PlayDeskNav({ simulationId, activeStateId, singleArmyId, activeEntry, shortcutMode }) {
  const navRef = useRef(null);
  useSlidingLine(activeEntry, () => navRef.current?.querySelector?.('[aria-current]'));
  return (
    <nav ref={navRef} className="ks-nav" aria-label="Komandni meni" data-tour={TOUR.rail}>
      {PLAY_DESK_ENTRIES.map((entry) => {
        const shortcut = formatShortcut(NAV_SHORTCUTS[entry.tour], shortcutMode);
        const mapShortcut = entry.key === 'map' ? formatShortcut('M', shortcutMode) : null;
        const keys = [shortcut?.full, mapShortcut?.full].filter(Boolean);
        return (
          <Link key={entry.key} className="ks-nav-entry"
            to={resolvePlayEntryHref(simulationId, entry.key, activeStateId, { singleArmyId })}
            aria-current={entry.key === activeEntry ? 'location' : undefined}
            aria-keyshortcuts={keys.length ? keys.join(' ') : undefined}
            title={keys.length ? `${entry.label} (${keys.join(' / ')})` : undefined}
            data-tour={TOUR.nav(entry.tour)}>
            {entry.label}
          </Link>
        );
      })}
    </nav>
  );
}

// Glavni meni Komandnog stola (REQ-SW-1285, REQ-SW-1292): SP/MP ima pet direktnih ulaza; GM na ekranu
// Komandnog stola i dalje otvara spisak sa svakim odredištem lijevog menija.
function DeskNav({ simulationId, navProfile, ownedStates, activeKey, stateSlot, activeStateId = null, singleArmyId = null, activeEntry = null }) {
  const shortcutMode = useShortcutMode();
  if (navProfile === 'play') {
    return <PlayDeskNav simulationId={simulationId} activeStateId={activeStateId} singleArmyId={singleArmyId} activeEntry={activeEntry} shortcutMode={shortcutMode} />;
  }
  const linkProps = (item) => {
    const shortcut = formatShortcut(item.shortcut, shortcutMode);
    return {
      to: resolveNavHref(simulationId, item, { ownedStates }),
      'aria-current': item.key === activeKey ? 'page' : undefined,
      'aria-keyshortcuts': shortcut?.full,
      title: shortcut ? `${item.label} (${shortcut.full})` : undefined,
      shortcut
    };
  };
  return (
    <nav className="ks-nav" aria-label="Komandni meni" data-tour={TOUR.rail}>
      {GM_ENTRIES.map((entry) => {
        if (!entry.isMenu) {
          const { shortcut, ...props } = linkProps(entry.items[0]);
          return <Link key={entry.key} className="ks-nav-entry" {...props} data-tour={TOUR.nav(entry.items[0].key)}>{entry.label}</Link>;
        }
        const isActive = entry.items.some((item) => item.key === activeKey);
        const targets = entry.items.map((item) => TOUR.nav(item.key));
        if (entry.key === 'state') targets.push(TOUR.hudState);
        return (
          <HudPopover key={entry.key} className={`ks-nav-menu${isActive ? ' is-active' : ''}`} trigger={withTourTargets(entry.label, targets)}>
            {({ close }) => (
              <>
                <ul className="gs-popover-list">
                  {entry.items.map((item) => {
                    const { shortcut, ...props } = linkProps(item);
                    return (
                      <li key={item.key}>
                        <Link {...props} onClick={close}>
                          <span className="gs-popover-name">{item.label}</span>
                          {shortcut ? <kbd aria-hidden="true">{shortcut.short}</kbd> : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                {entry.key === 'state' ? <OwnedStates slot={stateSlot} close={close} /> : null}
              </>
            )}
          </HudPopover>
        );
      })}
    </nav>
  );
}

export default DeskNav;
