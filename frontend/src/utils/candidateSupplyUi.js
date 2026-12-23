// Zasto na funkciju niko ne moze biti imenovan i sta igrac moze da uradi (REQ-SW-1385).
// Pravilo servera: konfederacija smije uzeti inzenjera iz vlade clanice (REQ-SW-1390), inace se inzenjer iz neke vlade
// ne preuzima; samo premijer moze doci iz iste vlade.

function countEngineers(count) {
  const tens = count % 100;
  const ones = count % 10;
  if (ones === 1 && tens !== 11) return { noun: 'inženjer', verb: 'radi' };
  if (ones >= 2 && ones <= 4 && (tens < 12 || tens > 14)) return { noun: 'inženjera', verb: 'rade' };
  return { noun: 'inženjera', verb: 'radi' };
}

function listAppointable(record, post) {
  return (record?.candidates ?? []).filter((candidate) => !candidate.governmentPost || candidate.inMemberGovernment
    || (post?.isPremier && candidate.governmentStateId === record.state?.id));
}

function describeOccupied(engineers, stateId) {
  const own = engineers.filter((engineer) => Number(engineer.governmentStateId) === Number(stateId)).length;
  const { noun, verb } = countEngineers(engineers.length);
  if (own === engineers.length) return `${engineers.length} ${noun} već ${verb} u ovoj vladi.`;
  const states = [...new Set(engineers.filter((engineer) => Number(engineer.governmentStateId) !== Number(stateId))
    .map((engineer) => engineer.governmentStateName).filter(Boolean))];
  const where = states.length === 1 ? `u vladi države ${states[0]}` : 'u vladama republika';
  return `${engineers.length} ${noun} već ${verb} ${own ? 'u ovoj vladi i ' : ''}${where}.`;
}

// null = ima koga imenovati. peopleTo vodi na Narod, gdje su univerziteti.
function describeCandidateShortage(record, post) {
  if (!record || listAppointable(record, post).length > 0) return null;
  const occupied = (record.candidates ?? []).filter((candidate) => candidate.governmentPost);
  const simulationId = record.simulation?.id;
  return {
    reason: occupied.length ? describeOccupied(occupied, record.state?.id) : 'U državi nema slobodnih inženjera.',
    advice: occupied.length
      ? 'Školuj nove inženjere na univerzitetu ili sačekaj da se neko od njih oslobodi funkcije.'
      : 'Inženjeri dolaze sa univerziteta. Diplomata se prvo opoziva iz ambasade.',
    peopleTo: simulationId && record.state?.id ? `/simulations/${simulationId}/states/${record.state.id}?tab=people` : null
  };
}

// Uslovi za rekonstrukciju koji nedostaju; prazna lista = moze da pocne.
function listReshuffleBlockers(record) {
  const { candidates = [], minimum = 2, nextTurn = null } = record?.reshuffle ?? {};
  const premier = record?.posts?.find(({ isPremier }) => isPremier);
  const occupied = (record?.posts ?? []).filter(({ isPremier, holder }) => !isPremier && holder).length;
  return [
    premier?.holder ? null : 'Vlada nema premijera. Prvo imenuj premijera.',
    occupied >= minimum ? null
      : `Mijenjaju se samo popunjeni resori: potrebna su najmanje ${minimum}, a popunjeno je ${occupied}. Prazan resor se popunjava sa „Imenuj“.`,
    nextTurn !== null && record.turnNumber < nextTurn ? `Sljedeća rekonstrukcija je dostupna od poteza ${nextTurn}.` : null,
    candidates.length >= minimum ? null : `Potrebna su najmanje ${minimum} slobodna kandidata, a slobodno je ${candidates.length}.`
  ].filter(Boolean);
}

export { describeCandidateShortage, listAppointable, listReshuffleBlockers };
