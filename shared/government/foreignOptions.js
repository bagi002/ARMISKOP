import { collectParamLabels, flagSpec, numberSpec } from '../military/optionParamSpecs.js';

// Opcije mandata ministra spoljnih poslova (REQ-SW-434, paket E); pragovi su parametri koje mijenja GM ili premijer.
const FOREIGN_OPTION_SPECS = Object.freeze([
  {
    key: 'foreign.treaties',
    label: 'Sporazumi i ultimatumi',
    summary: 'Odgovara na ponude sporazuma i ultimatume po pragovima; predlaže sporazume; najavljuje raskid saveza kada odnos padne; uz poseban parametar šalje ultimatum slabijem susjedu.',
    paramSpecs: [
      numberSpec('nonAggressionRelation', 'Nenapadanje od odnosa', -100, 100, 5, 20),
      numberSpec('tradeRelation', 'Trgovina od odnosa', -100, 100, 5, 30),
      numberSpec('passageRelation', 'Prolaz od odnosa', -100, 100, 5, 50),
      numberSpec('allianceRelation', 'Savez od odnosa', -100, 100, 5, 75),
      numberSpec('acceptMargin', 'Prihvata ponudu i za manje', 0, 50, 5, 10),
      numberSpec('durationTurns', 'Trajanje predloženog sporazuma', 8, 40, 1, 16, 'poteza'),
      flagSpec('proposeTreaties', 'Predlaže sporazume', true),
      flagSpec('cancelAlliances', 'Najavljuje raskid saveza pri lošem odnosu', true),
      numberSpec('cancelAllianceRelation', 'Raskida savez kada je odnos ispod', -100, 100, 5, 0),
      flagSpec('answerUltimatums', 'Odgovara na ultimatume', true),
      numberSpec('yieldStrengthPercent', 'Popušta kada pošiljalac ima bar', 100, 500, 10, 150, '% naših poena'),
      numberSpec('maxMoneyPercent', 'Plaća ultimatum najviše', 0, 100, 5, 20, '% budžeta'),
      flagSpec('sendUltimatums', 'Šalje ultimatume', false),
      numberSpec('ultimatumMaxRelation', 'Ultimatum susjedu sa odnosom ispod', -100, 0, 5, -40),
      numberSpec('ultimatumStrengthPercent', 'Ultimatum kada imamo bar', 100, 500, 10, 200, '% njegovih poena'),
      flagSpec('ultimatumCells', 'Traži ćelije umjesto novca', false),
      numberSpec('ultimatumMoneyPercent', 'Traženi novac', 1, 100, 1, 25, '% njegovog priliva'),
      numberSpec('ultimatumCellCount', 'Tražene ćelije', 1, 40, 1, 5)
    ]
  },
  {
    key: 'foreign.un',
    label: 'UN politika',
    summary: 'Članstvo i izlazak iz UN, glasanje o članstvu i rezolucijama, predlog sankcija, mandata UN vojske, mirovne misije (bataljon pod UN) i ukidanja rezolucija protiv nas, predlog UN takse kada UN nema prihod, dobrovoljne uplate.',
    paramSpecs: [
      flagSpec('joinUn', 'Traži članstvo', true),
      flagSpec('leaveUn', 'Izlazi iz UN pod mjerama UN', false),
      numberSpec('leaveUnMeasures', 'Izlazi kada na nas važi bar', 1, 10, 1, 2, 'mjera UN'),
      flagSpec('proposeWarMandate', 'Traži mandat UN vojske (naša strana)', true),
      flagSpec('proposePeacekeeping', 'Predlaže mirovnu misiju (slanje bataljona u UN)', true),
      numberSpec('peacekeepingDurationTurns', 'Trajanje mirovne misije', 1, 60, 1, 12, 'poteza'),
      flagSpec('proposeRepeal', 'Predlaže ukidanje rezolucija protiv nas', true),
      flagSpec('autoProposeInConflict', 'U ratu predlaže i kad su pojedine zastavice isključene', true),
      numberSpec('membershipVoteRelation', 'Za članstvo države sa odnosom bar', -100, 100, 5, 0),
      numberSpec('resolutionVoteRelation', 'Za rezoluciju predlagača sa odnosom bar', -100, 100, 5, 20),
      numberSpec('resolutionAgainstRelation', 'Protiv rezolucije predlagača sa odnosom do', -100, 100, 5, -20),
      numberSpec('acceptUnTaxPercent', 'Prihvata UN taksu za sve do', 0, 20, 0.5, 1, '%'),
      flagSpec('proposeUnTax', 'Predlaže UN taksu kada UN nema prihod', true),
      numberSpec('unTreasuryTurns', 'UN trezor dovoljan za', 1, 40, 1, 8, 'poteza takse'),
      numberSpec('aidMaxWealthRatio', 'Protiv pomoći državi bogatijoj od prosjeka članica x', 0.5, 5, 0.1, 1),
      flagSpec('proposeSanctions', 'Predlaže sankcije/embargo protivniku u ratu', true),
      flagSpec('proposeEmbargo', 'Predlaže embargo na oružje (ako nema sankcija)', true),
      numberSpec('contributionPercent', 'Dobrovoljna uplata', 0, 50, 1, 0, '% viška'),
      numberSpec('contributionKeepTurns', 'Višak iznad obaveza za', 0, 20, 1, 4, 'poteza')
    ]
  },
  {
    key: 'foreign.peaceTerms',
    label: 'Uslovi mira',
    summary: 'Šablon ponude mira premijera (prekid vatre, status quo, zadrži okupirano, reparacije) i ocjena uslova ponude koja stigne.',
    paramSpecs: [
      numberSpec('template', 'Šablon: 1 prekid vatre, 2 status quo, 3 zadrži okupirano', 1, 3, 1, 1),
      numberSpec('ceasefireTurns', 'Trajanje prekida vatre', 1, 40, 1, 8, 'poteza'),
      numberSpec('reparationsPercent', 'Nudi reparacije', 0, 50, 1, 0, '% bruto prihoda'),
      numberSpec('reparationsTurns', 'Reparacije traju', 1, 80, 1, 8, 'poteza'),
      numberSpec('acceptReparationsPercent', 'Prihvata ponudu uz reparacije od', 1, 50, 1, 5, '%'),
      flagSpec('rejectKeepOccupied', 'Odbija "zadrži okupirano" dok gubimo teritoriju', true)
    ]
  },
  {
    key: 'foreign.consent',
    label: 'Saglasnost na zahtjeve',
    summary: 'Odgovara na poziv saveznika u rat, zahtjev i ponudu kredita i zahtjev za pristup našoj konfederaciji.',
    paramSpecs: [
      numberSpec('joinWarRelation', 'Ulazi u rat saveznika sa odnosom bar', -100, 100, 5, 40),
      numberSpec('creditRelation', 'Daje kredit državi sa odnosom bar', -100, 100, 5, 20),
      numberSpec('creditMaxPercent', 'Kredit najviše od spoljne kase', 1, 100, 5, 30, '%'),
      numberSpec('creditKeepTurns', 'Poslije kredita ostaju obaveze za', 0, 20, 1, 4, 'poteza'),
      numberSpec('maxCreditInterestPercent', 'Prihvata kredit sa kamatom do', 0, 100, 1, 20, '%'),
      numberSpec('confederationRelation', 'Prima u konfederaciju sa odnosom bar', -100, 100, 5, 50),
      numberSpec('independencePassageTurns', 'Mirna nezavisnost: prolaz', 4, 12, 1, 4, 'poteza'),
      numberSpec('independenceSplitPercent', 'Podjela jedinica pri nezavisnosti u miru (+10 p.p. pri raspadu; u ratu 5 p.p. manje)', 10, 50, 1, 30, '%')
    ]
  },
  {
    key: 'foreign.grants',
    label: 'Grantovi',
    summary: 'Daje pomoć susjedu da popravi odnos. Kad budžet vodi premijer, daje iznose koje je on odobrio; inače samo iz viška spoljne kase i najviše zadati % kase po potezu.',
    paramSpecs: [
      numberSpec('minRelation', 'Susjed sa odnosom bar', -100, 100, 5, -30),
      numberSpec('targetRelation', 'Dok odnos ne dođe do', -100, 100, 5, 50),
      numberSpec('maxPercent', 'Najviše od spoljne kase', 1, 50, 1, 5, '%'),
      numberSpec('keepTurns', 'Višak iznad obaveza za', 0, 20, 1, 4, 'poteza')
    ]
  },
  {
    key: 'foreign.confederation',
    label: 'Konfederacija',
    summary: 'Traži pristup konfederaciji sa dobrim odnosom; proglašava nezavisnost kada odnos padne ili kada postoji samostalna država iste titularne nacionalnosti (radi ujedinjenja); doprinos i prava članice traži od premijera svake godine.',
    paramSpecs: [
      flagSpec('joinConfederation', 'Traži pristup', true),
      numberSpec('joinRelation', 'Pristup kod odnosa bar', -100, 100, 5, 60),
      numberSpec('contributionPercent', 'Procenat doprinosa', 0, 100, 1, 10, '%'),
      numberSpec('leaveRelation', 'Nezavisnost kada je odnos ispod', -100, 100, 5, -20),
      flagSpec('leaveForKinState', 'Nezavisnost radi ujedinjenja sa samostalnom državom iste nacije', true)
    ]
  }
]);

const FOREIGN_RUN_ORDER = Object.freeze(['foreign.treaties', 'foreign.un', 'foreign.grants', 'foreign.confederation', 'foreign.peaceTerms']);
const FOREIGN_PARAM_LABELS = Object.freeze(collectParamLabels(FOREIGN_OPTION_SPECS));

export { FOREIGN_OPTION_SPECS, FOREIGN_PARAM_LABELS, FOREIGN_RUN_ORDER };
