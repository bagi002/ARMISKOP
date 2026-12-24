function createEvent(type, turnNumber, year, month, title, detail) {
  return { type, turnNumber, year, month, title, detail };
}

function buildWarTimeline(war, battles, peaceAgreements) {
  const events = [
    createEvent(
      'war_started',
      war.startTurnNumber,
      war.startYear,
      war.startMonth,
      `Rat "${war.name}" je započet`,
      `${war.sideAName} protiv ${war.sideBName}`
    )
  ];

  for (const participant of war.participants) {
    if (participant.joinedTurnNumber > war.startTurnNumber) {
      events.push(
        createEvent(
          'participant_joined',
          participant.joinedTurnNumber,
          participant.joinedYear,
          participant.joinedMonth,
          `${participant.stateName} ulazi u rat`,
          `Strana ${participant.side === 'A' ? war.sideAName : war.sideBName}`
        )
      );
    }

    if (participant.status === 'exited' && participant.exitedTurnNumber !== null) {
      events.push(
        createEvent(
          'participant_exited',
          participant.exitedTurnNumber,
          participant.exitedYear,
          participant.exitedMonth,
          `${participant.stateName} izlazi iz rata`,
          participant.exitReasonLabel ?? 'Izlazak iz rata'
        )
      );
    }
  }

  for (const battle of battles) {
    events.push(
      createEvent(
        'battle_started',
        battle.createdTurnNumber,
        battle.createdYear,
        battle.createdMonth,
        `Započeta bitka "${battle.name}"`,
        `${battle.attackerStateName} napada ${battle.defenderStateName} na ${battle.targetTerritory} km²`
      )
    );

    if (battle.status === 'completed' && battle.endTurnNumber !== null) {
      events.push(
        createEvent(
          'battle_completed',
          battle.endTurnNumber,
          battle.endYear,
          battle.endMonth,
          `Završena bitka "${battle.name}"`,
          `${battle.outcomeLabel ?? 'Ishod nije zabilježen'} - ${battle.completionReasonLabel ?? ''} (${battle.territoryTransfer} km²)`
        )
      );
    }
  }

  for (const agreement of peaceAgreements) {
    const consequence =
      agreement.scope === 'ceasefire'
        ? `Važi do poteza ${agreement.ceasefireUntilTurnNumber}; odredbi: ${agreement.clauses.length}`
        : `Izlaze: ${agreement.exitedParticipants.map((party) => party.stateName).join(', ') || 'nema'}; odredbi: ${agreement.clauses.length}`;

    events.push(
      createEvent(
        'peace_agreement',
        agreement.signedTurnNumber,
        agreement.signedYear,
        agreement.signedMonth,
        `Potpisan sporazum "${agreement.name}"`,
        `${agreement.scopeLabel} - ${consequence}`
      )
    );
  }

  if (war.status === 'completed' && war.endTurnNumber !== null) {
    events.push(
      createEvent(
        'war_completed',
        war.endTurnNumber,
        war.endYear,
        war.endMonth,
        `Rat "${war.name}" je završen`,
        war.completionReasonLabel ?? 'Završetak rata'
      )
    );
  }

  return events.sort((left, right) => left.turnNumber - right.turnNumber || left.type.localeCompare(right.type));
}

export { buildWarTimeline };
