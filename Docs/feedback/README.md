# Korisnicke prijave → GitHub Issues

**Tiketi su GitHub Issues.** MD fajlovi ovdje vise nisu sistem za rad.

- Tracker: https://github.com/bagi002/ARMISKOP/issues
- Agent / contribution guide: [`CONTRIBUTING.md`](../../CONTRIBUTING.md), [`AGENTS.md`](../../AGENTS.md)
- In-game: Esc → Podrska → backend kreira Issue (`POST /api/feedback`)
- Lokalni board (lista Issues + legacy MD): http://localhost:3001/feedback-board/

## Folderi (legacy)

| Folder | Stanje |
| --- | --- |
| `open/` | Ne koristi se za nove prijave. Ostaje prazan / gitkeep. |
| `in-progress/` | Legacy. |
| `closed/` | Historijska arhiva starih MD tiketa. |
| `migrated/` | Mapa MD → Issue (`issue-map.json`) nakon migracije. |

## Migracija

```bash
node backend/scripts/migrateFeedbackToGithubIssues.js --dry-run
node backend/scripts/migrateFeedbackToGithubIssues.js
```

Skripta cita open MD sa lokalnih feature grana, preskace fajlove koji su vec u `closed/` na tim granama, i upisuje mapu u `migrated/issue-map.json`.

## Way of working (kratko)

1. Issue na GitHubu (iz igre ili rucno) sa **type** Task|Bug|Feature i **priority** Urgent|High|Medium|Small.
2. Grana sa `dev`, jedan commit po Issue-u, PR u `dev`.
3. CI zeleno; covek merge-uje; Issue se zatvara preko `Fixes #N`.
4. Suggestion i nejasan scope — komentar na Issue, ceka coveka.

Type/priority na migrirane tikete: `node backend/scripts/applyMigratedIssueMeta.js`
