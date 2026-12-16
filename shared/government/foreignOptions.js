import { collectParamLabels, flagSpec, numberSpec } from '../military/optionParamSpecs.js';

// Opcije mandata ministra spoljnih poslova (REQ-SW-434, paket E); pragovi su parametri koje mijenja GM ili premijer.
const FOREIGN_OPTION_SPECS = Object.freeze([
  {
    key: 'foreign.treaties',
    label: 'Sporazumi i ultimatumi',
    summary: 'Odgovara na ponude sporazuma i ultimatume po pragovima; predlaze sporazume; najavljuje raskid saveza kada odnos padne; uz poseban parametar salje ultimatum slabijem susjedu.',
    paramSpecs: [
      numberSpec('nonAggressionRelation', 'Nenapadanje od odnosa', -100, 100, 5, 20),
      numberSpec('tradeRelation', 'Trgovina od odnosa', -100, 100, 5, 30),
      numberSpec('passageRelation', 'Prolaz od odnosa', -100, 100, 5, 50),
      numberSpec('allianceRelation', 'Savez od odnosa', -100, 100, 5, 75),
      numberSpec('acceptMargin', 'Prihvata ponudu i za manje', 0, 50, 5, 10),
      numberSpec('durationTurns', 'Trajanje predlozenog sporazuma', 8, 40, 1, 16, 'poteza'),
      flagSpec('proposeTreaties', 'Predlaze sporazume', true),
      flagSpec('cancelAlliances', 'Najavljuje raskid saveza pri losem odnosu', true),
      numberSpec('cancelAllianceRelation', 'Raskida savez kada je odnos ispod', -100, 100, 5, 0),
      flagSpec('answerUltimatums', 'Odgovara na ultimatume', true),
      numberSpec('yieldStrengthPercent', 'Popusta kada posiljalac ima bar', 100, 500, 10, 150, '% nasih poena'),
      numberSpec('maxMoneyPercent', 'Placa ultimatum najvise', 0, 100, 5, 20, '% budzeta'),
      flagSpec('sendUltimatums', 'Salje ultimatume', false),
      numberSpec('ultimatumMaxRelation', 'Ultimatum susjedu sa odnosom ispod', -100, 0, 5, -40),
      numberSpec('ultimatumStrengthPercent', 'Ultimatum kada imamo bar', 100, 500, 10, 200, '% njegovih poena'),
      flagSpec('ultimatumCells', 'Trazi celije umjesto novca', false),
      numberSpec('ultimatumMoneyPercent', 'Trazeni novac', 1, 100, 1, 25, '% njegovog priliva'),
      numberSpec('ultimatumCellCount', 'Trazene celije', 1, 40, 1, 5)
    ]
  },
  {
    key: 'foreign.un',
    label: 'UN politika',
    summary: 'Clanstvo i izlazak iz UN, glasanje o clanstvu i rezolucijama, predlog sankcija, mandata UN vojske, mirovne misije (bataljon pod UN) i ukidanja rezolucija protiv nas, predlog UN takse kada UN nema prihod, dobrovoljne uplate.',
    paramSpecs: [
      flagSpec('joinUn', 'Trazi clanstvo', true),
      flagSpec('leaveUn', 'Izlazi iz UN pod mjerama UN', false),
      numberSpec('leaveUnMeasures', 'Izlazi kada na nas vazi bar', 1, 10, 1, 2, 'mjera UN'),
      flagSpec('proposeWarMandate', 'Trazi mandat UN vojske (nasa strana)', true),
      flagSpec('proposePeacekeeping', 'Predlaze mirovnu misiju (slanje bataljona u UN)', true),
      numberSpec('peacekeepingDurationTurns', 'Trajanje mirovne misije', 1, 60, 1, 12, 'poteza'),
      flagSpec('proposeRepeal', 'Predlaze ukidanje rezolucija protiv nas', true),
      flagSpec('autoProposeInConflict', 'U ratu predlaze i kad su pojedine zastavice iskljucene', true),
      numberSpec('membershipVoteRelation', 'Za clanstvo drzave sa odnosom bar', -100, 100, 5, 0),
      numberSpec('resolutionVoteRelation', 'Za rezoluciju predlagaca sa odnosom bar', -100, 100, 5, 20),
      numberSpec('resolutionAgainstRelation', 'Protiv rezolucije predlagaca sa odnosom do', -100, 100, 5, -20),
      numberSpec('acceptUnTaxPercent', 'Prihvata UN taksu za sve do', 0, 20, 0.5, 1, '%'),
      flagSpec('proposeUnTax', 'Predlaze UN taksu kada UN nema prihod', true),
      numberSpec('unTreasuryTurns', 'UN trezor dovoljan za', 1, 40, 1, 8, 'poteza takse'),
      numberSpec('aidMaxWealthRatio', 'Protiv pomoci drzavi bogatijoj od prosjeka clanica x', 0.5, 5, 0.1, 1),
      flagSpec('proposeSanctions', 'Predlaze sankcije/embargo protivniku u ratu', true),
      flagSpec('proposeEmbargo', 'Predlaze embargo na oruzje (ako nema sankcija)', true),
      numberSpec('contributionPercent', 'Dobrovoljna uplata', 0, 50, 1, 0, '% viska'),
      numberSpec('contributionKeepTurns', 'Visak iznad obaveza za', 0, 20, 1, 4, 'poteza')
    ]
  },
  {
    key: 'foreign.peaceTerms',
    label: 'Uslovi mira',
    summary: 'Sablon ponude mira premijera (prekid vatre, status quo, zadrzi okupirano, reparacije) i ocjena uslova ponude koja stigne.',
    paramSpecs: [
      numberSpec('template', 'Sablon: 1 prekid vatre, 2 status quo, 3 zadrzi okupirano', 1, 3, 1, 1),
      numberSpec('ceasefireTurns', 'Trajanje prekida vatre', 1, 40, 1, 8, 'poteza'),
      numberSpec('reparationsPercent', 'Nudi reparacije', 0, 50, 1, 0, '% bruto prihoda'),
      numberSpec('reparationsTurns', 'Reparacije traju', 1, 80, 1, 8, 'poteza'),
      numberSpec('acceptReparationsPercent', 'Prihvata ponudu uz reparacije od', 1, 50, 1, 5, '%'),
      flagSpec('rejectKeepOccupied', 'Odbija "zadrzi okupirano" dok gubimo teritoriju', true)
    ]
  },
  {
    key: 'foreign.consent',
    label: 'Saglasnost na zahtjeve',
    summary: 'Odgovara na poziv saveznika u rat, zahtjev i ponudu kredita i zahtjev za pristup nasoj konfederaciji.',
    paramSpecs: [
      numberSpec('joinWarRelation', 'Ulazi u rat saveznika sa odnosom bar', -100, 100, 5, 40),
      numberSpec('creditRelation', 'Daje kredit drzavi sa odnosom bar', -100, 100, 5, 20),
      numberSpec('creditMaxPercent', 'Kredit najvise od spoljne kase', 1, 100, 5, 30, '%'),
      numberSpec('creditKeepTurns', 'Posle kredita ostaju obaveze za', 0, 20, 1, 4, 'poteza'),
      numberSpec('maxCreditInterestPercent', 'Prihvata kredit sa kamatom do', 0, 100, 1, 20, '%'),
      numberSpec('confederationRelation', 'Prima u konfederaciju sa odnosom bar', -100, 100, 5, 50),
      numberSpec('independencePassageTurns', 'Mirna nezavisnost: prolaz', 4, 12, 1, 4, 'poteza'),
      numberSpec('independenceSplitPercent', 'Podjela jedinica pri nezavisnosti u miru (+10 p.p. pri raspadu; u ratu 5 p.p. manje)', 10, 50, 1, 30, '%')
    ]
  },
  {
    key: 'foreign.grants',
    label: 'Grantovi',
    summary: 'Daje grant susjedu da popravi odnos, samo iz viska spoljne kase i najvise zadati % kase po potezu.',
    paramSpecs: [
      numberSpec('minRelation', 'Susjed sa odnosom bar', -100, 100, 5, -30),
      numberSpec('targetRelation', 'Dok odnos ne dodje do', -100, 100, 5, 50),
      numberSpec('maxPercent', 'Najvise od spoljne kase', 1, 50, 1, 5, '%'),
      numberSpec('keepTurns', 'Visak iznad obaveza za', 0, 20, 1, 4, 'poteza')
    ]
  },
  {
    key: 'foreign.confederation',
    label: 'Konfederacija',
    summary: 'Trazi pristup konfederaciji sa dobrim odnosom; proglasava nezavisnost kada odnos padne ili kada postoji samostalna drzava iste titularne nacionalnosti (radi ujedinjenja); doprinos i prava clanice trazi od premijera svake 2 godine.',
    paramSpecs: [
      flagSpec('joinConfederation', 'Trazi pristup', true),
      numberSpec('joinRelation', 'Pristup kod odnosa bar', -100, 100, 5, 60),
      numberSpec('contributionPercent', 'Procenat doprinosa', 0, 100, 1, 10, '%'),
      numberSpec('leaveRelation', 'Nezavisnost kada je odnos ispod', -100, 100, 5, -20),
      flagSpec('leaveForKinState', 'Nezavisnost radi ujedinjenja sa samostalnom drzavom iste nacije', true)
    ]
  }
]);

const FOREIGN_RUN_ORDER = Object.freeze(['foreign.treaties', 'foreign.un', 'foreign.grants', 'foreign.confederation', 'foreign.peaceTerms']);
const FOREIGN_PARAM_LABELS = Object.freeze(collectParamLabels(FOREIGN_OPTION_SPECS));

export { FOREIGN_OPTION_SPECS, FOREIGN_PARAM_LABELS, FOREIGN_RUN_ORDER };
