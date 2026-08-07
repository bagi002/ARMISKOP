import { all } from '../config/database.js';
import {
  getUnOrganizationInSimulation,
  listActiveUnMembershipRows,
  listStandardStateRows
} from './simulationUnSharedRepository.js';
import { countNoVotes, countYesVotes, mapVotesByKey, normalizeRestrictionSet } from './simulationUnReadMappers.js';
async function getSimulationUnSnapshot(simulationId) {
  const organizationRow = await getUnOrganizationInSimulation(simulationId);
  const standardStateRows = await listStandardStateRows(simulationId);
  const memberRows = await listActiveUnMembershipRows(simulationId);
  const memberStateIds = new Set(memberRows.map((row) => Number(row.state_id)));

  const membershipRequestRows = await all(
    `
      SELECT
        req.id,
        req.state_id,
        req.status,
        req.requested_year,
        req.requested_month,
        req.resolved_year,
        req.resolved_month,
        candidate_state.name AS state_name,
        candidate_state.is_confederation AS state_is_confederation
      FROM simulation_un_membership_requests req
      INNER JOIN simulation_states candidate_state
        ON candidate_state.id = req.state_id
      WHERE req.simulation_id = ?
      ORDER BY req.id DESC;
    `,
    [simulationId]
  );
  const membershipRequestVoteRows = await all(
    `
      SELECT
        vote.request_id,
        vote.voter_state_id,
        vote.vote,
        voter_state.name AS voter_state_name,
        voter_state.is_confederation AS voter_state_is_confederation
      FROM simulation_un_membership_request_votes vote
      INNER JOIN simulation_states voter_state
        ON voter_state.id = vote.voter_state_id
      WHERE vote.simulation_id = ?
      ORDER BY vote.id ASC;
    `,
    [simulationId]
  );
  const votesByRequestId = mapVotesByKey(membershipRequestVoteRows, 'request_id');
  const resolutionRows = await all(
    `
      SELECT
        res.id,
        res.resolution_number,
        res.title,
        res.description,
        res.proposer_state_id,
        proposer_state.name AS proposer_state_name,
        proposer_state.is_confederation AS proposer_state_is_confederation,
        res.status,
        res.target_scope,
        res.target_state_id,
        target_state.name AS target_state_name,
        target_state.is_confederation AS target_state_is_confederation,
        res.base_market_purchase_ban,
        res.base_blocked_categories,
        res.base_un_tax_percent,
        res.condition_type,
        res.condition_category,
        res.condition_threshold,
        res.conditional_market_purchase_ban,
        res.conditional_blocked_categories,
        res.conditional_un_tax_percent,
        res.created_year,
        res.created_month,
        res.decided_year,
        res.decided_month
      FROM simulation_un_resolutions res
      INNER JOIN simulation_states proposer_state
        ON proposer_state.id = res.proposer_state_id
      LEFT JOIN simulation_states target_state
        ON target_state.id = res.target_state_id
      WHERE res.simulation_id = ?
      ORDER BY res.resolution_number DESC, res.id DESC;
    `,
    [simulationId]
  );
  const resolutionVoteRows = await all(
    `
      SELECT
        vote.resolution_id,
        vote.voter_state_id,
        vote.vote,
        voter_state.name AS voter_state_name,
        voter_state.is_confederation AS voter_state_is_confederation
      FROM simulation_un_resolution_votes vote
      INNER JOIN simulation_states voter_state
        ON voter_state.id = vote.voter_state_id
      WHERE vote.simulation_id = ?
      ORDER BY vote.id ASC;
    `,
    [simulationId]
  );
  const votesByResolutionId = mapVotesByKey(resolutionVoteRows, 'resolution_id');
  const budgetTransferRows = await all(
    `
      SELECT
        transfer.id,
        transfer.from_state_id,
        from_state.name AS from_state_name,
        from_state.is_confederation AS from_state_is_confederation,
        transfer.amount,
        transfer.transfer_type,
        transfer.transfer_year,
        transfer.transfer_month
      FROM simulation_un_budget_transfers transfer
      INNER JOIN simulation_states from_state
        ON from_state.id = transfer.from_state_id
      WHERE transfer.simulation_id = ?
      ORDER BY transfer.transfer_year DESC, transfer.transfer_month DESC, transfer.id DESC
      LIMIT 30;
    `,
    [simulationId]
  );
  const imfLoanRows = await all(
    `
      SELECT
        loan.id,
        loan.resolution_id,
        res.resolution_number,
        res.title AS resolution_title,
        loan.to_state_id,
        target_state.name AS to_state_name,
        target_state.is_confederation AS to_state_is_confederation,
        loan.principal_amount,
        loan.interest_percent,
        loan.installment_count,
        loan.installment_amount,
        loan.remaining_amount,
        loan.paid_installments,
        loan.status,
        loan.approved_year,
        loan.approved_month
      FROM simulation_un_imf_loans loan
      INNER JOIN simulation_states target_state
        ON target_state.id = loan.to_state_id
      INNER JOIN simulation_un_resolutions res
        ON res.id = loan.resolution_id
      WHERE loan.simulation_id = ?
      ORDER BY
        CASE WHEN loan.status = 'active' THEN 0 ELSE 1 END ASC,
        loan.id DESC;
    `,
    [simulationId]
  );
  const imfInstallmentRows = await all(
    `
      SELECT
        installment.id,
        installment.loan_id,
        installment.amount,
        installment.payment_year,
        installment.payment_month,
        loan.to_state_id,
        target_state.name AS to_state_name,
        target_state.is_confederation AS to_state_is_confederation
      FROM simulation_un_imf_loan_installments installment
      INNER JOIN simulation_un_imf_loans loan
        ON loan.id = installment.loan_id
      INNER JOIN simulation_states target_state
        ON target_state.id = loan.to_state_id
      WHERE installment.simulation_id = ?
      ORDER BY installment.payment_year DESC, installment.payment_month DESC, installment.id DESC
      LIMIT 30;
    `,
    [simulationId]
  );

  return {
    armyStateId: Number(organizationRow.un_state_id),
    treasuryBudget: Number(organizationRow.treasury_budget ?? 0),
    nextResolutionNumber: Number(organizationRow.next_resolution_number ?? 1000),
    memberStates: memberRows.map((row) => ({
      stateId: Number(row.state_id),
      stateName: row.state_name,
      isConfederation: Number(row.is_confederation ?? 0) === 1,
      joinedYear: row.joined_year === null ? null : Number(row.joined_year),
      joinedMonth: row.joined_month === null ? null : Number(row.joined_month)
    })),
    nonMemberStates: standardStateRows
      .filter((row) => !memberStateIds.has(Number(row.id)))
      .map((row) => ({
        stateId: Number(row.id),
        stateName: row.name,
        isConfederation: Number(row.is_confederation ?? 0) === 1
      })),
    membershipRequests: membershipRequestRows.map((row) => {
      const votes = votesByRequestId.get(Number(row.id)) ?? [];
      return {
        id: Number(row.id),
        stateId: Number(row.state_id),
        stateName: row.state_name,
        stateIsConfederation: Number(row.state_is_confederation ?? 0) === 1,
        status: row.status,
        requestedYear: row.requested_year === null ? null : Number(row.requested_year),
        requestedMonth: row.requested_month === null ? null : Number(row.requested_month),
        resolvedYear: row.resolved_year === null ? null : Number(row.resolved_year),
        resolvedMonth: row.resolved_month === null ? null : Number(row.resolved_month),
        yesVotes: countYesVotes(votes),
        noVotes: countNoVotes(votes),
        votes
      };
    }),
    resolutions: resolutionRows.map((row) => {
      const votes = votesByResolutionId.get(Number(row.id)) ?? [];
      return {
        id: Number(row.id),
        resolutionNumber: Number(row.resolution_number),
        title: row.title,
        description: row.description,
        proposerStateId: Number(row.proposer_state_id),
        proposerStateName: row.proposer_state_name,
        proposerIsConfederation: Number(row.proposer_state_is_confederation ?? 0) === 1,
        status: row.status,
        targetScope: row.target_scope,
        targetStateId: row.target_state_id === null ? null : Number(row.target_state_id),
        targetStateName: row.target_state_name ?? null,
        targetStateIsConfederation: Number(row.target_state_is_confederation ?? 0) === 1,
        baseRestrictions: normalizeRestrictionSet(row, {
          marketPurchaseBanKey: 'base_market_purchase_ban',
          blockedCategoriesKey: 'base_blocked_categories',
          unTaxPercentKey: 'base_un_tax_percent'
        }),
        condition: {
          type: row.condition_type ?? null,
          category: row.condition_category ?? null,
          threshold: row.condition_threshold === null ? null : Number(row.condition_threshold)
        },
        conditionalRestrictions: normalizeRestrictionSet(row, {
          marketPurchaseBanKey: 'conditional_market_purchase_ban',
          blockedCategoriesKey: 'conditional_blocked_categories',
          unTaxPercentKey: 'conditional_un_tax_percent'
        }),
        createdYear: row.created_year === null ? null : Number(row.created_year),
        createdMonth: row.created_month === null ? null : Number(row.created_month),
        decidedYear: row.decided_year === null ? null : Number(row.decided_year),
        decidedMonth: row.decided_month === null ? null : Number(row.decided_month),
        yesVotes: countYesVotes(votes),
        noVotes: countNoVotes(votes),
        votes
      };
    }),
    recentBudgetTransfers: budgetTransferRows.map((row) => ({
      id: Number(row.id),
      fromStateId: Number(row.from_state_id),
      fromStateName: row.from_state_name,
      fromStateIsConfederation: Number(row.from_state_is_confederation ?? 0) === 1,
      amount: Number(row.amount),
      transferType: row.transfer_type,
      transferYear: row.transfer_year === null ? null : Number(row.transfer_year),
      transferMonth: row.transfer_month === null ? null : Number(row.transfer_month)
    })),
    imfLoans: imfLoanRows.map((row) => ({
      id: Number(row.id),
      resolutionId: Number(row.resolution_id),
      resolutionNumber: Number(row.resolution_number),
      resolutionTitle: row.resolution_title,
      toStateId: Number(row.to_state_id),
      toStateName: row.to_state_name,
      toStateIsConfederation: Number(row.to_state_is_confederation ?? 0) === 1,
      principalAmount: Number(row.principal_amount),
      interestPercent: Number(row.interest_percent),
      installmentCount: Number(row.installment_count),
      installmentAmount: Number(row.installment_amount),
      remainingAmount: Number(row.remaining_amount),
      paidInstallments: Number(row.paid_installments),
      status: row.status,
      approvedYear: row.approved_year === null ? null : Number(row.approved_year),
      approvedMonth: row.approved_month === null ? null : Number(row.approved_month)
    })),
    recentImfInstallments: imfInstallmentRows.map((row) => ({
      id: Number(row.id),
      loanId: Number(row.loan_id),
      toStateId: Number(row.to_state_id),
      toStateName: row.to_state_name,
      toStateIsConfederation: Number(row.to_state_is_confederation ?? 0) === 1,
      amount: Number(row.amount),
      paymentYear: row.payment_year === null ? null : Number(row.payment_year),
      paymentMonth: row.payment_month === null ? null : Number(row.payment_month)
    }))
  };
}

export { getSimulationUnSnapshot };
