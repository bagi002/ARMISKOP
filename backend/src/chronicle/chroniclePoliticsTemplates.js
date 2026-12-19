import { cityLink, countNoun, formatMoney, formatNumber, listNames, stateLink } from './chronicleFormat.js';

// Sabloni politickih vesti: egzil, konfederacije, UN sankcije i trezor, reparacije, vecina u gradu (REQ-SW-283).
const SANCTION_LABELS = { arms_trade_embargo: 'embargo na trgovinu oruzjem', financial_sanctions: 'finansijske sankcije' };

function members(count) {
  return countNoun(count, 'clanica', 'clanice', 'clanica');
}

// Glasanje clanica o nezavisnosti (REQ-SW-802).
const VOTE_OUTCOME = { peaceful: 'mirni razlaz', war: 'rat' };

function voteNames(p, vote) {
  return p.vote.ballots.filter((ballot) => ballot.vote === vote).map((ballot) => ballot.name);
}

function voteDetails(p) {
  const peaceful = voteNames(p, 'peaceful');
  const war = voteNames(p, 'war');
  return [
    `Za mir (${peaceful.length}): ${peaceful.join(', ') || '-'}`,
    `Za rat (${war.length}): ${war.join(', ') || '-'}`,
    ...(p.vote.decidedBy === 'strength' ? [`Izjednačeno; snaga mir ${p.vote.peacefulStrength} : rat ${p.vote.warStrength}`] : [])
  ];
}

function voteVerdict(p) {
  if (!p.vote.outcome) return 'Glasovi su izjednaceni i po snazi, pa je odluku donijela konfederacija.';
  const by = p.vote.decidedBy === 'strength' ? 'jace clanice prevagnule su' : 'vecina clanica glasala je';
  return `Kod izjasnjavanja o nezavisnosti drzave ${p.state.name} ${by} za: ${VOTE_OUTCOME[p.vote.outcome]}.`;
}

function sanctionLabel(p) {
  return SANCTION_LABELS[p.type] ?? 'sankcije';
}

