// Stalne prednosti i mane za ostale vrste depeša (REQ-SW-1343, #849).
const STATIC_DECISION_OUTCOMES = Object.freeze({
  independence_response: {
    accept: {
      title: 'Mirno rješenje',
      pros: ['Izbjegavaš direktan rat i čuvaš vojsku i gradove.', 'Dogovaraš prolaz jedinica i procenat raspada.'],
      cons: ['Gubiš republiku i dio teritorije/prihoda konfederacije.', 'Moraš unijeti trajanje prolaza i procenat raspada.']
    },
    reject: {
      title: 'Objavi rat',
      pros: ['Zadržavaš priliku da silom sačuvaš cjelovitost teritorije.'],
      cons: ['Ratni gubici, troškovi i pad odnosa sa republikom.', 'Odluku može preglasati većina članica konfederacije.']
    },
    counterNote: 'Konačan ishod (rat ili mir) odlučuje glasanje članica; tvoj izbor važi ako nema datih glasova.'
  },
  independence_vote: {
    accept: {
      title: 'Glasaj za mirni razlaz',
      pros: ['Smanjuješ rizik rata unutar konfederacije i čuvaš ljudstvo.'],
      cons: ['Članica izlazi bez oružanog otpora; slabija cjelovitost KF.']
    },
    reject: {
      title: 'Glasaj za rat',
      pros: ['Podržavaš pokušaj zadržavanja članice silom.'],
      cons: ['Visok rizik razaranja, troškova i gubitaka za sve strane.']
    },
    counterNote: 'Veto (jednom u 2 godine) obara suprotan ishod bez obzira na zbir glasova.'
  },
  confederation_admission_offer: {
    accept: {
      title: 'Ako prihvatiš',
      pros: ['Ulaziš pod zaštitu i okvir konfederacije sa teritorijom koju držiš.'],
      cons: ['Odluku još potvrđuje glasanje članica; preuzimaš obaveze članstva.']
    },
    reject: {
      title: 'Ako odbiješ',
      pros: ['Zadržavaš punu nezavisnost i slobodu odlučivanja.'],
      cons: ['Može dovesti do pritiska; odbijen ultimatum daje konfederaciji povod za rat.']
    },
    counterNote: null
  },
  secession_pact_offer: {
    accept: {
      title: 'Ako prihvatiš',
      pros: ['Zajednički nastup pri izlasku iz konfederacije — podrška druge republike.'],
      cons: ['Povećava rizik krize ako druga republika pokrene nezavisnost.']
    },
    reject: {
      title: 'Ako odbiješ',
      pros: ['Bez posljedica po odnose i bez obaveze ulaska u tuđu krizu.'],
      cons: ['Ista republika neće ponuditi pakt ponovo narednih 12 poteza.']
    },
    counterNote: null
  },
  confederation_join: {
    accept: {
      title: 'Ako prihvatiš',
      pros: ['Veća teritorija, stanovništvo i budući doprinosi u kasu KF.'],
      cons: ['Potrebne su 2/3 glasova članica; u miru traži dobre odnose sa svima.']
    },
    reject: {
      title: 'Ako odbiješ',
      pros: ['Sastav i stabilnost konfederacije ostaju nepromijenjeni.'],
      cons: ['Propuštaš potencijalno proširenje i dodatne prihode.']
    },
    counterNote: null
  },
  confederation_join_vote: {
    accept: {
      title: 'Glasaj za',
      pros: ['Pomažeš prijemu nove članice i širenju konfederacije.'],
      cons: ['Dijele se resursi i uticaj u odlukama sa novom članicom.']
    },
    reject: {
      title: 'Glasaj protiv',
      pros: ['Čuvaš trenutni odnos snaga unutar konfederacije.'],
      cons: ['Glas bez odgovora takođe se računa kao nedostatak podrške.']
    },
    counterNote: 'Veto (jednom u 2 godine) obara prijem bez obzira na rezultat glasanja.'
  },
  confederation_rights_propose: {
    accept: {
      title: 'Pošalji predlog',
      pros: ['Tražiš povoljniji doprinos ili veća prava u ovom godišnjem ciklusu.'],
      cons: ['Ako ga KF odbije, odnos može oslabiti i čekaš sljedeći ciklus.']
    },
    reject: {
      title: 'Preskoči ciklus',
      pros: ['Nema političkog trenja sa rukovodstvom KF u ovom ciklusu.'],
      cons: ['Zadržavaš važeći doprinos i prava do naredne godine.']
    },
    counterNote: null
  },
  exile_unit_formation: {
    accept: {
      title: 'Ako odobriš',
      pros: ['Formira novu jedinicu iz Rezerve vlade u egzilu i jača borbenu spremnost.'],
      cons: ['Troši dostupno naoružanje iz Rezerve na ovu jedinicu.']
    },
    reject: {
      title: 'Ako odbiješ',
      pros: ['Naoružanje ostaje slobodno u Rezervi za drugu namjenu.'],
      cons: ['Vlada u egzilu ostaje bez ove nove jedinice.']
    },
    counterNote: null
  },
  exile_uprising_approval: {
    accept: {
      title: 'Ako odobriš',
      pros: ['Pokreće ustanak vlade u egzilu i pokušaj povratka teritorije.'],
      cons: ['Odmah otvara rat protiv države jurisdikcije uz rizik vojnih gubitaka.']
    },
    reject: {
      title: 'Ako odbiješ',
      pros: ['Izbjegavaš otvaranje novog rata u nepovoljnom trenutku.'],
      cons: ['Vlada u egzilu ostaje bez teritorije i dalje.']
    },
    counterNote: null
  }
});

export { STATIC_DECISION_OUTCOMES };
