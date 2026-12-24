import { resolveAirVerdict, resolveDomainVerdict, isRebalancedRuleset } from './battleStrengthUi.js';
import { resolveContactSideStatus } from './battleContactUi.js';
import { buildFrontMarkers, resolveConclusionHint, resolveFrontNarrative, resolveFrontScalePercent } from './simulationBattleUi.js';
import { formatPoints, formatTerritory, formatWarDate } from './simulationWarsUi.js';
import { describeLastRound } from './warHubUi.js';
import { resolveWarSideColor } from './warRoomUi.js';

// Detalj bitke kao ratna soba (REQ-SW-627): boje strana, zaglavlje, traka fronta sa odnosom snaga,
// vremenska linija rundi i panel odluka. Sve funkcije su ciste (bez Reacta).

function sideParticipants(war, sideKey) {
  return sideKey === 'A' ? war?.sideA?.participants : war?.sideB?.participants;
}

// Boja strane bitke: boja drzave koja se bori, inace boja strane rata (A crveno, B plavo).
function resolveBattleColors(war, battle) {
  const colorOf = (stateId, sideKey) => {
    const own = (war?.participants ?? []).find((participant) => Number(participant.stateId) === Number(stateId))?.stateColor;
    return own ?? resolveWarSideColor(sideParticipants(war, sideKey), sideKey);
  };
  return { attacker: colorOf(battle.attackerStateId, battle.attackerSide), defender: colorOf(battle.defenderStateId, battle.defenderSide) };
}

function lastRoundOf(rounds) {
  return rounds?.length ? rounds[rounds.length - 1] : null;
}

// Plocice zaglavlja: status, runde (isti opis kao u ratnom hubu), teritorija u igri, pocetak.
function buildBattleTiles(battle, rounds) {
  const isActive = battle.status === 'active';
  const roundText = describeLastRound({ ...battle, lastRound: lastRoundOf(rounds) }, formatTerritory);
  return [
    { key: 'status', label: 'Status', value: isActive ? 'U toku' : 'Završena', hint: isActive ? 'krug pri sljedećem potezu' : `${battle.outcomeLabel ?? ''}${battle.completionReasonLabel ? ` · ${battle.completionReasonLabel}` : ''}`, tone: isActive ? 'red' : 'neutral' },
    { key: 'rounds', label: 'Runde', value: String(battle.roundsPlayed), hint: roundText ?? '', tone: 'gold' },
    battle.isContact
      ? { key: 'territory', label: 'Teritorija u igri', value: 'Nema', hint: 'bitka susreta ne mijenja teritoriju', tone: 'neutral' }
      : { key: 'territory', label: 'Teritorija u igri', value: `${battle.targetTerritory} km²`, hint: `zaleđe napadača ${battle.backlineTerritory} km²`, tone: 'blue' },
    { key: 'start', label: 'Početak', value: formatWarDate(battle.createdYear, battle.createdMonth), tone: 'neutral' }
  ];
}

// Polozaj fronta na skali od cijelog zaledja napadaca (lijevo) do cijele ciljane teritorije (desno).
function buildFrontScale(battle) {
  const percent = (position) => resolveFrontScalePercent(position, battle.targetTerritory, battle.backlineTerritory);
  const origin = percent(0);
  const current = percent(battle.frontPosition);
  return {
    origin,
    current,
    fill: { from: Math.min(origin, current), width: Math.abs(current - origin) },
    leader: battle.frontPosition > 0 ? 'attacker' : battle.frontPosition < 0 ? 'defender' : 'none',
    positionText: formatTerritory(battle.frontPosition),
    markers: buildFrontMarkers(battle),
    narrative: resolveFrontNarrative(battle)
  };
}

function duelRow(key, label, attacker, defender, share, leader, verdict) {
  const attackerShare = Number.isFinite(share) ? share : (attacker + defender > 0 ? attacker / (attacker + defender) : 0.5);
  return {
    key, label, verdict, leader,
    attacker: { value: attacker, text: formatPoints(attacker), percent: Math.round(attackerShare * 100) },
    defender: { value: defender, text: formatPoints(defender), percent: 100 - Math.round(attackerShare * 100) }
  };
}

// Odnos snaga kao suprotstavljeni stubici: kopno, vazduh i prodor (ili snaga prema pragu u bitki susreta).
function buildStrengthDuel(comparison) {
  if (!comparison) return null;
  const rebalanced = isRebalancedRuleset(comparison.rulesetVersion);
  const { ground, air, push } = comparison;
  return {
    source: comparison.source === 'live' ? 'Procjena iz trenutnog sastava' : 'Iz posljednjeg odigranog kruga',
    rows: [
      duelRow('ground', rebalanced ? 'Napad na kopnene ciljeve' : 'Kopno', ground.attacker.fund, ground.defender.fund, ground.attackerShare, ground.leader,
        resolveDomainVerdict(ground.attacker.fund, ground.defender.fund, ground.leader, 'na kopnu')),
      duelRow('air', rebalanced ? 'Protivvazdušna borba' : 'Vazduh', air.attacker.fund, air.defender.fund, air.attackerShare, air.leader, resolveAirVerdict(air)),
      duelRow('push', rebalanced ? 'Prodor manevarskih snaga' : 'Prodor', push.attacker, push.defender, push.attackerShare, push.leader,
        resolveDomainVerdict(push.attacker, push.defender, push.leader, 'u prodoru'))
    ]
  };
}

