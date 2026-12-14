import { detectGovernmentChanges } from './chronicleGovernmentDetectors.js';

// Politicke promene izmedju dva snimka: egzil, konfederacije, UN sankcije, reparacije, UN trezor, vecina u gradu (REQ-SW-283)
// i imenovanja u vladama (REQ-SW-316).
function event(turnNumber, type, subject, category, importance, payload) {
  return { key: `${type}:${subject}:${turnNumber}`, type, category, importance, payload };
}

function stateRef(id, snapshot) {
  return { id: Number(id), name: snapshot.stateNames?.[id] ?? snapshot.states?.[id]?.name ?? '' };
}

// Stari snimci imaju povrsinu drzave, ali nemaju spisak drzalaca celija.
function detectExile(prev, next, turnNumber) {
  if (!Array.isArray(next.controlledStateIds)) return [];
  const after = new Set(next.controlledStateIds);
  const before = new Set(prev.controlledStateIds ?? Object.entries(prev.states)
    .filter(([, state]) => state.territory > 0).map(([id]) => Number(id)));
  const unified = new Set(next.unifiedStateIds ?? []);
  return [...before]
    .filter((id) => next.states[id] && !next.states[id].isConfederation && !after.has(id) && !unified.has(id))
    .map((id) => {
      const occupiers = [...new Set(Object.values(next.cities ?? {})
        .filter((city) => Number(city.occupiedFromStateId) === id).map((city) => city.stateId))];
      return event(turnNumber, 'government_exile', id, 'politics', 80, {
        state: stateRef(id, next), occupiers: occupiers.map((occupierId) => stateRef(occupierId, next))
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
