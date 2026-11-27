// Ponude kredita AI zajmodavaca (REQ-SW-674): jedna ponuda po primaocu u periodu, bez ponude
// primaocu koji vec trazi kredit, i pauza zajmodavcu cije je ponude primalac odbio ili pustio da istekne.

const CREDIT_OFFER_COOLDOWN_TURNS = 4;
const CREDIT_REJECT_COOLDOWN_TURNS = 12;

function isClosedWithoutDeal(status) {
  return status === 'rejected' || status === 'expired';
}

// Zasto se drzavi ne nudi kredit (tekst) ili null ako ponuda smije ici.
function creditOfferBlock({ borrowerId, lenderId, turnNumber, offers = [], openRequests = [] }) {
  const borrower = Number(borrowerId);
  const turn = Number(turnNumber) || 0;
  if (openRequests.some((decision) => Number(decision.payload?.borrowerId) === borrower)) {
    return 'vec trazi kredit od druge drzave';
  }
  const toBorrower = offers.filter((decision) => Number(decision.payload?.borrowerId) === borrower);
  if (toBorrower.some((decision) => decision.status === 'pending')) return 'vec ima ponudu kredita na cekanju';
  if (toBorrower.some((decision) => turn - Number(decision.createdTurn) < CREDIT_OFFER_COOLDOWN_TURNS)) {
    return `dobila je ponudu u posljednja ${CREDIT_OFFER_COOLDOWN_TURNS} poteza`;
  }
  const refused = toBorrower.some((decision) => Number(decision.payload?.lenderId) === Number(lenderId)
    && isClosedWithoutDeal(decision.status)
    && turn - Number(decision.createdTurn) < CREDIT_REJECT_COOLDOWN_TURNS);
  if (refused) return `odbila je nasu ponudu u posljednjih ${CREDIT_REJECT_COOLDOWN_TURNS} poteza`;
  return null;
}

// needy: [{ id, relation, need }] -> prva drzava koja smije dobiti ponudu (najbolji odnos, pa najveci manjak).
// goalBias (REQ-SW-686): blagi bonus odnosu ka ciljnim drzavama.
function pickCreditTarget({ needy = [], lenderId, turnNumber, offers = [], openRequests = [], goalBias = null }) {
  const sorted = [...needy].sort((left, right) => {
    const leftRel = left.relation + (goalBias?.grantScoreAdjust?.(left.id) ?? 0);
    const rightRel = right.relation + (goalBias?.grantScoreAdjust?.(right.id) ?? 0);
    return rightRel - leftRel || right.need - left.need;
  });
  const blocked = [];
  for (const candidate of sorted) {
    const reason = creditOfferBlock({ borrowerId: candidate.id, lenderId, turnNumber, offers, openRequests });
    if (!reason) return { target: candidate, blocked };
    blocked.push({ ...candidate, reason });
  }
  return { target: null, blocked };
}

export {
  CREDIT_OFFER_COOLDOWN_TURNS,
  CREDIT_REJECT_COOLDOWN_TURNS,
  creditOfferBlock,
  pickCreditTarget
};
