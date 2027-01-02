# Contributing to ARMISKOP

This is the durable how-to for humans and AI agents (Cursor, Claude Code, etc.).

## Tickets = GitHub Issues

- **Source of truth for work items is GitHub Issues**, not `Docs/feedback/*.md`.
- Requirements (`REQ-*` / `REQ-SW-*`) are **not** tickets. They document product/software contracts.
- In-game **Esc → Podrska** creates a **GitHub Issue** via `POST /api/feedback` (needs `ARMISKOP_GITHUB_TOKEN` / `GITHUB_TOKEN` or authenticated `gh`).
- Legacy MD under `Docs/feedback/` is archive / migration history only. Do not open new MD tickets.

Issue tracker: https://github.com/bagi002/ARMISKOP/issues

### Language (required): Serbian

All of the following must be written in **Serbian** (latinica or ćirilica is fine; be consistent within a ticket):

- GitHub Issue titles and bodies
- PR titles and bodies
- Commit messages
- PR review comments (and ordinary PR discussion comments about the change)

Code, file paths, API identifiers, and `Fixes #N` / `Closes #N` keywords stay as-is. Agent identity may appear in the PR body in Serbian (e.g. „Agent: …“).

### Issue type (required)

Every Issue must have exactly one GitHub **issue type** (Filter by issue type):

| Type | Use for |
| --- | --- |
| **Bug** | Incorrect behaviour / regressions |
| **Feature** | Improvements to existing behaviour |
| **Task** | Suggestions, chores, docs, triage work |

In-game Podrska mapping: `bug` → Bug, `improvement` → Feature, `suggestion` → Task.

### Priority (required)

Every Issue must have exactly one priority label:

**Urgent** · **High** · **Medium** · **Small**

Podrska form sends `priority` (default **Medium**). Agents creating Issues manually must set type + priority the same way.

### App version

`./start.sh` always prints the version from the **`main`** branch file `VERSION` (`git show origin/main:VERSION`), not from the currently checked-out branch. Bump `VERSION` on `main` (via `dev` → `main`) when releasing.

## Branch model

| Branch | Role |
| --- | --- |
| `main` | Stable / release line |
| `dev` | Integration line — **default base for all work** |
| `<topic>` / `fix/<topic>` / `issue-<n>-short-slug` | Feature / fix branch |

Rules:

1. Always branch from latest `dev`.
2. Branch names must be **meaningful and topic/issue-based** (e.g. `fix-kf-war-call`, `issue-42-education-save`). **Do not** use agent/vendor prefixes like `cursor/...`, `claude/...`, or encode which agent did the work in the branch name.
3. Which agent did the work may appear **only in the PR description** — never in the branch name.
4. Open a PR **into `dev`** (agent **creates** the PR).
5. Agents open and merge PRs within the assigned work and update linked issues. These steps require no separate owner approval.
6. For an assigned release, run the **Izdanje** workflow (see “Noćna provjera i izdanje”). It verifies `dev`, merges it into `main`, tags and publishes. Do not tag or publish by hand.
7. During transition, `master` may still exist; prefer `main` / `dev`.

## Work model (Issue → PR)

1. Pick one or more **GitHub Issues** (each with type + priority set).
2. Create a meaningful topic/issue branch from `dev` (see naming rules above).
3. Implement. **Each Issue must be its own commit** (one commit per Issue). One PR may cover multiple Issues.
4. Push the branch and **open the PR yourself** (agent creates the PR; put agent identity in the PR body if useful).
5. **Every PR must link one or more Issues** in the PR title and/or body using GitHub closing keywords: `Fixes #N` and/or `Closes #N` (at least one). A merge into the default branch can close those issues. After a merge into `dev`, close resolved issues with a link to the merged PR when GitHub leaves them open. Do not open a PR with no linked Issue. PR title/body/commits: **Serbian**.
6. Record the CI results. When an infrastructure problem prevents GitHub Actions from starting jobs, record the cause and the available local results, then continue. Investigate test or build failures tied to the change.
7. Merge the validated PR, update and close resolved issues, and publish the release when it is part of the task. Use the review labels in `AGENTS.md` when recording a review.

## Testovi i CI

Testovi stoje po nivoima, a zajednički alati su u `backend/test/helpers`:

| Folder | Šta ide tu | Komanda |
| --- | --- | --- |
| `backend/test/unit` | Pravila i funkcije bez baze i bez ekrana | `npm --prefix backend run test:unit` |
| `backend/test/integration` | Servisi, API i kraj poteza nad pravom SQLite bazom | `npm --prefix backend run test:integration` |
| `backend/test/qa` | Ono što igrač vidi i radi: iscrtani ekrani, tokovi, stilovi i tekst | `npm --prefix backend run test:qa` |

- `npm --prefix backend test` pokreće sve, a `npm --prefix backend run test:izmjene` samo testove na koje utiče tvoja grana.
- Statička analiza: `npm ci --prefix ci`, pa `node ci/staticka.mjs` za izmjene ili `node ci/staticka.mjs --sve`.
- Na PR-u `CI` određuje šta izmjena dodiruje (uvozi, pročitani fajlovi, pregledani folderi) i pokreće samo te testove i te fajlove
  u statičkoj analizi. Izmjena u `ci/`, `.github/` ili `package.json`/`package-lock.json` pokreće sve.
