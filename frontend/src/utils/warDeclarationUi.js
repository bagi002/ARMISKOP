import { TREATY_KINDS } from './diplomacyUi.js';
import { formatRoundedNumber } from './displayNumber.js';
import { UNKNOWN, buildComparisonGroups, buildPartnerRows } from './foreignStateUi.js';
import { signedEffect, signedRelation } from './relationsDeskUi.js';

// Objava rata (REQ-SW-1392): tekst nad pregledom koji je izračunao server. Prikaz ne računa posljedice.
const CASUS_BELLI_TURNS = 12;
const FORCE_FIELDS = Object.freeze(['points', 'soldiers', 'tanks', 'armored', 'artillery', 'airDefense', 'airplanes', 'helicopters']);
const lower = (text) => text.charAt(0).toLowerCase() + text.slice(1);
const joinNames = (names) => names.join(', ').replace(/, ([^,]*)$/, ' i $1');
const strength = (points) => (points === null || points === undefined ? `snaga ${UNKNOWN}` : `snaga ${formatRoundedNumber(points)}`);

// Zbir jedne strane. Konfederacija već nosi snagu svojih članica, pa se članica pored nje ne broji dvaput.
function sumForces(profiles) {
  const ids = new Set(profiles.map((profile) => profile.stateId));
  const counted = profiles.filter((profile) => !ids.has(profile.confederationId));
  const total = (key) => (counted.every((profile) => profile[key] !== null && profile[key] !== undefined)
    ? counted.reduce((sum, profile) => sum + Number(profile[key]), 0) : null);
  return { ...Object.fromEntries(FORCE_FIELDS.map((key) => [key, total(key)])), agreements: profiles.flatMap((profile) => profile.agreements ?? []) };
}

function describeBalance(own, other) {
  if (own === null || other === null) return 'Odnos snaga nije poznat.';
  if (own <= 0 && other <= 0) return 'Nijedna strana nema vojnu snagu.';
  if (own <= 0) return 'Nemamo vojnu snagu, a protivnik je ima.';
  if (other <= 0) return 'Protivnik nema vojnu snagu.';
  const ratio = own / other;
  if (ratio > 0.9 && ratio < 1.1) return 'Snage su približno jednake.';
  const times = (ratio > 1 ? ratio : 1 / ratio).toLocaleString('sr-RS', { maximumFractionDigits: 1 });
  return ratio > 1 ? `Mi smo ${times} puta jači.` : `Protivnik je ${times} puta jači.`;
}

function buildForceTable({ own, opponents }) {
  const sides = { own: sumForces(own), other: sumForces(opponents) };
  return {
    rows: buildComparisonGroups(sides)[0].rows,
    allies: buildPartnerRows(sides)[0],
    balance: describeBalance(sides.own.points, sides.other.points),
    hasConfederation: [...own, ...opponents].some((profile) => profile.isConfederation)
  };
}

function describeCasusBelli({ casusBelli, opponents }) {
  if (!casusBelli.length) return [`Nemamo povod za rat. Protivnik nije odbio naš ultimatum u posljednjih ${CASUS_BELLI_TURNS} poteza.`];
  const names = new Map(opponents.map((profile) => [profile.stateId, profile.name]));
  return casusBelli.map((entry) => `Imamo povod za rat: ${names.get(entry.againstStateId)} odbija naš ultimatum u potezu ${entry.turnNumber}.`);
}

function describeOtherRelations(changes) {
  if (!changes.length) return [];
  const worst = Math.min(...changes.map((entry) => entry.after - entry.before));
  const states = new Set(changes.map((entry) => entry.otherId)).size;
  return [{ key: 'others', tone: 'bad', text: `Odnos sa svim ostalim državama (${states})`, detail: 'jer kršimo pakt ili savez', value: signedEffect(worst) }];
}

function describeTreaties(treaties, ownIds) {
  return treaties.map((treaty) => {
    const partner = treaty.parties.find((party) => !ownIds.has(party.stateId)) ?? treaty.parties[1];
    return {
      key: `treaty-${treaty.id}`, tone: treaty.isBroken ? 'bad' : 'warn',
      text: `${treaty.isBroken ? 'Kršimo' : 'Prestaje'}: ${lower(TREATY_KINDS[treaty.kind]?.label ?? treaty.kind)}`,
      detail: `${partner.name}${treaty.endTurn ? ` · važi do poteza ${treaty.endTurn}` : ''}`
    };
  });
}

