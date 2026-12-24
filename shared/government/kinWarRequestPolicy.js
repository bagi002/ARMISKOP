import { resolveBlocStateIds, sameConfederationBloc } from './warTensionBloc.js';

// Zahtjev stvorenoj drzavi da objavi rat i drzavi sa kojom maticna nije u ratu (REQ-SW-932, Issue #418).
const KIN_WAR_REQUEST = Object.freeze({
  SPONSOR_AT_PEACE: -15,
  NO_BORDER: -15,
  NO_ARMY: -40,
  HOPELESS: -40,
  HOPELESS_RATIO: 0.3,
  TENSION_SHARE: 0.5,
  FRIENDLY_SHARE: 0.5
});

function round(value) {
  return Math.round(value * 10) / 10;
}

// Razlog zbog kojeg meta nije moguca ili null. input: { targetId, movementId, sponsorId, confederationOf, membersOf,
// enemies, allies, pactIds, landlessIds, joinableEnemyIds, foreignWarEnemyIds } (skupovi ID-jeva iz ugla stvorene drzave).
function resolveKinWarTargetBlocker(input) {
  const target = Number(input.targetId);
  if (target === input.movementId) return 'Država ne može objaviti rat sama sebi.';
  if (sameConfederationBloc(input.confederationOf, input.sponsorId, target)) return 'Meta je tvoja država ili je u tvojoj konfederaciji.';
  if (sameConfederationBloc(input.confederationOf, input.movementId, target)) return 'Meta je u istoj konfederaciji sa njom.';
  if (input.enemies.has(target)) return 'Već je u ratu sa tom državom.';
  if (input.joinableEnemyIds.has(target)) return 'Sa tom državom već ratuješ: traži ulazak u taj rat.';
  if (input.foreignWarEnemyIds?.has(target)) return 'Sa njom vodiš rat za nezavisnost ili ustanak, a u njega treće države ne ulaze.';
  if (input.landlessIds.has(target)) return 'Ta država nema teritoriju.';
  // Napad na clanicu uvodi njenu KF i clanice, pa savez sa bilo kojom od njih cini metu nemogucom.
  if (resolveBlocStateIds(input.confederationOf, input.membersOf, target).some((id) => input.allies.has(id))) return 'Rat bi prekršio njen savez.';
  if (input.pactIds.has(target)) return 'Mirovni sporazum sa tom državom zabranjuje rat.';
  return null;
}

// Situacija za ocjenu zahtjeva: pola zbira ratne napetosti (odnos, povodi, snage, pakt, UN, kasa, drugi ratovi),
// pa prijateljstvo sa metom, granica, beznadezna snaga i to da li maticna drzava vec ratuje sa metom.
function kinWarSituation({ tensionParts = [], superiority = 0, targetRelation = 0, hasBorder, ownPoints, sponsorAtWar }) {
  const tension = tensionParts.reduce((sum, part) => sum + part.value, 0);
  const notes = [`odnos sa metom ${Math.round(targetRelation)}`, `snage ${round(superiority)}x`];
  let value = tension * KIN_WAR_REQUEST.TENSION_SHARE - Math.max(0, targetRelation) * KIN_WAR_REQUEST.FRIENDLY_SHARE;
  if (!(ownPoints > 0)) {
    value += KIN_WAR_REQUEST.NO_ARMY;
    notes.push('nema vojsku');
  } else if (superiority < KIN_WAR_REQUEST.HOPELESS_RATIO) {
    value += KIN_WAR_REQUEST.HOPELESS;
    notes.push('preslaba je');
  }
  if (!hasBorder) {
    value += KIN_WAR_REQUEST.NO_BORDER;
    notes.push('nema zajedničku granicu');
  }
  if (!sponsorAtWar) {
    value += KIN_WAR_REQUEST.SPONSOR_AT_PEACE;
    notes.push('ti nisi u ratu sa tom državom');
  }
  // Odnos, nadmoc i slabost su vec opisani gore; ostaju povodi, pakt, UN, kasa i drugi ratovi.
  tensionParts.filter((part) => part.value !== 0 && !/^(odnos|nadmoć|slabija vojska|bez povoda)/.test(part.label))
    .forEach((part) => notes.push(part.label));
  return { value: Math.round(value), note: notes.join(', ') };
}

export { KIN_WAR_REQUEST, kinWarSituation, resolveKinWarTargetBlocker };
