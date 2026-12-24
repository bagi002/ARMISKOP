// Paket MMF kredita (REQ-SW-719): ministar finansija samo prijavi zahtjev za MMF kredit, a ministar spoljnih
// poslova clanice UN skupi zahtjeve na cekanju u jednu rezoluciju - kada ih ima bar IMF_BUNDLE_MIN ili kada
// najstariji ceka bar IMF_MAX_WAIT_MONTHS. Tako Skupstina ne glasa o svakom kreditu posebno.
const IMF_BUNDLE_MIN = 2;
const IMF_MAX_WAIT_MONTHS = 6;
const MAX_LOANS_PER_BUNDLE = 10;

const monthIndex = (year, month) => (Number(year) || 0) * 12 + (Number(month) || 1) - 1;

// Samo zahtjevi clanica UN (REQ-SW-719): kredit drzavi koja je izasla iz UN ne ulazi u paket.
function waitingImfLoans(snapshot) {
  const members = new Set((snapshot.memberStates ?? []).map((member) => Number(member.stateId)));
  return (snapshot.imfLoans ?? []).filter((loan) => loan.status === 'proposed' && loan.resolutionId === null
    && members.has(Number(loan.toStateId)))
    .sort((left, right) => left.id - right.id);
}

// nowMonthIndex: godina*12 + mjesec-1 trenutnog datuma simulacije (null = bez cekanja po vremenu).
function planImfBundle(snapshot, nowMonthIndex = null) {
  const loans = waitingImfLoans(snapshot).slice(0, MAX_LOANS_PER_BUNDLE);
  if (!loans.length) return null;
  const oldest = loans[0];
  const waited = nowMonthIndex === null || oldest.proposedYear === null
    ? 0 : nowMonthIndex - monthIndex(oldest.proposedYear, oldest.proposedMonth);
  if (loans.length < IMF_BUNDLE_MIN && waited < IMF_MAX_WAIT_MONTHS) return null;
  const total = loans.reduce((sum, loan) => sum + Math.max(0, Number(loan.principalAmount) || 0), 0);
  return {
    type: 'imf_bundle',
    loanIds: loans.map((loan) => loan.id),
    names: loans.map((loan) => loan.toStateName ?? `Država ${loan.toStateId}`),
    total,
    reason: `Predlog rezolucije: paket MMF kredita (${loans.length}) za ${loans.map((loan) => loan.toStateName).join(', ')}`
  };
}

function buildImfBundlePayload(world, action) {
  const amount = `${Math.round(action.total).toLocaleString('de-DE')} EUR`;
  return {
    title: (action.loanIds.length === 1 ? `MMF kredit za ${action.names[0]}` : `Paket MMF kredita (${action.loanIds.length})`).slice(0, 120),
    description: `${world.stateName} predlaže da UN odobri MMF kredite na čekanju (ukupno ${amount}) za: ${action.names.join(', ')}.`,
    proposerStateId: world.stateId,
    resolutionKind: 'new',
    imfLoanIds: action.loanIds
  };
}

export { IMF_BUNDLE_MIN, IMF_MAX_WAIT_MONTHS, buildImfBundlePayload, monthIndex, planImfBundle, waitingImfLoans };