function describeEntrants({ joined, calls, undecidedMembers }) {
  const side = (key) => (key === 'A' ? 'na našoj strani' : 'na strani protivnika');
  const tone = (key, risk) => (key === 'A' ? 'plain' : risk);
  return [
    ...joined.map((entry) => ({ key: `joined-${entry.stateId}`, tone: tone(entry.side, 'bad'), text: `${entry.name} odmah ulazi u rat ${side(entry.side)}`, detail: strength(entry.points) })),
    ...calls.map((entry) => ({
      key: `call-${entry.stateId}-${entry.callerName}`, tone: tone(entry.side, 'warn'), text: `${entry.name} može ući u rat ${side(entry.side)}`,
      detail: `${strength(entry.points)} · saveznik: ${entry.callerName} · odlučuje do poteza ${entry.deadlineTurn}`
    })),
    ...undecidedMembers.map((entry) => ({
      key: `member-${entry.stateId}`, tone: tone(entry.side, 'warn'), text: `${entry.name} može ući u rat ${side(entry.side)}`,
      detail: `${strength(entry.points)} · članica konfederacije ${entry.confederationName}, odlučuje kad se potez završi`
    }))
  ];
}

function describeUn(un, treaties) {
  return [
    un.violations.length ? {
      key: 'un-mandate', tone: 'warn', text: 'UN smije dati protivniku mandat za napad na nas',
      detail: treaties.some((treaty) => treaty.isBroken) ? 'jer kršimo pakt ili savez; o mandatu glasaju članice' : 'jer kršimo ograničenja važeće rezolucije; o mandatu glasaju članice'
    } : null,
    ...un.resolutions.map((entry) => ({ key: `un-${entry.number}`, tone: 'plain', text: `U UN-u se glasa o rezoluciji #${entry.number}`, detail: entry.title }))
  ].filter(Boolean);
}

// Redovi „Posljedice“, najteže prvo.
function buildConsequences({ consequences, un, own }) {
  if (!consequences) return [];
  const ownIds = new Set(own.map((profile) => profile.stateId));
  const entering = new Set([...consequences.calls, ...consequences.joined].filter((entry) => entry.side === 'A').map((entry) => entry.stateId));
  const idle = [...new Set(own.flatMap((profile) => profile.allies).filter((ally) => !entering.has(ally.stateId) && !ownIds.has(ally.stateId)).map((ally) => ally.name))];
  const many = own.length > 1;
  return [
    ...consequences.relations.map((entry) => ({
      key: `relation-${entry.stateId}-${entry.otherId}`, tone: 'bad', text: `Odnos: ${many ? `${entry.stateName} – ` : ''}${entry.otherName}`,
      detail: `${signedRelation(Math.round(entry.before))} → ${signedRelation(Math.round(entry.after))}`, value: signedEffect(entry.after - entry.before)
    })),
    ...describeEntrants(consequences),
    ...describeTreaties(consequences.treaties, ownIds),
    ...consequences.reputation.map((entry) => ({
      key: `reputation-${entry.stateId}`, tone: 'bad', text: `Reputacija${many ? `: ${entry.name}` : ''}`,
      detail: `${Math.round(entry.before)} → ${Math.round(entry.after)}`, value: signedEffect(entry.after - entry.before)
    })),
    ...describeOtherRelations(consequences.otherRelations),
    ...consequences.diplomats.map((entry) => ({ key: `diplomat-${entry.engineerName}`, tone: 'warn', text: `${entry.engineerName} napušta ambasadu`, detail: `domaćin: ${entry.hostName}` })),
    ...describeUn(un, consequences.treaties),
    ...(idle.length ? [{ key: 'own-allies', tone: 'plain', text: `Naši saveznici ne dobijaju poziv u rat`, detail: `${joinNames(idle)} · poziv dobijaju samo saveznici napadnute strane` }] : [])
  ];
}

export { buildConsequences, buildForceTable, describeBalance, describeCasusBelli, joinNames, sumForces };
