import { detectGovernmentChanges } from './chronicleGovernmentDetectors.js';

// Politicke promene izmedju dva snimka: egzil, konfederacije, UN sankcije, reparacije, UN trezor, vecina u gradu (REQ-SW-283)
// i imenovanja u vladama (REQ-SW-316).
function event(turnNumber, type, subject, category, importance, payload) {
  return { key: `${type}:${subject}:${turnNumber}`, type, category, importance, payload };
}

function stateRef(id, snapshot) {
  return { id: Number(id), name: snapshot.stateNames?.[id] ?? snapshot.states?.[id]?.name ?? '' };
}

function countCities(cities) {
  const counts = new Map();
  Object.values(cities ?? {}).forEach((city) => counts.set(String(city.stateId), (counts.get(String(city.stateId)) ?? 0) + 1));
  return counts;
}

// Drzava koja je izgubila poslednji grad nastavlja kao vlada u egzilu.
function detectExile(prev, next, turnNumber) {
  const before = countCities(prev.cities);
  const after = countCities(next.cities);
  return Object.keys(prev.states)
    .filter((id) => (before.get(id) ?? 0) > 0 && !after.get(id) && next.stateNames?.[id] && !next.unifiedStateIds?.includes(Number(id)))
    .map((id) => {
      const occupiers = [...new Set(Object.values(next.cities)
        .filter((city) => String(city.occupiedFromStateId) === id).map((city) => String(city.stateId)))];
      return event(turnNumber, 'government_exile', id, 'politics', 80, {
        state: stateRef(id, next), occupiers: occupiers.map((occupierId) => stateRef(occupierId, next)), lostCities: before.get(id)
      });
    });
}

function detectConfederations(prev, next, turnNumber) {
  const before = prev.politics?.confederations;
  const after = next.politics?.confederations;
  if (!before || !after) return [];
  const events = [];
  Object.entries(after).forEach(([confId, members]) => {
    const confederation = stateRef(confId, next);
    const previous = before[confId];
    if (!previous) {
      events.push(event(turnNumber, 'confederation_founded', confId, 'politics', 70, {
        confederation, members: members.map((id) => stateRef(id, next))
      }));
      return;
    }
    members.filter((id) => !previous.includes(id)).forEach((id) => events.push(event(turnNumber, 'confederation_joined', `${confId}:${id}`, 'politics', 60, {
      confederation, state: stateRef(id, next), memberCount: members.length
    })));
    previous.filter((id) => !members.includes(id)).forEach((id) => events.push(event(turnNumber, 'confederation_left', `${confId}:${id}`, 'politics', 60, {
      confederation, state: stateRef(id, next), memberCount: members.length
    })));
  });
  Object.entries(before).filter(([confId]) => !after[confId]).forEach(([confId, members]) => {
    events.push(event(turnNumber, 'confederation_dissolved', confId, 'politics', 65, {
      confederation: stateRef(confId, prev), members: members.map((id) => stateRef(id, prev))
    }));
  });
  return events;
}

function detectSanctions(prev, next, turnNumber) {
  const before = prev.politics?.sanctions;
  const after = next.politics?.sanctions;
  if (!before || !after) return [];
  return [
    ...Object.entries(after).filter(([id]) => !before[id])
      .map(([id, sanction]) => event(turnNumber, 'un_sanctions', id, 'un', 55, sanction)),
    ...Object.entries(before).filter(([id]) => !after[id])
      .map(([id, sanction]) => event(turnNumber, 'un_sanctions_lifted', id, 'un', 45, sanction))
  ];
}

function detectReparations(prev, next, turnNumber) {
  const before = prev.politics?.reparations;
  const after = next.politics?.reparations;
  if (!before || !after) return [];
  return Object.entries(after)
    .filter(([id, reparation]) => reparation.status === 'completed' && before[id]?.status === 'active')
    .map(([id, reparation]) => event(turnNumber, 'reparations_paid', id, 'politics', 35, reparation));
}

function detectTreasury(prev, next, turnNumber) {
  const before = prev.world?.unTreasury;
  const after = next.world?.unTreasury;
  if (!Number.isFinite(before) || !Number.isFinite(after) || before <= 0 || after > 0) return [];
  return [event(turnNumber, 'un_treasury_empty', 'un', 'un', 40, { previous: before, value: after })];
}

function nationalityRef(id, snapshot) {
  return { nationalityId: Number(id), name: snapshot.nationalityNames?.[id] ?? `Nacionalnost #${id}` };
}

// Promena vecinske nacionalnosti grada (bez gradova koji nemaju podatke o sastavu).
function detectCityMajority(prev, next, turnNumber) {
  return Object.entries(next.cities).flatMap(([id, city]) => {
    const before = prev.cities?.[id]?.majorityNationality;
    if (!before || !city.majorityNationality || before === city.majorityNationality) return [];
    return [event(turnNumber, 'city_majority', id, 'politics', 40, {
      city: { id: Number(id), name: city.name },
      state: stateRef(city.stateId, next),
      nationality: nationalityRef(city.majorityNationality, next),
      previous: nationalityRef(before, next),
      share: city.majorityShare ?? null
    })];
  });
}

function detectPoliticsChanges(prev, next, turnNumber) {
  if (!prev?.states || !next?.states) return [];
  return [
    ...detectExile(prev, next, turnNumber),
    ...detectConfederations(prev, next, turnNumber),
    ...detectSanctions(prev, next, turnNumber),
    ...detectReparations(prev, next, turnNumber),
    ...detectTreasury(prev, next, turnNumber),
    ...detectCityMajority(prev, next, turnNumber),
    ...detectGovernmentChanges(prev, next, turnNumber)
  ];
}

export { detectPoliticsChanges };
