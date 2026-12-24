import { treatyEventLinks } from './chronicleTreatyTemplates.js';

// Vijest o tajnim razgovorima oko izlaska iz konfederacije (Issue #374, REQ-SW-892): ton je neutralan, bez rijeci
// savez, dogovor, nezavisnost ili izlazak, a ista vijest prati i sklopljen i propao razgovor, pa se iz nje ne vidi ishod.
const secessionTalksTemplates = {
  diplo_secession_talks: [
    (p) => ({ title: `Predstavnici ${p.first.name} i ${p.second.name} razgovarali`, body: 'Susret je održan iza zatvorenih vrata, a o sadržaju razgovora nije objavljeno ništa.' }),
    (p) => ({ title: `${p.first.name} i ${p.second.name}: neformalan susret izaslanika`, body: 'Zvanične izjave nema; o ishodu susreta nema pouzdanih saznanja.' }),
    (p) => ({ title: `Razgovori između ${p.first.name} i ${p.second.name}`, body: 'Sagovornici ne žele da otkriju da li su se razumjeli. Iz diplomatskih krugova stiže samo da je razgovor bio ozbiljan.' }),
    (p) => ({ title: `Diplomatski kontakti: ${p.first.name} - ${p.second.name}`, body: 'Susret je završen bez saopštenja za javnost. Posmatrači su podijeljeni oko toga šta je tamo rečeno i da li je razgovor ista donio.' }),
    (p) => ({ title: `${p.first.name} i ${p.second.name} razmijenile mišljenja`, body: 'Jedni govore o uspješnom razgovoru, drugi tvrde da su se strane razišle bez dogovora. Pravi ishod nije poznat.' })
  ]
};

export { secessionTalksTemplates, treatyEventLinks as secessionTalksLinks };