const politicsTemplates = {
  government_exile: [
    (p) => ({
      title: `${p.state.name}: vlada u egzilu`,
      body: `Drzava je izgubila i posljednju celiju teritorije${p.occupiers.length ? ` (okupator: ${listNames(p.occupiers)})` : ''}; vlast nastavlja da deluje iz izgnanstva.`
    }),
    (p) => ({ title: `Pad drzave ${p.state.name}`, body: `Nijedna celija teritorije vise nije pod kontrolom drzave ${p.state.name}. Vlada odlazi u egzil i sprema otpor.` })
  ],
  confederation_founded: [
    (p) => ({ title: `Osnovana konfederacija ${p.confederation.name}`, body: `Clanice nove konfederacije: ${listNames(p.members)}.`, details: p.members.map((member) => member.name) }),
    (p) => ({ title: `Novi savez: ${p.confederation.name}`, body: `${listNames(p.members)} udruzuju snage u konfederaciju.` })
  ],
  confederation_joined: [
    (p) => ({ title: `${p.state.name} pristupa konfederaciji ${p.confederation.name}`, body: `Konfederacija sada ima ${members(p.memberCount)}.` }),
    (p) => ({ title: `${p.confederation.name} se siri`, body: `Nova clanica konfederacije je ${p.state.name} (ukupno ${members(p.memberCount)}).` })
  ],
  confederation_left: [
    (p) => ({ title: `${p.state.name} napusta konfederaciju ${p.confederation.name}`, body: `U konfederaciji ${p.memberCount === 1 ? 'ostaje' : 'ostaju'} ${members(p.memberCount)}.` }),
    (p) => ({ title: `Raskol u konfederaciji ${p.confederation.name}`, body: `${p.state.name} vise nije clanica; savez je oslabljen.` })
  ],
  confederation_dissolved: [
    (p) => ({ title: `Raspustena konfederacija ${p.confederation.name}`, body: `Savez drzava ${listNames(p.members)} vise ne postoji.` }),
    (p) => ({ title: `Kraj konfederacije ${p.confederation.name}`, body: `Clanice idu svojim putem: ${listNames(p.members)}.` })
  ],
  independence_vote: [
    (p) => ({ title: `${p.confederation.name} glasa o nezavisnosti: ${p.state.name}`, body: voteVerdict(p), details: voteDetails(p) }),
    (p) => ({ title: `Clanice ${p.confederation.name}: ${VOTE_OUTCOME[p.vote.outcome] ?? 'nerijeseno'}`, body: voteVerdict(p), details: voteDetails(p) })
  ],
  un_sanctions: [
    (p) => ({ title: `UN uvode ${sanctionLabel(p)}`, body: `Rezolucijom #${p.resolutionNumber} pogodjene su drzave: ${listNames(p.states)}.` }),
    (p) => ({ title: `Sankcije protiv: ${listNames(p.states)}`, body: `Na snagu stupa ${sanctionLabel(p)} (rezolucija #${p.resolutionNumber}).` })
  ],
  un_sanctions_lifted: [
    (p) => ({ title: `UN ukidaju mere: ${sanctionLabel(p)}`, body: `Mere iz rezolucije #${p.resolutionNumber} vise ne vaze za: ${listNames(p.states)}.` }),
    (p) => ({ title: `Kraj sankcija: ${listNames(p.states)}`, body: `UN su ukinule ${sanctionLabel(p)} (rezolucija #${p.resolutionNumber}).` })
  ],
  reparations_paid: [
    (p) => ({ title: `${p.debtor.name} isplatila ratne reparacije`, body: `Drzava ${p.creditor.name} primila je i poslednju ratu; ukupno ${formatMoney(p.total)}.` }),
    (p) => ({ title: `Ratni dug izmiren`, body: `${p.debtor.name} je do kraja isplatila reparacije drzavi ${p.creditor.name} (${formatMoney(p.total)}).` })
  ],
  state_unification: [
    (p) => ({ title: `Ujedinjenje: ${p.state.name}`, body: `${p.absorbedName} se ujedinila sa drzavom ${p.state.name}. Teritorija, gradovi, vojska i obaveze sada su njeni; stanovnici zadrzavaju nacionalnost.` }),
    (p) => ({ title: `${p.absorbedName} i ${p.state.name} su jedna drzava`, body: `Dvije drzave istog naroda su se ujedinile pod imenom ${p.state.name}.` })
  ],
  state_renamed: [
    (p) => ({
      title: p.oldName === p.state.name ? `${p.state.name}: nova vojska ${p.newArmyName}` : `${p.oldName} postaje ${p.state.name}`,
      body: [
        p.oldName === p.state.name ? '' : `Drzava ${p.oldName} od sada nosi ime ${p.state.name}${p.note ? ` (${p.note})` : ''}.`,
        p.newArmyName ? `${p.oldArmyName} se preimenuje u ${p.newArmyName}.` : ''
      ].filter(Boolean).join(' ')
    })
  ],
  un_treasury_empty: [
    (p) => ({ title: `Trezor UN je prazan`, body: `Ujedinjene nacije vise nemaju sredstava; pomoc i krediti cekaju nove uplate.`, details: [`Pre: ${formatMoney(p.previous)}`, `Sada: ${formatMoney(p.value)}`] }),
    (p) => ({ title: `UN bez novca`, body: `Trezor je pao na ${formatMoney(p.value)}; isplate se odlazu.` })
  ],
  city_majority: [
    (p) => ({
      title: `${p.city.name}: nova vecina`,
      body: `U gradu drzave ${p.state.name} najbrojnija nacionalnost je sada ${p.nationality.name}${p.share !== null ? ` (${p.share}%)` : ''}; ranije: ${p.previous.name}.`
    }),
    (p) => ({ title: `Promena sastava stanovnistva: ${p.city.name}`, body: `Najbrojnija nacionalnost u gradu je sada ${p.nationality.name}.` })
  ]
};

function politicsEventLinks(type, p) {
  if (type === 'government_exile') return [...stateLink(p.state), ...p.occupiers.flatMap(stateLink)];
  if (type === 'independence_vote') return [...stateLink(p.confederation), ...stateLink(p.state)];
  if (type.startsWith('confederation_')) return [...stateLink(p.confederation), ...stateLink(p.state), ...(p.members ?? []).flatMap(stateLink)];
  if (type.startsWith('un_sanctions')) return [...p.states.flatMap(stateLink), { kind: 'un', id: 0, label: 'UN' }];
  if (type === 'reparations_paid') return [...stateLink(p.debtor), ...stateLink(p.creditor)];
  if (type === 'un_treasury_empty') return [{ kind: 'un', id: 0, label: 'UN' }];
  if (type === 'city_majority') return [...cityLink(p.city), ...stateLink(p.state)];
  return stateLink(p.state);
}

export { politicsEventLinks, politicsTemplates };
