import { countNoun, formatMoney, formatNumber, formatPercent, stateLink, warLink } from './chronicleFormat.js';

// Sabloni UN vesti: clanstvo, rezolucije i MMF krediti (REQ-SW-241, REQ-SW-272).
function voteDetails(p) {
  if (!p.votes || p.votes.yes + p.votes.no === 0) return [];
  return [`Glasanje: ${countNoun(p.votes.yes, 'glas', 'glasa', 'glasova')} za, ${countNoun(p.votes.no, 'glas', 'glasa', 'glasova')} protiv`];
}

function resolutionDetails(p) {
  return [
    ...(p.proposer?.name ? [`Predlagac: ${p.proposer.name}`] : []),
    ...(p.target ? [`Odnosi se na: ${p.target.name}`] : []),
    ...(p.war ? [`Rat: ${p.war.name}, mandat za stranu ${p.war.sideName}`] : []),
    ...(p.repealsNumber ? [`Ukida rezoluciju ${p.repealsNumber}`] : []),
    ...voteDetails(p)
  ];
}

function subjectOf(p) {
  if (p.kind === 'mandate' && p.war) return `mandat UN vojske u ratu "${p.war.name}"`;
  if (p.kind === 'repeal' && p.repealsNumber) return `ukidanje rezolucije ${p.repealsNumber}`;
  if (p.target) return `mere protiv drzave ${p.target.name}`;
  return `"${p.title}"`;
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
      title: p.mode === 'expulsion' ? `${p.state.name} iskljucena iz UN` : `${p.state.name} napusta UN`,
      body: p.mode === 'expulsion'
        ? `Clanice su na osnovu usvojene rezolucije iskljucile drzavu ${p.state.name}.${membersLine(p)}`
        : `${p.state.name} je istupila iz Ujedinjenih nacija i vise ne ucestvuje u glasanju.${membersLine(p)}`
    }),
    (p) => ({
      title: p.mode === 'expulsion' ? `Iskljucenje iz UN: ${p.state.name}` : `Izlazak iz UN: ${p.state.name}`,
      body: `${p.state.name} vise nije clanica UN.${membersLine(p)}`
    })
  ],
  un_admission_rejected: [
    (p) => ({ title: `UN odbile prijem drzave ${p.state.name}`, body: 'Zahtev za clanstvo nije dobio potrebnu vecinu clanica.' }),
    (p) => ({ title: `${p.state.name} ostaje van UN`, body: 'Clanice su glasale protiv prijema.' })
  ],
  un_membership_requested: [
    (p) => ({ title: `${p.state.name} trazi prijem u UN`, body: 'Zahtev za clanstvo je podnet; o njemu glasaju clanice.' }),
    (p) => ({ title: `Zahtev za clanstvo: ${p.state.name}`, body: `${p.state.name} zeli da postane clanica Ujedinjenih nacija.` })
  ],
  resolution_proposed: [
    withDetails((p) => ({ title: `Predlozena rezolucija ${p.number}`, body: `${p.proposer?.name ?? 'Clanica'} predlaze ${subjectOf(p)}. Glasanje je u toku.` })),
    withDetails((p) => ({ title: `Pred UN: ${p.title}`, body: `Rezolucija ${p.number} je podneta clanicama na glasanje.` }))
  ],
  resolution_adopted: [
    withDetails((p) => ({
      title: `UN usvojile rezoluciju br. ${p.number}`,
      body: p.target
        ? `Rezolucija „${p.title}” odnosi se na državu ${p.target.name}.`
        : `Generalna skupština usvojila je prijedlog „${p.title}”.`
    })),
    withDetails((p) => ({
      title: p.kind === 'mandate' && p.war ? `UN vojska dobija mandat u ratu „${p.war.name}”` : `U Skupštini UN usvojena rezolucija br. ${p.number}`,
      body: `Članice su glasale za ${subjectOf(p)}.`
    }))
  ],
  resolution_rejected: [
    withDetails((p) => ({ title: `Odbijena rezolucija ${p.number}`, body: `Predlog "${p.title}" nije dobio potrebnu vecinu.` })),
    withDetails((p) => ({ title: `UN rekle ne: rezolucija ${p.number}`, body: `Clanice su odbile ${subjectOf(p)}.` }))
  ],
  imf_loan_disbursed: [
    (p) => ({ title: `MMF isplatio kredit drzavi ${p.state.name}`, body: `Iz trezora UN isplaceno je ${formatMoney(p.principal)}.`, details: loanDetails(p) }),
    (p) => ({ title: `${p.state.name} dobija MMF kredit`, body: `Kredit od ${formatMoney(p.principal)} je odobren i uplacen u budzet.`, details: loanDetails(p) })
  ],
  imf_loan_unfunded: [
    (p) => ({ title: `MMF bez novca za drzavu ${p.state.name}`, body: `Kredit je odobren, ali trezor UN nema ${formatMoney(p.principal)} za isplatu.`, details: loanDetails(p) }),
    (p) => ({ title: `Kredit drzavi ${p.state.name} nije isplacen`, body: 'Trezoru UN nedostaju sredstva za odobreni kredit.', details: loanDetails(p) })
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
