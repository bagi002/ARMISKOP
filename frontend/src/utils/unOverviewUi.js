import { formatRoundedCurrency } from './displayNumber';

// Pregled UN stranice (REQ-SW-208): metrike zaglavlja, glavni tabovi sa oznakama paznje i lista stavki koje traze paznju.
function countPending(items) {
  return (items ?? []).filter((item) => item.status === 'pending').length;
}

function buildUnAttentionItems(unOrganization) {
  const memberships = (unOrganization.membershipRequests ?? []).filter((request) => request.status === 'pending').map((request) => ({
    key: `membership-${request.id}`, kind: 'Prijem clanice', title: request.stateName, tone: 'attention',
    votes: { yes: request.yesVotes, no: request.noVotes }, action: 'Glasaj', target: { tab: 'assembly', section: 'admission' }
  }));
  const resolutions = (unOrganization.resolutions ?? []).filter((resolution) => resolution.status === 'pending').map((resolution) => ({
    key: `resolution-${resolution.id}`, kind: 'Rezolucija na glasanju', title: `#${resolution.resolutionNumber} · ${resolution.title}`,
    tone: 'attention', votes: { yes: resolution.yesVotes, no: resolution.noVotes }, action: 'Glasaj',
    target: { tab: 'resolutions', section: 'votes' }
  }));
  const violations = (unOrganization.complianceBoard ?? []).filter((row) => row.violationCount > 0).map((row) => ({
    key: `violation-${row.stateId}`, kind: 'Prekrsaj obaveza', title: row.stateName, tone: 'alert',
    detail: `${row.violationCount} prekrsaja${Number(row.budgetFine ?? 0) > 0 ? ` · kazna ${formatRoundedCurrency(row.budgetFine)} / potez` : ''}`,
    action: 'Nadzor', target: { tab: 'compliance' }
  }));
  return [...memberships, ...resolutions, ...violations];
}

function buildUnOverview(unOrganization) {
  const pendingMemberships = countPending(unOrganization.membershipRequests);
  const pendingResolutions = countPending(unOrganization.resolutions);
  const enforcedCount = (unOrganization.resolutions ?? []).filter((resolution) => resolution.isEnforced).length;
  const violationCount = Number(unOrganization.totalViolationCount ?? 0);
  const violatingMembers = (unOrganization.complianceBoard ?? []).filter((row) => row.violationCount > 0).length;
  const activeLoans = (unOrganization.imfLoans ?? []).filter((loan) => loan.status === 'active').length;
  const memberCount = (unOrganization.memberStates ?? []).length;
  const attentionItems = buildUnAttentionItems(unOrganization);

  const metrics = [
    { key: 'members', label: 'Clanice', value: memberCount, hint: `Prag vecine ${unOrganization.majorityThreshold}` },
    { key: 'votes', label: 'Otvorena glasanja', value: pendingMemberships + pendingResolutions,
      hint: 'Prijem i rezolucije', tone: pendingMemberships + pendingResolutions > 0 ? 'attention' : '' },
    { key: 'enforced', label: 'Rezolucije na snazi', value: enforcedCount, hint: 'Trajna pravila i mere' },
    { key: 'violations', label: 'Prekrsaji', value: violationCount,
      hint: violatingMembers > 0 ? `${violatingMembers} clanica krsi obaveze` : 'Sve clanice uskladjene', tone: violationCount > 0 ? 'alert' : '' },
    { key: 'treasury', label: 'Trezor', value: formatRoundedCurrency(unOrganization.treasuryBudget ?? 0),
      hint: activeLoans > 0 ? `${activeLoans} aktivnih MMF kredita` : 'Bez aktivnih kredita', tone: 'primary' }
  ];

  const tabs = [
    { key: 'overview', label: 'Pregled', hint: 'Sta trazi paznju i najnovije', badge: attentionItems.length,
      badgeTone: violatingMembers > 0 ? 'alert' : 'attention' },
    { key: 'assembly', label: 'Skupstina', hint: 'Clanice, prijem i hronologija', badge: pendingMemberships, badgeTone: 'attention' },
    { key: 'resolutions', label: 'Rezolucije', hint: 'Glasanja, novi predlog i arhiva', badge: pendingResolutions, badgeTone: 'attention' },
    { key: 'compliance', label: 'Nadzor', hint: 'Sprovodjenje po clanicama', badge: violatingMembers, badgeTone: 'alert' },
    { key: 'treasury', label: 'Trezor', hint: 'Prilivi, MMF krediti i UN vojske', badge: activeLoans, badgeTone: 'info' }
  ];

  return { metrics, tabs, attentionItems };
}

function resolveInitialSections(unOrganization) {
  return {
    assembly: countPending(unOrganization.membershipRequests) > 0 ? 'admission' : 'members',
    resolutions: countPending(unOrganization.resolutions) > 0 ? 'votes' : 'composer',
    treasury: 'inflows'
  };
}

export { buildUnAttentionItems, buildUnOverview, resolveInitialSections };
