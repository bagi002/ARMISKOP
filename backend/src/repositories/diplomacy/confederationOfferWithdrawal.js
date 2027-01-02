import { TREATY_KINDS } from '../../../../shared/diplomacy/treatyPolicy.js';

// Povlaci ponude sporazuma na cekanju izmedju clanice i njene konfederacije (REQ-SW-1541, Issue #1169): pri pokretanju
// servera za sve partije, u diplomatskom koraku poteza i odmah pri prijemu clanice. Ultimatum i poziv u rat se ne diraju.
// run se prosljedjuje jer funkciju koristi i priprema baze. Povucena ponuda ne mijenja odnos i ne pravi depesu.
const WITHDRAWN_NOTE = 'Povučena: odnos članice i konfederacije uređuju prava i obaveze';
const KINDS = Object.keys(TREATY_KINDS);

async function withdrawConfederationOffers(run, { simulationId = null, turn = null } = {}) {
  // Uslov za partiju se dodaje samo kad je zadata: "? IS NULL OR" bi iskljucio indeks i citao ponude svih partija.
  const scoped = simulationId !== null;
  const result = await run(
    `UPDATE simulation_treaty_offers
        SET status = 'withdrawn', result_note = ?,
            resolved_turn = COALESCE(?, (SELECT s.turn_number FROM simulations s WHERE s.id = simulation_treaty_offers.simulation_id))
      WHERE status = 'pending' ${scoped ? 'AND simulation_id = ?' : ''} AND kind IN (${KINDS.map(() => '?').join(', ')})
        AND EXISTS (
          SELECT 1 FROM simulation_confederation_members m
           WHERE m.simulation_id = simulation_treaty_offers.simulation_id
             AND ((m.member_state_id = from_state_id AND m.confederation_state_id = to_state_id)
               OR (m.member_state_id = to_state_id AND m.confederation_state_id = from_state_id)));`,
    [WITHDRAWN_NOTE, turn, ...(scoped ? [simulationId] : []), ...KINDS]
  );
  return Number(result?.changes ?? 0);
}

export { withdrawConfederationOffers };
