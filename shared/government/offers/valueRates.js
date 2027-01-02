// Koliko vlada cijeni novac, vrijeme i rizik (REQ-SW-1521). Nijedan broj ne određuje koliko koja kasa smije dobiti:
// svaki samo utiče na to koliko neka ponuda vrijedi.
const VALUE_RATES = Object.freeze({
  // Novac sljedećeg poteza vrijedi 1,5 % manje od današnjeg (oko 6 % godišnje).
  patience: 0.015,
  // Deset puta veća kasa za godinu dana se ne može jednako dobro potrošiti: vrijednost opada sa skokom udjela.
  jumpCost: 2,
  // Rođeni se dijele na cijeli svijet, pa dio dobitka nestaje čim i drugi ulože u svoje gradove.
  birthCertainty: 0.5,
  // Cilj „stići suparnika“ vrijedi najviše ovoliko jednogodišnjih priliva, i to tek kod otvorenog neprijatelja.
  rivalGoalWorth: 0.5,
  // Procijenjena cijena poena vojske dok država još nema svoju (EUR, mjereno u partijama Balkana).
  armyPointPrice: 318,
  // Država bez podataka o naoružavanju susjeda očekuje da će on u vojsku uložiti ovaj dio godišnjeg prihoda.
  firstArmyShare: 0.15,
  // Koliko prihoda država u prosjeku izgubi u izgubljenom ratu, i koliko još po povodu (pretenziji na gradove).
  defeatLoss: 0.5,
  claimLoss: 0.2,
  // Država se zadužuje samo za ulaganje koje vrijedi bar ovoliko puta više od kredita: procjena može da promaši.
  creditWorth: 1.5,
  // Prvi EUR rezerve vrijedi dvostruko: bez ikakve rezerve svaki loš potez znači neplaćene obaveze i hitne rezove.
  firstReserve: 2,
  // Doprinos konfederaciji je procenat prihoda: kad prihod padne, padne i on, pa za njega treba manja rezerva (#1213).
  contributionReserveWeight: 0.25,
  // Koliko godina obaveza država realno može morati platiti iz rezerve prije nego što stigne promijeniti budžet.
  reserveYears: 0.5
});

// Popust budućih prihoda: nestrpljenje + rizik da država ulaganje ne dočeka.
function resolveDiscount(riskPerTurn = 0) {
  return VALUE_RATES.patience + Math.max(0, Number(riskPerTurn) || 0);
}

// Koliko vrijedi još jedan EUR u rezervi: kao vjerovatnoća da će zatrebati za obaveze. Prvi vrijedi najviše, a kad
// rezerva pokrije dvije godine obaveza skoro ništa, pa novac ne stoji (napomena vlasnika uz #1159).
function resolveReserveValue(reserve, cycleObligations) {
  const typical = Math.max(1, (Number(cycleObligations) || 0) * VALUE_RATES.reserveYears);
  return VALUE_RATES.firstReserve * Math.exp(-Math.max(0, Number(reserve) || 0) / typical);
}

export { VALUE_RATES, resolveDiscount, resolveReserveValue };
