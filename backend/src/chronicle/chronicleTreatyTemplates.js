import { stateLink } from './chronicleFormat.js';

// Sabloni vijesti o sporazumima, ultimatumima i savezima (REQ-SW-372). first je akter dogadjaja.
function treatyNote(note) {
  const text = note?.trim();
  return text ? ` ${text}${/[.!?]$/.test(text) ? '' : '.'}` : '';
}

const treatyTemplates = {
  diplo_treaty_signed: [
    (p) => ({
      title: `Potpisan sporazum između država ${p.first.name} i ${p.second.name}`,
      body: treatyNote(p.note).trim() || 'Dvije države potvrdile su dogovor.'
    }),
    (p) => ({
      title: `${p.first.name} i ${p.second.name} postigle dogovor`,
      body: treatyNote(p.note).trim() || 'Predstavnici dvije države potpisali su sporazum.'
    })
  ],
  diplo_treaty_broken: [
    (p) => ({
      title: `${p.first.name} prekršila sporazum s državom ${p.second.name}`,
      body: `Državi ${p.first.name} pao je međunarodni ugled.${treatyNote(p.note)}`
    }),
    (p) => ({
      title: `Prekršen sporazum između država ${p.first.name} i ${p.second.name}`,
      body: `Za kršenje dogovora odgovorna je država ${p.first.name}.${treatyNote(p.note)}`
    })
  ],
  diplo_treaty_expired: [
    (p) => ({
      title: `Istekao sporazum između država ${p.first.name} i ${p.second.name}`,
      body: treatyNote(p.note).trim() || 'Sporazum više nije na snazi.'
    })
  ],
  diplo_alliance_notice: [
    (p) => ({ title: `${p.first.name} raskida savez sa državom ${p.second.name}`, body: `${p.note}.` }),
    (p) => ({ title: `Kraj saveza na vidiku: ${p.first.name} i ${p.second.name}`, body: `${p.note}.` })
  ],
  diplo_ultimatum_sent: [
    (p) => ({ title: `Ultimatum: ${p.first.name} prijeti državi ${p.second.name}`, body: `${p.first.name} je postavila ultimatum: "${p.note}".` }),
    (p) => ({ title: `${p.second.name} dobila ultimatum`, body: `Vlada države ${p.first.name} traži odgovor u roku: "${p.note}".` })
  ],
  diplo_ultimatum_accepted: [
    (p) => ({ title: `${p.first.name} popustila pred ultimatumom`, body: `${p.note}; zahtjev države ${p.second.name} je ispunjen.` })
  ],
  diplo_ultimatum_rejected: [
    (p) => ({ title: `${p.first.name} odbila ultimatum države ${p.second.name}`, body: `${p.note}. ${p.second.name} sada ima povod za rat.` }),
    (p) => ({ title: `Napetost raste: ${p.first.name} - ${p.second.name}`, body: `${p.note}; odnosi su naglo zahladili.` })
  ],
  diplo_alliance_joined: [
    (p) => ({ title: `${p.first.name} staje uz saveznika ${p.second.name}`, body: `${p.first.name} je ispunila savezničku obavezu i ušla u rat.` })
  ],
  diplo_alliance_refused: [
    (p) => ({ title: `${p.first.name} ostavila saveznika na cjedilu`, body: `${p.note}. ${p.second.name} je napadnuta, a pomoć nije stigla.` })
  ],
  // Budzetski zahtjevi KF republikama (REQ-SW-858); first je republika, second konfederacija.
  diplo_confederation_budget_request_accepted: [
    (p) => ({ title: `${p.first.name} preuzima dio budžeta konfederacije`, body: `${p.note}. ${p.second.name} sada više ulaze u vojsku.` })
  ],
  diplo_confederation_budget_request_ignored: [
    (p) => ({ title: `${p.first.name} se oglušila o zahtjev konfederacije`, body: `${p.note}. Odnosi sa konfederacijom ${p.second.name} su zahladili.` })
  ],
  // Provjera ispunjenja budzetskih zahtjeva KF (REQ-SW-876, REQ-SW-877).
  diplo_confederation_budget_request_fulfilled: [
    (p) => ({ title: `${p.first.name} drži riječ konfederaciji`, body: `${p.note}. Konfederacija ${p.second.name} je zadovoljna.` })
  ],
  diplo_confederation_budget_request_partial: [
    (p) => ({ title: `${p.first.name} tek djelimicno slijedi zahtjev konfederacije`, body: `${p.note}. U konfederaciji ${p.second.name} traže više.` })
  ],
  diplo_confederation_budget_request_unfulfilled: [
    (p) => ({ title: `${p.first.name} ne ulaze kako je obećala konfederaciji`, body: `${p.note}. Odnosi sa konfederacijom ${p.second.name} su zahladili.` })
  ],
  // Zahtjevi maticne drzave stvorenoj drzavi (REQ-SW-912); first je stvorena, second maticna drzava.
  diplo_kin_request_accepted: [
    (p) => ({ title: `${p.first.name} sluša državu ${p.second.name}`, body: `${p.note}.` }),
    (p) => ({ title: `${p.second.name} povlači konce: ${p.first.name}`, body: `${p.note}.` })
  ],
  diplo_kin_request_refused: [
    (p) => ({ title: `${p.first.name} odbija državu ${p.second.name}`, body: `${p.note}` }),
    (p) => ({ title: `Razmimoilaženje: ${p.first.name} - ${p.second.name}`, body: `${p.note} Odnosi su zahladili.` })
  ],
  // Rat za nezavisnost (REQ-SW-906, REQ-SW-907); first je treca drzava, second strana kojoj pomaze.
  diplo_independence_aid: [
    (p) => ({ title: `${p.first.name} salje pomoć državi ${p.second.name}`, body: `${p.note}. ${p.first.name} ne ulazi u rat, ali pomaže.` }),
    (p) => ({ title: `Pomoć iz inostranstva za ${p.second.name}`, body: `${p.note}.` })
  ],
  diplo_independence_volunteers: [
    (p) => ({ title: `Dobrovoljci iz ${p.first.name} stižu kod ${p.second.name}`, body: `${p.note}. Jedinica se bori pod komandom primaoca.` })
  ],
  diplo_independence_withdrawal: [
    (p) => ({ title: `${p.first.name} se povlači iz tuđeg rata za nezavisnost`, body: `${p.note}. Zauzeta teritorija je vraćena zvaničnim vlasnicima.` })
  ]
};

function treatyEventLinks(type, p) {
  return [...stateLink(p.first), ...stateLink(p.second)];
}

export { treatyEventLinks, treatyTemplates };
