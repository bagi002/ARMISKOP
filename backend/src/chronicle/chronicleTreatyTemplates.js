import { stateLink } from './chronicleFormat.js';

// Sabloni vijesti o sporazumima, ultimatumima i savezima (REQ-SW-372). first je akter dogadjaja.
const treatyTemplates = {
  diplo_treaty_signed: [
    (p) => ({ title: `${p.first.name} i ${p.second.name} potpisali sporazum`, body: `Sklopljen je sporazum: ${p.note}.` }),
    (p) => ({ title: `Novi sporazum: ${p.first.name} - ${p.second.name}`, body: `Diplomate dvije drzave dogovorile su: ${p.note}.` })
  ],
  diplo_treaty_broken: [
    (p) => ({ title: `${p.first.name} prekrsila sporazum sa drzavom ${p.second.name}`, body: `${p.note}. Ugled drzave ${p.first.name} u svijetu je pao.` }),
    (p) => ({ title: `Izdaja: ${p.first.name} napala ${p.second.name}`, body: `${p.note}. Ostale drzave ce to pamtiti.` })
  ],
  diplo_treaty_expired: [
    (p) => ({ title: `Zavrsen sporazum ${p.first.name} - ${p.second.name}`, body: `${p.note}.` })
  ],
  diplo_alliance_notice: [
    (p) => ({ title: `${p.first.name} raskida savez sa drzavom ${p.second.name}`, body: `${p.note}.` }),
    (p) => ({ title: `Kraj saveza na vidiku: ${p.first.name} i ${p.second.name}`, body: `${p.note}.` })
  ],
  diplo_ultimatum_sent: [
    (p) => ({ title: `Ultimatum: ${p.first.name} prijeti drzavi ${p.second.name}`, body: `${p.first.name} je postavila ultimatum: "${p.note}".` }),
    (p) => ({ title: `${p.second.name} dobila ultimatum`, body: `Vlada drzave ${p.first.name} trazi odgovor u roku: "${p.note}".` })
  ],
  diplo_ultimatum_accepted: [
    (p) => ({ title: `${p.first.name} popustila pred ultimatumom`, body: `${p.note}; zahtjev drzave ${p.second.name} je ispunjen.` })
  ],
  diplo_ultimatum_rejected: [
    (p) => ({ title: `${p.first.name} odbila ultimatum drzave ${p.second.name}`, body: `${p.note}. ${p.second.name} sada ima povod za rat.` }),
    (p) => ({ title: `Napetost raste: ${p.first.name} - ${p.second.name}`, body: `${p.note}; odnosi su naglo zahladili.` })
  ],
  diplo_alliance_joined: [
    (p) => ({ title: `${p.first.name} staje uz saveznika ${p.second.name}`, body: `${p.first.name} je ispunila saveznicku obavezu i usla u rat.` })
  ],
  diplo_alliance_refused: [
    (p) => ({ title: `${p.first.name} ostavila saveznika na cjedilu`, body: `${p.note}. ${p.second.name} je napadnuta, a pomoc nije stigla.` })
  ],
  // Budzetski zahtjevi KF republikama (REQ-SW-858); first je republika, second konfederacija.
  diplo_confederation_budget_request_accepted: [
    (p) => ({ title: `${p.first.name} preuzima dio budzeta konfederacije`, body: `${p.note}. ${p.second.name} sada vise ulaze u vojsku.` })
  ],
  diplo_confederation_budget_request_ignored: [
    (p) => ({ title: `${p.first.name} se oglusila o zahtjev konfederacije`, body: `${p.note}. Odnosi sa konfederacijom ${p.second.name} su zahladili.` })
  ],
  // Provjera ispunjenja budzetskih zahtjeva KF (REQ-SW-876, REQ-SW-877).
  diplo_confederation_budget_request_fulfilled: [
    (p) => ({ title: `${p.first.name} drzi rijec konfederaciji`, body: `${p.note}. Konfederacija ${p.second.name} je zadovoljna.` })
  ],
  diplo_confederation_budget_request_partial: [
    (p) => ({ title: `${p.first.name} tek djelimicno slijedi zahtjev konfederacije`, body: `${p.note}. U konfederaciji ${p.second.name} traze vise.` })
  ],
  diplo_confederation_budget_request_unfulfilled: [
    (p) => ({ title: `${p.first.name} ne ulaze kako je obecala konfederaciji`, body: `${p.note}. Odnosi sa konfederacijom ${p.second.name} su zahladili.` })
  ],
  // Zahtjevi maticne drzave stvorenoj drzavi (REQ-SW-912); first je stvorena, second maticna drzava.
  diplo_kin_request_accepted: [
    (p) => ({ title: `${p.first.name} slusa drzavu ${p.second.name}`, body: `${p.note}.` }),
    (p) => ({ title: `${p.second.name} povlaci konce: ${p.first.name}`, body: `${p.note}.` })
  ],
  diplo_kin_request_refused: [
    (p) => ({ title: `${p.first.name} odbija drzavu ${p.second.name}`, body: `${p.note}` }),
    (p) => ({ title: `Razmimoilazenje: ${p.first.name} - ${p.second.name}`, body: `${p.note} Odnosi su zahladili.` })
  ],
  // Rat za nezavisnost (REQ-SW-906, REQ-SW-907); first je treca drzava, second strana kojoj pomaze.
  diplo_independence_aid: [
    (p) => ({ title: `${p.first.name} salje pomoc drzavi ${p.second.name}`, body: `${p.note}. ${p.first.name} ne ulazi u rat, ali pomaze.` }),
    (p) => ({ title: `Pomoc iz inostranstva za ${p.second.name}`, body: `${p.note}.` })
  ],
  diplo_independence_volunteers: [
    (p) => ({ title: `Dobrovoljci iz ${p.first.name} stizu kod ${p.second.name}`, body: `${p.note}. Jedinica se bori pod komandom primaoca.` })
  ],
  diplo_independence_withdrawal: [
    (p) => ({ title: `${p.first.name} se povlaci iz tudjeg rata za nezavisnost`, body: `${p.note}. Zauzeta teritorija je vracena zvanicnim vlasnicima.` })
  ]
};

function treatyEventLinks(type, p) {
  return [...stateLink(p.first), ...stateLink(p.second)];
}

export { treatyEventLinks, treatyTemplates };
