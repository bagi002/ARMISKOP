import { treatyEventLinks } from './chronicleTreatyTemplates.js';

// Vijest o tajnim razgovorima oko izlaska iz konfederacije (Issue #374, REQ-SW-892): ton je neutralan, bez rijeci
// savez, dogovor, nezavisnost ili izlazak, a ista vijest prati i sklopljen i propao razgovor, pa se iz nje ne vidi ishod.
const secessionTalksTemplates = {
  diplo_secession_talks: [
    (p) => ({ title: `Predstavnici ${p.first.name} i ${p.second.name} razgovarali`, body: 'Susret je odrzan iza zatvorenih vrata, a o sadrzaju razgovora nije objavljeno nista.' }),
    (p) => ({ title: `${p.first.name} i ${p.second.name}: neformalan susret izaslanika`, body: 'Zvanicne izjave nema; o ishodu susreta nema pouzdanih saznanja.' }),
    (p) => ({ title: `Razgovori izmedju ${p.first.name} i ${p.second.name}`, body: 'Sagovornici ne zele da otkriju da li su se razumjeli. Iz diplomatskih krugova stize samo da je razgovor bio ozbiljan.' }),
    (p) => ({ title: `Diplomatski kontakti: ${p.first.name} - ${p.second.name}`, body: 'Susret je zavrsen bez saopstenja za javnost. Posmatraci su podijeljeni oko toga sta je tamo receno i da li je razgovor ista donio.' }),
    (p) => ({ title: `${p.first.name} i ${p.second.name} razmijenile misljenja`, body: 'Jedni govore o uspjesnom razgovoru, drugi tvrde da su se strane razisle bez dogovora. Pravi ishod nije poznat.' })
  ]
};

export { secessionTalksTemplates, treatyEventLinks as secessionTalksLinks };