- `CI ishod` je zbirna provjera. Samo nju treba označiti kao obaveznu u podešavanjima grane.

## Dokumentacija (Sphinx-Needs)

`Docs/sphinx` od `Docs/requirements/*.yaml`, `Docs/architecture/*.puml` i testova pravi povezanu dokumentaciju. Uređuju se samo
ti izvori; `Docs/sphinx/_gen` i `Docs/build` nastaju pri gradnji.

- Lokalno: `Docs/sphinx/izgradi.sh`, pa otvori `Docs/build/html/index.html`.
- Test se veže za zahtjev kad u naslovu ili komentaru navede oznaku, npr. `REQ-SW-1465`.
- Novu cjelinu u PUML fajlu počni sa `== REQ-SW-N: naslov ==` (runtime) ili `' REQ-SW-N: naslov` (block, class).
- YAML vrijednost koja sadrži `: ` stavi pod navodnike.

## Noćna provjera i izdanje

- **Noćna provjera** svake noći pokreće sve provjere na `dev` i `main`. Pad otvara tiket sa oznakom `nocna-provjera`, a prolaz ga zatvara.
- **Izdanje:** Actions → **Izdanje** → *Run workflow* → vrsta (minor, patch, major). Uključi **Proba** za sve provjere i pregled
  izmjena bez objave. Workflow provjerava `dev`, podiže verziju, spaja `dev` u `main`, pravi tag i GitHub Release i objavljuje dokumentaciju.
  Objavljuje se commit koji je provjeren: ono što se u međuvremenu spoji u `dev` ne prekida izdanje i čeka sljedeće.
- Ako `dev` mijenja `.github/workflows`, izdanje ide kroz PR: `node ci/izdanje.mjs podigni 2.26.0` na radnoj grani, PR u `dev`,
  pa PR `dev` → `main`. Objava se poslije spajanja pokreće sama. Isto važi kad više voliš izdanje kroz PR.
- Bilješke nastaju iz naslova commit-a, zato naslov piši kao rečenicu za igrača i završi ga brojem tiketa: `(#123)`.

## Dotjerivanje teksta Issue-a

- **Dotjeraj Issue** (`.github/workflows/tiket.yml`) uz GitHub Copilot sređuje naslov i opis svakog novog Issue-a vlasnika ili saradnika.
  Ispravlja greške, dopisuje najviše dva pitanja i čuva izvorni tekst na dnu. Kod, oznake i tip ne mijenja.
- **Uključivanje (jednom):** napravi fine-grained token na https://github.com/settings/personal-access-tokens/new sa dozvolom **Copilot Requests**
  i sačuvaj ga kao Actions secret `COPILOT_PAT` (Settings → Secrets and variables → Actions). Bez njega posao ne radi ništa.
- Za stari Issue: Actions → **Dotjeraj Issue** → *Run workflow* → broj. Model se po želji bira varijablom `COPILOT_MODEL`.
- GitHub pokreće ovaj posao samo sa `main`. Issue koji je pisao agent, predug ili već dotjeran tekst se preskače.

## PR review (agents)

When reviewing a PR (Bugbot-style or human-requested review):

1. Leave the review **comment in Serbian**.
2. Confirm the PR links Issues via `Fixes #N` / `Closes #N`.
3. Update linked Issue fields as needed: GitHub **type** (`Task` / `Bug` / `Feature`), **priority** label (`Urgent` / `High` / `Medium` / `Small`), and short status notes on the Issue (Serbian comment if the triage changed).
4. Apply the review outcome label defined in `AGENTS.md` and update it after re-review.
5. Apply the standard merge and issue workflow once the findings are resolved.

## Absolute git safety

Never:

- `git reset --hard`
- force-push that rewrites history (`--force`, `--force-with-lease` used to drop others’ commits)
- `git checkout --` / `restore` / `clean` that discards uncommitted work you did not create
- `stash drop` of someone else’s work
- amend/rebase that throws away unpushed work belonging to others

If the tree has foreign uncommitted changes: commit your own work on your branch, or ask the human. Do not wipe the Desktop checkout.

## Agent checklist (game / product changes)

Still follow `AGENTS.md` for requirements + architecture:

1. Read high-level + software requirements; add/update software REQs (`refines` required).
2. Update PUML (runtime / class / block) when behaviour changes.
3. Implement; keep files modular (prefer &lt; 200 lines).
4. Set touched software REQs (and related HL status only) to **In Review**.
5. Commit per Issue, open the PR into `dev`, record verification and complete the merge.

Do **not** start the app build/run unless the human asks — that remains a human task per `AGENTS.md`.

## In-game ticket pipeline

1. Player: Esc → Podrska → submit.
2. Backend `feedbackService.submitFeedback` → GitHub Issues API (`gh` or token).
3. Optional legacy MD only if `FEEDBACK_WRITE_MD=1`.
4. Local board `http://localhost:3001/feedback-board/` lists open GitHub Issues and still shows legacy MD archive.

Migration of old open MD tickets: `node backend/scripts/migrateFeedbackToGithubIssues.js` (map at `Docs/feedback/migrated/issue-map.json`).

## Env for Issue creation

```bash
export ARMISKOP_GITHUB_TOKEN=ghp_...   # preferred for the game backend
# or
export GITHUB_TOKEN=...
# or rely on: gh auth login
export ARMISKOP_GITHUB_REPO=bagi002/ARMISKOP   # optional override
```
