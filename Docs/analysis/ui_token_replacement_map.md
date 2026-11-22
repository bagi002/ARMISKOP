# Mapa zamjene starih CSS tokena → `--ui-*` (US-UX-1 / REQ-SW-620)

Jednokratna mehanička mapa. Primijenjena na sav CSS/JSX u `frontend/src`.
Stari aliasi više nisu definisani van fajlova tokena.

| Stari token | Novi token |
|---|---|
| `--text-primary` | `--ui-ink` |
| `--text-secondary` | `--ui-dim` |
| `--bg-primary` | `--ui-bg-raised` |
| `--bg-secondary` | `--ui-panel` |
| `--bg-tertiary` | `--ui-surface-raised` |
| `--accent` | `--ui-green-deep` |
| `--accent-hover` | `--ui-green-mid` |
| `--danger` | `--ui-red` |
| `--success` | `--ui-green` |
| `--border` | `--ui-forest` |
| `--shadow` | `--ui-shadow` |
| `--font-main` | `--ui-font-body` |

Napomena: unutar `.un-page` lokalno se remapuju `--ui-green-deep` / `--ui-green-mid` / `--ui-green` / `--ui-forest` na plavi UN akcent (isto ponašanje kao raniji override starih aliasa).
