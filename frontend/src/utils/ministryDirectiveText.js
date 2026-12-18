import { formatEur, formatPopulation } from './cityEconomyUi';

// Tekstovi mandata po ministarstvu (REQ-SW-312..314): pravilo cilja (radi / ne radi) i sazetak plana po cilju.
const GOAL_RULES = Object.freeze({
  industry: {
    keep_level: { on: () => 'Drzi fabrike van pada nivoa (ne dobijaju oznaku "Pada nivo")', off: 'Ne spasava fabrike od pada nivoa' },
    employment: { on: (t) => `Otvara radna mesta gde je nezaposlenost ${t}% ili vise`, off: 'Ne otvara radna mesta zbog nezaposlenosti' },
    best_return: { on: (t) => `Ulaze gde se novac vrati za najvise ${t} poteza`, off: 'Ne trazi najisplativija ulaganja' },
    finish_level: { on: (t) => `Dovrsava fabrike kojima fali do ${t}% nivoa`, off: 'Ne dovrsava zapocete nivoe' },
    engineer_factories: { on: () => 'Dize fabrike u kojima rade inzenjeri', off: 'Ne daje prednost fabrikama sa inzenjerima' },
    new_factory: { on: (t) => `Gradi novu fabriku gde je nezaposlenost ${t}% ili vise`, off: 'Ne gradi nove fabrike' }
  },
  infrastructure: {
    keep_level: { on: () => 'Cuva infrastrukturu gradova od propadanja', off: 'Ne sprecava propadanje infrastrukture' },
    raise_low: { on: (t) => `Dize gradove sa infrastrukturom ispod ${t}`, off: 'Ne dize zaostale gradove' },
    births: { on: (t) => `Ostatak ulaze za vise rodjenih (najvise do ${t})`, off: 'Ne gradi posebno za rast stanovnistva' }
  },
  education: {
    keep_level: { on: () => 'Cuva univerzitete od pada nivoa', off: 'Ne spasava univerzitete od pada nivoa' },
    finish_level: { on: (t) => `Dovrsava univerzitete kojima fali do ${t}% nivoa`, off: 'Ne dovrsava zapocete nivoe' },
    more_graduates: { on: (t) => `Dize nivoe za vise diplomaca (najvise do nivoa ${t})`, off: 'Ne dize nivoe radi diplomaca' },
    new_university: { on: (t) => `Gradi univerzitet u najvecem gradu bez njega (od ${formatPopulation(t)} st.)`, off: 'Ne gradi nove univerzitete' },
    labor_shortage: {
      on: (t) => `Kada nezaposlenost padne do ${t}%, dize univerzitete do nivoa 30 i gradi ih i u manjim gradovima`,
      off: 'Ne ulaze dodatno u univerzitete kada nestane nezaposlenih'
    }
  }
});

const graduatesText = (value) => (value > 0 ? ` (+${value.toFixed(2)} diplomaca po potezu)` : '');

const PLAN_TEXT = Object.freeze({
  industry: {
    keep_level: (g) => `Spasava ${g.count} fabrika od pada (cuva ${formatPopulation(g.jobs)} mesta)`,
    employment: (g) => `Otvara ${formatPopulation(g.jobs)} radnih mesta u ${g.cities} gradova`,
    best_return: (g) => `Dize ${g.count} isplativih fabrika (+${formatEur(g.gain)} po potezu)`,
    finish_level: (g) => `Dovrsava ${g.count} nivoa fabrika`,
    engineer_factories: (g) => `Dize ${g.count} fabrika sa inzenjerima`,
    new_factory: (g) => `Gradi novu fabriku (${formatPopulation(g.jobs)} mesta)`
  },
  infrastructure: {
    keep_level: (g) => `Cuva infrastrukturu u ${g.cities} gradova`,
    raise_low: (g) => `Dize zaostalu infrastrukturu u ${g.cities} gradova (+${g.points.toFixed(1)})`,
    births: (g) => `Gradi za vise rodjenih u ${g.cities} gradova (+${g.points.toFixed(1)})`,
    own_nation: (g) => `Ulaze u rodjene svoje nacije u ${g.cities} gradova (+${g.points.toFixed(1)} p.p.)`
  },
  education: {
    keep_level: (g) => `Cuva nivo ${g.count} univerziteta`,
    finish_level: (g) => `Dovrsava ${g.count} nivoa univerziteta`,
    more_graduates: (g) => `Dize ${g.count} nivoa univerziteta${graduatesText(g.graduates)}`,
    new_university: () => 'Gradi novi univerzitet',
    labor_shortage: (g) => `Manjak radnika: ${g.count} ulaganja u univerzitete${graduatesText(g.graduates)}`
  }
});

export { GOAL_RULES, PLAN_TEXT };
