import {resolveRoundCombatPoints} from '../../src/combat/combatPointsPolicy.js';
import {allocateSideCasualties} from '../../src/combat/casualtyAllocator.js';
import {resolvePenetratingDamage,resolveCarriedDamageAfterRound} from '../../src/combat/combatBalancePolicy.js';
import {resolveFrontShift,resolveTerritorySettlement} from '../../src/combat/territoryPolicy.js';
import {resolveBattleRound} from '../../src/combat/battleRoundResolver.js';
const w=(id,category,attack,defense,health,quantity=1,groupId=id)=>({stackId:id,engagementId:groupId,groupId,name:`test${id}`,category,attack,defense,health,quantity});
const simple=r=>({casualties:r.casualties.map(x=>({category:x.category,lost:x.lostQuantity})),cap:r.healthLossCap,airSpent:r.airPointsSpent,groundSpent:r.groundPointsSpent});
// Dijagnosticki primeri koriste sinteticke parametre, ne menjaju bazu niti pokrecu aplikaciju.
const results={};
let targets=[w(1,'aircraft',100,60,400,2),w(2,'pvo',50,50,100)];let carry={air:0,ground:0};let lost=0;
for(let i=0;i<20;i++){const r=allocateSideCasualties(targets,{airPoints:10000+carry.air,groundPoints:0});lost+=r.casualties.reduce((s,x)=>s+x.lostQuantity,0);targets=r.survivingStacks;carry=resolveCarriedDamageAfterRound(r);}
results.capLock={rounds:20,lost,carry,last:simple(allocateSideCasualties(targets,{airPoints:10000,groundPoints:0}))};
results.groundVsPvo=simple(allocateSideCasualties([w(1,'pvo',50,50,100,10)],{airPoints:0,groundPoints:100000}));
const attackers=[w(1,'pvo',100,50,100,10),w(2,'tanks',10,10,100)];
const defenders=[w(3,'helicopters',10,10,50),w(4,'tanks',10,10,100,20)];
const p=resolveRoundCombatPoints(attackers,defenders);
results.pvoSpill={air:p.attacker.airPoints,ground:p.attacker.groundPoints,loss:simple(allocateSideCasualties(defenders,p.attacker)),withoutHeliAir:resolveRoundCombatPoints(attackers,defenders.slice(1)).attacker.airPoints};
results.defensePlateau=[0,40,70,80,100,1000].map(defense=>({attack:100,defense,damage:resolvePenetratingDamage(100,defense)}));
results.front=[100,10000].map(targetTerritory=>({targetTerritory,...resolveFrontShift({targetTerritory,attackerPushPoints:100,defenderPushPoints:75,attackerCanOccupy:true,defenderCanOccupy:true})}));
const low=w(1,'armored_vehicles',10,10,10,10,1),high=w(2,'tanks',100,100,100,10,1);
results.grouping={same:simple(allocateSideCasualties([low,high],{airPoints:0,groundPoints:120})),separate:simple(allocateSideCasualties([low,{...high,groupId:2}],{airPoints:0,groundPoints:120}))};
const r=resolveBattleRound({battle:{targetTerritory:100,backlineTerritory:100,frontPosition:50},attackerStacks:[w(1,'tanks',1,1,100)],defenderStacks:[w(2,'tanks',1000,100,100,10)]});
results.defeatedStillGains={completion:r.completionReason,front:r.frontPositionAfter,settlement:resolveTerritorySettlement(r.frontPositionAfter)};
results.airBudgetShieldsGround=simple(allocateSideCasualties([w(1,'aircraft',100,50,100,10),w(2,'tanks',100,50,100,10)],{airPoints:10000,groundPoints:10000}));
console.log(JSON.stringify(results,null,2));
