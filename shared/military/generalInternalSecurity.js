import { centralPost } from './generalPeaceDistricts.js';
import { distanceKm, holderOf, nearestBy } from './generalGeometry.js';
import { SECURITY_TENSION_MIN, resolveMemberUnrest } from './generalMemberUnrest.js';
import { moveAction } from './generalSectorAssign.js';

// Unutrasnja sigurnost KF u ratu (Issue #339, REQ-SW-866). Iz rezerve (ne sa fronta) KF drzi po jednu
// jedinicu u sredisnjem gradu svake republike sa napetoscu >= 0.5 koja nije strana u ratu. Ukupno najvise
// pola rezerve, najvise 3 republike; jedinica koja je vec tamo ili ide tamo ostaje na zadatku.
const SECURITY_SHARE_OF_RESERVE = 0.5;
const MAX_SECURITY_POSTS = 3;
const ON_POST_KM = 15;

function memberCity(world, stateId) {
  const posts = world.cities.filter((city) => holderOf(world, city.cell) === stateId
    && (!world.isAllowed || world.isAllowed(city.cell)))
    .map((city) => ({ cityId: city.id, center: city.cell, label: city.name }));
  return posts.length ? centralPost(world, posts) : null;
}

function heldFor(world, block, post) {
  const unit = world.armyUnits.find((entry) => entry.id === block.unitIds[0]);
  return distanceKm(world, block.cell, post.center) <= ON_POST_KM || Number(unit?.order?.target?.cell) === post.center;
}

// Skida jedinice unutrasnje sigurnosti iz pool-a; vraca naloge, belesku i snagu koja se broji u rezervu.
function splitInternalSecurity(world, pool, share) {
  const empty = { actions: [], notes: [], strength: 0 };
  if (!(share > 0) || !world.memberUnrest?.length) return empty;
  const ground = pool.filter((block) => block.kind === 'ground');
  const cap = ground.reduce((sum, block) => sum + block.strength, 0) * share * SECURITY_SHARE_OF_RESERVE;
  const hot = [...resolveMemberUnrest(world).values()]
    .filter((member) => member.tension >= SECURITY_TENSION_MIN && !world.enemyStates.has(member.stateId))
    .sort((left, right) => right.tension - left.tension || left.stateId - right.stateId)
    .slice(0, MAX_SECURITY_POSTS);
  const result = { actions: [], notes: [], strength: 0 };
  const placed = [];
  for (const member of hot) {
    const post = memberCity(world, member.stateId);
    if (!post) continue;
    const candidates = pool.filter((block) => block.kind === 'ground' && result.strength + block.strength <= cap);
    const block = candidates.find((entry) => heldFor(world, entry, post)) ?? nearestBy(world, post.center, candidates)?.item;
    if (!block) continue;
    pool.splice(pool.indexOf(block), 1);
    result.strength += block.strength;
    placed.push(`${member.name ?? `#${member.stateId}`} (${post.label}, težnja ${Math.round(member.desire)}%)`);
    if (distanceKm(world, block.cell, post.center) > ON_POST_KM) {
      result.actions.push(moveAction(block, post.center, `Rezerva: unutrašnja sigurnost, ${member.name ?? 'republika'}`));
    }
  }
  if (placed.length) result.notes.push(`Unutrašnja sigurnost KF u ratu (iz rezerve): ${placed.join(', ')}.`);
  return result;
}

export { splitInternalSecurity };
