// Zajednički scenario oba pravca. Iznosi kasa, prihoda i obaveza su iz partije Balkan 1950, potez 210.
// Dodato za probu: ministar odbrane i nacrt smjernice (u partiji je mjesto bilo prazno), te igrači mrežne igre.
window.P = window.P || {};
P.partija = {
  ime: 'Balkan 1950', potez: 210, datum: 'jul 2002', drzavaId: 1217, drzava: 'Republika Srbija', boja: '#b3365a',
  prosliPotez: { potroseno: 1459572, akcija: 101 }, depese: 2,
  vijesti: ['Rumunija jača vojsku', 'Crna Gora jača vojsku', 'UN odbile prijem države Crna Gora'],
  igraci: [{ ime: 'Igrač 1', drzava: 'Republika Srbija', spreman: false }, { ime: 'Igrač 2', drzava: 'Rumunija', spreman: true }, { ime: 'Igrač 3', drzava: 'Grčka Republika', spreman: true }]
};
P.kase = [
  { k: 'vojska', ime: 'Vojska', udio: 10, stanje: 5318, obaveze: [['Održavanje naoružanja', 234662], ['Plate vojnika', 28800]] },
  { k: 'obrazovanje', ime: 'Obrazovanje', udio: 47, stanje: 679583, obaveze: [['Održavanje univerziteta', 215500]] },
  { k: 'industrija', ime: 'Industrija', udio: 27, stanje: 25124, obaveze: [] },
  { k: 'infrastruktura', ime: 'Infrastruktura', udio: 15, stanje: 0, obaveze: [] },
  { k: 'spoljne', ime: 'Spoljne obaveze, UN i krediti', udio: 1, stanje: 10693, obaveze: [['UN taksa', 13395]] }
];
P.prihodi = [['Profit fabrika', 641609], ['Porez gradova', 523336], ['Teritorija', 174600]];
P.odbrana = {
  nosilac: 'Nemanja Milošević', perk: 'Mobilizator, nivo 2 od 10', penzija: 5, premijer: false,
  smjernice: [
    { k: 'budzeti', ime: 'Raspodjela budžeta vojski', aktivna: true, opis: 'Dijeli priliv kase Vojska na vojske po zahtjevima i prenosi višak neraspoređenog.',
      parametri: [
        { k: 'ciklus', ime: 'Ciklus raspodjele', vazi: 4, nacrt: 2, min: 1, max: 12, korak: 1, mj: 'poteza' },
        { k: 'nerasp', ime: 'Najmanje neraspoređeno', vazi: 5, nacrt: 10, min: 0, max: 50, korak: 1, mj: '%' },
        { k: 'rat', ime: 'Težina vojske u ratu', vazi: 3, min: 1, max: 5, korak: 0.5 },
        { k: 'napad', ime: 'Težina vojske sa ciljem napada', vazi: 2, min: 1, max: 5, korak: 0.5 },
        { k: 'rebalans', ime: 'Rebalans pri ratu, novoj vojsci i manjku', vazi: true },
        { k: 'visak', ime: 'Prenosi višak neraspoređenog vojskama', vazi: true }
      ] },
    { k: 'generali', ime: 'Generali i ciljevi', aktivna: true, opis: 'Uključuje generala na vojskama bez njega i postavlja ciljeve iz ratova.',
      parametri: [
        { k: 'teritorija', ime: 'Napad do udjela teritorije mete', vazi: 30, min: 1, max: 100, korak: 5, mj: '%' },
        { k: 'rezerva', ime: 'Rezerva pri odbrani države', vazi: 20, min: 0, max: 80, korak: 5, mj: '%' },
        { k: 'oslobadja', ime: 'Oslobađa okupirane gradove', vazi: true },
        { k: 'kontra', ime: 'Kontranapad kada je država jača', vazi: true }
      ] },
    { k: 'nova', ime: 'Pravljenje vojske', aktivna: false, opis: 'Pravi vojsku kada država nema nijednu ili kada front nije pokriven.',
      parametri: [{ k: 'najvise', ime: 'Najviše vojski države', vazi: 4, min: 1, max: 10, korak: 1 }, { k: 'front', ime: 'Nova vojska za nepokriven front', vazi: true }] },
    { k: 'raspored', ime: 'Raspored jedinica između vojski', aktivna: false, opis: 'Prebacuje slobodne jedinice u vojsku koja ih ima premalo.',
      parametri: [{ k: 'bar', ime: 'Vojska treba bar', vazi: 2, min: 1, max: 20, korak: 1, mj: 'jedinica' }, { k: 'davalac', ime: 'Davalac zadržava bar', vazi: 4, min: 1, max: 30, korak: 1, mj: 'jedinica' }] },
    { k: 'baze', ime: 'Vazduhoplovne baze', aktivna: false, opis: 'Gradi bazu gdje granica nije pokrivena radijusom grada ili baze.',
      parametri: [{ k: 'prijetnja', ime: 'Samo granica prema prijetnji', vazi: true }, { k: 'celije', ime: 'Gradi kada je nepokriveno bar', vazi: 3, min: 1, max: 100, korak: 1, mj: 'ćelija' }] }
  ]
};
// Završen pravni posao iz #620: ovdje je samo zapis u arhivi.
P.raspustanje = { naziv: 'Mirno raspuštanje konfederacije', ishod: 'Primijenjeno', predlagac: 'Republika Srbija', glasovi: 'Za 7, protiv 3. Bilo je potrebno 6 od 10 poslanika.', trezor: 'Republika Srbija 50%, Republika Crna Gora 50%' };
// Pet ulaza iz plana #623 i tiket koji preuređuje svako odredište.
P.meni = [
  { k: 'srediste', ime: 'Središte', ekran: 'srediste' },
  { k: 'mapa', ime: 'Mapa', tiket: 636 },
  { k: 'drzava', ime: 'Država', stavke: [{ ime: 'Pregled', tiket: 653 }, { ime: 'Ekonomija', ekran: 'ekonomija' }, { ime: 'Vlada', tiket: 635 }, { ime: 'Odnosi', ekran: 'odnosi' }, { ime: 'Teritorija', tiket: 653 }] },
  { k: 'vojska', ime: 'Vojska', stavke: [{ ime: 'Moje vojske', tiket: 637 }, { ime: 'Ratovi i bitke', tiket: 642 }, { ime: 'Nabavka', tiket: 638 }, { ime: 'Odbrana', ekran: 'odbrana' }] },
  { k: 'svijet', ime: 'Svijet', stavke: [{ ime: 'Države', tiket: 639 }, { ime: 'Gradovi', tiket: 639 }, { ime: 'Obrazovanje', tiket: 639 }, { ime: 'Diplomatija', tiket: 628 }, { ime: 'UN', tiket: 643 }, { ime: 'Statistika', tiket: 644 }, { ime: 'Hronika', tiket: 645 }] }
];
P.dugaImena = { 1216: 'Socijalistička Federativna Republika Jugoslavija', 1226: 'Autonomna Pokrajina Zapadna Bosna i Cazinska Krajina', 1217: 'Kraljevina Srba, Hrvata i Slovenaca', ministar: 'Aleksandra Radosavljević-Konstantinović' };