// Bitka susreta: trenutna snaga strane prema referentnoj i pragu poraza.
function buildContactSides(contact) {
  if (!contact) return null;
  const side = (key, data) => {
    const status = resolveContactSideStatus(data);
    return { key, percent: status.fillPercent, threshold: status.thresholdPercent, text: `${status.percentLabel} snage`, hint: `prag poraza ${status.thresholdLabel}`, limit: status.thresholdLabel, isBroken: status.isBroken };
  };
  const [attacker, defender] = [side('attacker', contact.attacker), side('defender', contact.defender)];
  // Pragovi dolaze iz pravila partije, pa mogu biti različiti za napad i odbranu.
  const rule = attacker.limit === defender.limit
    ? `Strana gubi bitku kad joj snaga padne na ${attacker.limit} početne.`
    : `Strana gubi bitku kad joj snaga padne na prag: napad na ${attacker.limit}, odbrana na ${defender.limit} početne.`;
  return { radiusKm: contact.radiusKm, rule, attacker, defender };
}

function sumRoundLosses(casualties, roundId) {
  return (casualties ?? []).filter((entry) => entry.roundId === roundId).reduce((totals, entry) => ({
    ...totals, [entry.side]: (totals[entry.side] ?? 0) + (Number(entry.lostQuantity) || 0)
  }), { attacker: 0, defender: 0 });
}

// Runde kao vremenska linija: runda → gubici, najnovija prva (bitka ne pomera front).
function buildRoundTimeline(rounds, casualties, { isContact = false } = {}) {
  return [...(rounds ?? [])].reverse().map((round) => {
    const losses = sumRoundLosses(casualties, round.id);
    return {
      key: round.id,
      title: `Runda ${round.roundNumber}`,
      date: formatWarDate(round.resolvedYear, round.resolvedMonth),
      tone: losses.attacker === losses.defender ? 'neutral' : losses.attacker < losses.defender ? 'attacker' : 'defender',
      headline: losses.attacker === losses.defender ? 'izjednačeni gubici' : losses.attacker < losses.defender ? 'napad nanosi veće gubitke' : 'odbrana nanosi veće gubitke',
      losses,
      lossText: `gubici: napad ${losses.attacker} kom. · odbrana ${losses.defender} kom.`,
      adjusted: Boolean(round.balance?.manuallyAdjusted)
    };
  });
}

function activeCount(side) {
  return (side?.engagements ?? []).filter((entry) => entry.status === 'active').length;
}

// Odluke za strane za koje igrac smije da djeluje: pojacaj, povuci se, zavrsi i ponudi mir, sa posljedicom.
function buildBattleDecisions({ detail, canAct }) {
  const { battle, war, simulation, attacker, defender } = detail;
  if (battle.status !== 'active') return { roles: [], peace: null };
  const roles = ['attacker', 'defender'].filter((role) => canAct(role)).map((role) => {
    const side = role === 'attacker' ? attacker : defender;
    const engaged = activeCount(side);
    const canConclude = role === 'attacker' ? battle.canAttackerConclude : battle.canDefenderConclude;
    const decisions = [
      { key: 'reinforce', kind: 'link', label: 'Pojačaj', to: `/simulations/${simulation.id}/map`, variant: 'primary',
        consequence: battle.isContact ? 'Jedinica ulazi u bitku kada na mapi stigne u njen radijus.' : 'Jedinica ulazi u bitku dolaskom na front na mapi.' },
      { key: 'withdraw', kind: 'withdraw', label: 'Povuci se', variant: 'danger', disabled: engaged === 0,
        consequence: engaged === 0 ? 'Nema angažovanih jedinica.' : `Biraš koje od angažovanih jedinica (${engaged}) izlaze iz bitke; povučene više ne gube u ovoj bici.` }
    ];
    if (!battle.isContact) {
      decisions.push({ key: 'conclude', kind: 'conclude', label: 'Završi bitku', variant: 'secondary', disabled: !canConclude,
        consequence: canConclude ? `Trajno prenosi ${formatTerritory(battle.frontPosition)} i oslobađa sve jedinice. ${resolveConclusionHint(battle, role)}` : resolveConclusionHint(battle, role) });
    }
    return { role, label: role === 'attacker' ? `Napad · ${battle.attackerStateName}` : `Odbrana · ${battle.defenderStateName}`, decisions };
  });
  const peace = roles.length && war.status === 'active'
    ? { to: `/simulations/${simulation.id}/wars/${war.id}?peace=1`, consequence: 'Otvara mirovni sporazum rata; potpisan mir završava bitke i oslobađa jedinice.' }
    : null;
  return { roles, peace };
}

export { buildBattleDecisions, buildBattleTiles, buildContactSides, buildFrontScale, buildRoundTimeline, buildStrengthDuel, resolveBattleColors };
