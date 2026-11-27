# Contributing to ARMISKOP

This is the durable how-to for humans and AI agents (Cursor, Claude Code, etc.).

## Tickets = GitHub Issues

- **Source of truth for work items is GitHub Issues**, not `Docs/feedback/*.md`.
- Requirements (`REQ-*` / `REQ-SW-*`) are **not** tickets. They document product/software contracts.
- In-game **Esc → Podrska** creates a **GitHub Issue** via `POST /api/feedback` (needs `ARMISKOP_GITHUB_TOKEN` / `GITHUB_TOKEN` or authenticated `gh`).
- Legacy MD under `Docs/feedback/` is archive / migration history only. Do not open new MD tickets.

Issue tracker: https://github.com/bagi002/ARMISKOP/issues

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
5. Agents must **never close or merge PRs** — humans only.
6. Periodically a human merges `dev` → `main`.
7. During transition, `master` may still exist; prefer `main` / `dev`.

## Work model (Issue → PR)

1. Pick one or more **GitHub Issues**.
2. Create a meaningful topic/issue branch from `dev` (see naming rules above).
3. Implement. **Each Issue must be its own commit** (one commit per Issue). One PR may cover multiple Issues.
4. Push the branch and **open the PR yourself** (agent creates the PR; put agent identity in the PR body if useful).
5. CI must pass (GitHub Actions: backend tests + frontend build).
6. **Stop there.** Do not close, merge, or set PR status — the human reviews, merges, and closes.
7. Close Issues properly via `Fixes #N` / `Closes #N` in commit or PR body so GitHub closes them **on human merge** — agents do not manually close Issues as a substitute for merge, and do not merge the PR.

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
5. Commit per Issue; open PR into `dev`; wait for CI.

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
