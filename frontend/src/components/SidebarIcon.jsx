// Linijske ikonice menija (24x24, boja = currentColor).
const ICON_PATHS = Object.freeze({
  home: 'M3 11l9-7 9 7 M5 10v10h5v-6h4v6h5V10',
  map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z M9 4v14 M15 6v14',
  chronicle: 'M5 4h11v16H6a1 1 0 0 1-1-1V4z M16 8h3v10a2 2 0 0 1-2 2 M8 8h5 M8 12h5 M8 16h3',
  statistics: 'M4 20h16 M7 16v-5 M12 16V7 M17 16v-8',
  states: 'M5 21V4 M5 4h12l-2 4 2 4H5',
  'my-state': 'M5 21V4 M5 4h12l-2 4 2 4H5 M16 16l2 2 4-4',
  cities: 'M3 21h18 M5 21V9l5-3v15 M10 21V4l9 4v13 M13 10h3 M13 14h3',
  'my-cities': 'M3 21h18 M5 21V9l5-3v15 M10 21V4l9 4v6 M14 18l2 2 4-4',
  factories: 'M3 21V11l5 3v-3l5 3v-3l5 3V5h3v16H3z M7 18h2 M12 18h2',
  universities: 'M2 9l10-5 10 5-10 5L2 9z M6 11v5c3 2.5 9 2.5 12 0v-5 M22 9v6',
  engineers: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-4 3.5-6 8-6s8 2 8 6',
  companies: 'M4 8h16v12H4z M9 8V5h6v3 M4 13h16',
  armies: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z',
  'my-armies': 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z M9 12h6',
  market: 'M4 7h16l-1.5 11h-13L4 7z M9 7V5a3 3 0 0 1 6 0v2',
  wars: 'M5 19L19 5 M15 5h4v4 M5 5l14 14 M5 15v4h4',
  diplomacy: 'M3 12l4-4 4 3 3-2 7 5 M7 8l-4 9 M21 14l-4 4-5-3-4 3 M11 11l4 4',
  relations: 'M3 12l4-4 4 3 3-2 7 5 M7 8l-4 9 M21 14l-4 4-5-3-4 3 M11 11l4 4',
  un: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3c3 3 3 15 0 18 M12 3c-3 3-3 15 0 18',
  exit: 'M14 4h5v16h-5 M10 8l-4 4 4 4 M6 12h10',
  plus: 'M12 5v14 M5 12h14',
  list: 'M8 6h12 M8 12h12 M8 18h12 M4 6h.01 M4 12h.01 M4 18h.01',
  overview: 'M4 4h7v7H4z M13 4h7v4h-7z M13 10h7v10h-7z M4 13h7v7H4z',
  manage: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5.6 5.6l2.1 2.1 M16.3 16.3l2.1 2.1 M5.6 18.4l2.1-2.1 M16.3 7.7l2.1-2.1',
  uprising: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 3 4V3z',
  people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3 20c0-3 2.5-5 6-5s6 2 6 5 M16 11a3 3 0 1 0 0-6 M18 15c2 .5 3 2 3 5',
  coins: 'M12 9c4 0 7-1.3 7-3s-3-3-7-3-7 1.3-7 3 3 3 7 3z M5 6v6c0 1.7 3 3 7 3s7-1.3 7-3V6 M5 12v6c0 1.7 3 3 7 3s7-1.3 7-3v-6',
  alert: 'M12 3l10 18H2L12 3z M12 10v5 M12 18h.01',
  government: 'M3 21h18 M4 10h16 M12 3l9 5H3l9-5z M6 10v8 M10 10v8 M14 10v8 M18 10v8',
  structure: 'M9 3h6v4H9z M12 7v4 M5 15v-4h14v4 M12 11v4 M3 15h4v5H3z M10 15h4v5h-4z M17 15h4v5h-4z',
  general: 'M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.8L12 3z',
  knowledge: 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z'
});

function SidebarIcon({ name }) {
  const path = ICON_PATHS[name];
  if (!path) return <span className="sidebar-icon" aria-hidden="true" />;
  return (
    <svg className="sidebar-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={path} />
    </svg>
  );
}

export default SidebarIcon;
