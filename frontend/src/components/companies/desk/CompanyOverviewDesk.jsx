import { GOAL_KEYS } from '../../../utils/companyUi';
import { describeCategories } from '../../../utils/companiesDeskUi';
import { formatPercent, formatTurn } from '../../../utils/procurementUi';
import { DossierSection } from '../../komanda';
import { DataTable } from '../../ui';
import { BUYER_COLUMNS, buildGoalColumns } from '../CompanyOverviewSection';
import CompanyDevelopmentDesk from './CompanyDevelopmentDesk';

// Pregled kompanije u dosijeu (REQ-SW-1389): strategija, sjednica uprave, ciljevi i kupci bez skrivenih dijelova.
function CompanyOverviewDesk({ detail, summary }) {
  const { company, decisions, buyers, timeline } = detail;
  const board = decisions.find((decision) => decision.actionType === 'BOARD_SUMMARY');
  return (
    <>
      <DossierSection title="Strategija i pozicija na tržištu">
        <dl className="ks-company-strategy">
          {summary?.missionTitle ? <div><dt>Misija</dt><dd>{summary.missionTitle}</dd></div> : null}
          <div><dt>Tehnologija</dt><dd>{describeCategories(summary?.techLevels, (level) => Math.round(level * 100)) || '—'}</dd></div>
          <div><dt>Udjeli</dt><dd>{describeCategories(summary?.shares, (share) => formatPercent(share, 0)) || 'još bez prodaje'}</dd></div>
          {summary?.focus && summary.focus !== board?.reason ? <div><dt>Fokus</dt><dd>{summary.focus}</dd></div> : null}
        </dl>
      </DossierSection>
      <CompanyDevelopmentDesk projects={detail.projects} timeline={timeline} />
      <DossierSection title="Posljednja sjednica uprave">
        {board ? (
          <>
            <p>{board.reason}</p>
            <p className="ks-tone-quiet">{formatTurn(board.turn, timeline)} · odluke po pravilima i parametrima firme</p>
          </>
        ) : <p className="ks-tone-quiet">Uprava još nije zasijedala. Sjednica je poslije svakog poteza.</p>}
      </DossierSection>
      <DossierSection title={`Ciljevi i ostvarenje · skor ${formatPercent(company.goalScore, 0)}`}>
        <DataTable columns={buildGoalColumns(company)} rows={GOAL_KEYS} rowKey={(key) => key} label="Ciljevi i ostvarenje"
          rowClassName={(key) => (key === company.weakestGoal ? 'companies-row-highlight' : undefined)} />
        <p className="ks-tone-quiet">Najslabiji cilj određuje polugu sljedećeg eksperimenta.</p>
      </DossierSection>
      <DossierSection title="Kupci: procjena plaćanja">
        <DataTable columns={BUYER_COLUMNS} rows={buyers} rowKey="stateId" label="Procjena plaćanja kupaca"
          emptyTitle="Nema kupaca" emptyMessage="Još nema država kupaca u ovoj simulaciji." />
      </DossierSection>
    </>
  );
}

export default CompanyOverviewDesk;
