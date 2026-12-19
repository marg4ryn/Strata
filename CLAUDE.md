# Strata

Angular 22 front end for behavioral analysis of Git repositories: it runs analyses on the backend (WebSocket progress) and shows their results as pages, charts and a 3D code city (Three.js). The backend lives in a separate repository. The author is learning Angular with this project: when a choice is not obvious (CDK Overlay, signals, component tests), explain why.

## Commands

- `npm start` – dev server on http://localhost:4200
- `npm test -- --watch=false` – all tests once; extra `ng test` options go after `--`, e.g. `--include src/app/shared/ui/tour`
- `npm run coverage` – tests with an Istanbul report
- `npm run lint` – ESLint, including module boundaries
- `npx prettier --check <files>` – formatting (`.prettierrc`, print width 100)
- `npm run i18n:find` – translation keys missing from or unused in the JSON files

Always run the tests through `npm test`, not `npx ng test`: the script turns off Node's own `localStorage` (Node 25+), without which every test that uses `localStorage` fails.

## Code

- Follow [docs/structure-convention.md](docs/structure-convention.md): `core`, `layout`, `shared`, `features`; one folder per artifact; file suffixes such as `.component.ts`, `.service.ts`, `.facade.ts`; modules import each other only through `index.ts` with explicit exports.
- Standalone components with `ChangeDetectionStrategy.OnPush`, signals (`input()`, `output()`, `computed()`, `viewChild()`) and `inject()`.
- Overlays, panels and tooltips use Angular CDK Overlay (ADR 0004). Buttons use the `btn` directive and its roles (ADR 0008, ADR 0016).
- Styles are SCSS with the CSS variables of `src/styles.scss` (`var(--bg-panel)`, `var(--text-secondary)`, …); do not hard-code colors.

## Translations

- Every text the user sees goes through Transloco; keys live in `src/assets/i18n/pl.json` and `en.json`, which must have the same keys, punctuation and ellipsis.
- Mark keys built in TypeScript with `marker()` so `i18n:find` sees them.
- Loading, empty, error and similar texts follow ADR 0020 (key suffixes `loading`, `empty`, `noMatches`, `selectPrompt`, `*Error`).

## Tests

- Vitest with jsdom through the Angular builder; specs sit next to their artifact as `*.spec.ts`.
- Test through what the user sees (the DOM) and through facades; components with child components use the real children (ADR 0007).
- Known coverage gaps are listed in [docs/testing-coverage-caveats.md](docs/testing-coverage-caveats.md); update it when one is found or disappears.

## Decisions

- ADRs are in [docs/adr](docs/adr/README.md). Check them before changing an area they cover.
- An accepted ADR is not edited: a new ADR supersedes it, and both index entries are updated.

## Git

- Commit straight to `main`; no branches or pull requests (ADR 0021).
- Subject: `type: what the change does`, lower case, imperative, no final period. Types: `feat`, `fix`, `refactor`, `style`, `tests`, `docs`, `chore`; never `build`. The `commit-msg` hook in `.githooks` rejects other types.
- One commit per logical change; do not push unless asked.
