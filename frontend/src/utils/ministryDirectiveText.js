import { formatEur, formatPopulation } from './cityEconomyUi';

// Tekstovi mandata po ministarstvu (REQ-SW-312..314): pravilo cilja (radi / ne radi) i sazetak plana po cilju.
const GOAL_RULES = Object.freeze({
  industry: {
    keep_level: { on: () => 'Drži fabrike van pada nivoa (ne dobijaju oznaku "Pada nivo")', off: 'Ne spasava fabrike od pada nivoa' },
    development: {
      on: (t) => `Otvara i diže razvojne kompanije za inženjere koji čekaju, uz povraćaj do ${t} poteza`,
      off: 'Ne ulaže u razvojne kompanije radi ovog cilja'
    },
    employment: { on: (t) => `Otvara radna mjesta gdje je nezaposlenost ${t}% ili više`, off: 'Ne otvara radna mjesta zbog nezaposlenosti' },
    best_return: { on: (t) => `Ulaže gdje se novac vrati za najviše ${t} poteza`, off: 'Ne traži najisplativija ulaganja' },
    finish_level: { on: (t) => `Dovršava fabrike kojima fali do ${t}% nivoa`, off: 'Ne dovršava započete nivoe' },
    engineer_factories: { on: () => 'Diže fabrike u kojima rade inženjeri', off: 'Ne daje prednost fabrikama sa inženjerima' },
    new_factory: { on: (t) => `Gradi novu fabriku gdje je nezaposlenost ${t}% ili više`, off: 'Ne gradi nove fabrike' }
  },
  infrastructure: {
    keep_level: { on: () => 'Čuva infrastrukturu gradova od propadanja', off: 'Ne sprječava propadanje infrastrukture' },
    raise_low: { on: (t) => `Diže gradove sa infrastrukturom ispod ${t}`, off: 'Ne diže zaostale gradove' },
    births: { on: (t) => `Ostatak ulaže za više rođenih (najviše do ${t})`, off: 'Ne gradi posebno za rast stanovništva' }
  },
  education: {
    keep_level: { on: () => 'Čuva univerzitete od pada nivoa', off: 'Ne spasava univerzitete od pada nivoa' },
    science_centers: { on: () => 'Gradi i diže naučne centre kad ima ko da dođe i kad se isplati', off: 'Ne gradi naučne centre radi ovog cilja' },
    finish_level: { on: (t) => `Dovršava univerzitete kojima fali do ${t}% nivoa`, off: 'Ne dovršava započete nivoe' },
    more_graduates: { on: (t) => `Diže nivoe za više diplomaca (najviše do nivoa ${t})`, off: 'Ne diže nivoe radi diplomaca' },
    new_university: { on: (t) => `Gradi univerzitet u najvećem gradu bez njega (od ${formatPopulation(t)} st.)`, off: 'Ne gradi nove univerzitete' },
    labor_shortage: {
      on: (t) => `Kada nezaposlenost padne do ${t}%, diže univerzitete do nivoa 30 i gradi ih i u manjim gradovima`,
      off: 'Ne ulaže dodatno u univerzitete kada nestane nezaposlenih'
    }
  }
});

const graduatesText = (value) => (value > 0 ? ` (+${value.toFixed(2)} diplomaca po potezu)` : '');

const PLAN_TEXT = Object.freeze({
  industry: {
    keep_level: (g) => `Spasava ${g.count} fabrika od pada (čuva ${formatPopulation(g.jobs)} mjesta)`,
    development: (g) => `Razvojne kompanije: ${g.count} ulaganja${g.gain > 0 ? ` (+${formatEur(g.gain)} po potezu)` : ''}`,
    employment: (g) => `Otvara ${formatPopulation(g.jobs)} radnih mjesta u ${g.cities} gradova`,
    best_return: (g) => `Diže ${g.count} isplativih fabrika (+${formatEur(g.gain)} po potezu)`,
    finish_level: (g) => `Dovršava ${g.count} nivoa fabrika`,
    engineer_factories: (g) => `Diže ${g.count} fabrika sa inženjerima`,
    new_factory: (g) => `Gradi novu fabriku (${formatPopulation(g.jobs)} mjesta)`
  },
  infrastructure: {
    keep_level: (g) => `Čuva infrastrukturu u ${g.cities} gradova`,
    raise_low: (g) => `Diže zaostalu infrastrukturu u ${g.cities} gradova (+${g.points.toFixed(1)})`,
    births: (g) => `Gradi za više rođenih u ${g.cities} gradova (+${g.points.toFixed(1)})`,
    own_nation: (g) => `Ulaže u rođene svoje nacije u ${g.cities} gradova (+${g.points.toFixed(1)} p.p.)`
  },
  education: {
    keep_level: (g) => `Čuva nivo ${g.count} univerziteta i centara`,
    science_centers: (g) => `Naučni centri: ${g.count} ulaganja`,
    finish_level: (g) => `Dovršava ${g.count} nivoa univerziteta`,
    more_graduates: (g) => `Diže ${g.count} nivoa univerziteta${graduatesText(g.graduates)}`,
    new_university: () => 'Gradi novi univerzitet',
    labor_shortage: (g) => `Manjak radnika: ${g.count} ulaganja u univerzitete${graduatesText(g.graduates)}`
  }
});

export { GOAL_RULES, PLAN_TEXT };
