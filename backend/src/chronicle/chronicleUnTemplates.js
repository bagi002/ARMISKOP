import { countNoun, formatMoney, formatNumber, formatPercent, stateLink, warLink } from './chronicleFormat.js';

// Sabloni UN vesti: clanstvo, rezolucije i MMF krediti (REQ-SW-241, REQ-SW-272).
function voteDetails(p) {
  if (!p.votes || p.votes.yes + p.votes.no === 0) return [];
  return [`Glasanje: ${countNoun(p.votes.yes, 'glas', 'glasa', 'glasova')} za, ${countNoun(p.votes.no, 'glas', 'glasa', 'glasova')} protiv`];
}

function resolutionDetails(p) {
  return [
    ...(p.proposer?.name ? [`Predlagač: ${p.proposer.name}`] : []),
    ...(p.target ? [`Odnosi se na: ${p.target.name}`] : []),
    ...(p.war ? [`Rat: ${p.war.name}, mandat za stranu ${p.war.sideName}`] : []),
    ...(p.repealsNumber ? [`Ukida rezoluciju ${p.repealsNumber}`] : []),
    ...voteDetails(p)
  ];
}

function subjectOf(p) {
  if (p.kind === 'mandate' && p.war) return `mandat UN vojske u ratu „${p.war.name}“`;
  if (p.kind === 'repeal' && p.repealsNumber) return `ukidanje rezolucije ${p.repealsNumber}`;
  if (p.target) return `mjere protiv države ${p.target.name}`;
  return `„${p.title}“`;
}

function withDetails(render) {
  return (p) => ({ ...render(p), details: resolutionDetails(p), ...(p.document ? { document: { ...p.document, votes: p.votes } } : {}) });
}

function loanDetails(p) {
  return [
    `Iznos: ${formatMoney(p.principal)}`,
    `Kamata: ${formatPercent(p.interestPercent)}`,
    `Otplata: ${countNoun(p.installments, 'rata', 'rate', 'rata')}`,
    ...(p.resolutionNumber ? [`Rezolucija ${p.resolutionNumber}`] : [])
  ];
}

const membersLine = (p) => (p.memberCount ? ` UN sada broje ${countNoun(p.memberCount, 'članicu', 'članice', 'članica')}.` : '');

const unTemplates = {
  un_joined: [
    (p) => ({
      title: `${p.state.name} postaje članica UN`,
      body: `Generalna skupština odobrila je prijem. Nova članica može da glasa o rezolucijama.${membersLine(p)}`
    }),
    (p) => ({
      title: `UN primile državu ${p.state.name}`,
      body: `Usvojen je zahtjev za članstvo države ${p.state.name}.${membersLine(p)}`
    })
  ],
  un_left: [
    (p) => ({
      title: p.mode === 'expulsion' ? `${p.state.name} isključena iz UN` : `${p.state.name} napušta UN`,
      body: p.mode === 'expulsion'
        ? `Članice su na osnovu usvojene rezolucije isključile državu ${p.state.name}.${membersLine(p)}`
        : `${p.state.name} je istupila iz Ujedinjenih nacija i više ne učestvuje u glasanju.${membersLine(p)}`
    }),
    (p) => ({
      title: p.mode === 'expulsion' ? `Isključenje iz UN: ${p.state.name}` : `Izlazak iz UN: ${p.state.name}`,
      body: `${p.state.name} više nije članica UN.${membersLine(p)}`
    })
  ],
  un_admission_rejected: [
    (p) => ({ title: `UN odbile prijem države ${p.state.name}`, body: 'Zahtjev za članstvo nije dobio potrebnu većinu članica.' }),
    (p) => ({ title: `${p.state.name} ostaje van UN`, body: 'Članice su glasale protiv prijema.' })
  ],
  un_membership_requested: [
    (p) => ({ title: `${p.state.name} traži prijem u UN`, body: 'Zahtjev za članstvo je podnijet; o njemu glasaju članice.' }),
    (p) => ({ title: `Zahtjev za članstvo: ${p.state.name}`, body: `${p.state.name} želi da postane članica Ujedinjenih nacija.` })
  ],
  resolution_proposed: [
    withDetails((p) => ({ title: `Predložena rezolucija ${p.number}`, body: `${p.proposer?.name ?? 'Članica'} predlaže ${subjectOf(p)}. Glasanje je u toku.` })),
    withDetails((p) => ({ title: `Pred UN: ${p.title}`, body: `Rezolucija ${p.number} je podnijeta članicama na glasanje.` }))
  ],
  resolution_adopted: [
    withDetails((p) => ({
      title: `UN usvojile rezoluciju br. ${p.number}`,
      body: p.target
        ? `Rezolucija „${p.title}“ odnosi se na državu ${p.target.name}.`
        : `Generalna skupština usvojila je prijedlog „${p.title}“.`
    })),
    withDetails((p) => ({
      title: p.kind === 'mandate' && p.war ? `UN vojska dobija mandat u ratu „${p.war.name}“` : `U Skupštini UN usvojena rezolucija br. ${p.number}`,
      body: `Članice su glasale za ${subjectOf(p)}.`
    }))
  ],
  resolution_rejected: [
    withDetails((p) => ({ title: `Odbijena rezolucija ${p.number}`, body: `Prijedlog „${p.title}“ nije dobio potrebnu većinu.` })),
    withDetails((p) => ({ title: `UN rekle ne: rezolucija ${p.number}`, body: `Članice su odbile ${subjectOf(p)}.` }))
  ],
  imf_loan_disbursed: [
    (p) => ({ title: `MMF isplatio kredit državi ${p.state.name}`, body: `Iz trezora UN isplaćeno je ${formatMoney(p.principal)}.`, details: loanDetails(p) }),
    (p) => ({ title: `${p.state.name} dobija MMF kredit`, body: `Kredit od ${formatMoney(p.principal)} je odobren i uplaćen u budžet.`, details: loanDetails(p) })
  ],
  imf_loan_unfunded: [
    (p) => ({ title: `MMF bez novca za državu ${p.state.name}`, body: `Kredit je odobren, ali trezor UN nema ${formatMoney(p.principal)} za isplatu.`, details: loanDetails(p) }),
    (p) => ({ title: `Kredit državi ${p.state.name} nije isplaćen`, body: 'Trezoru UN nedostaju sredstva za odobreni kredit.', details: loanDetails(p) })
  ]
};

function unEventLinks(type, p) {
  if (type.startsWith('resolution_')) {
    return [
      { kind: 'un', id: p.resolutionId, label: `Rezolucija ${p.number}` },
      ...stateLink(p.target),
      ...(p.war ? warLink(p.war.id, p.war.name) : [])
    ];
  }
  return [...stateLink(p.state), { kind: 'un', id: 0, label: 'UN' }];
}

export { unEventLinks, unTemplates };
