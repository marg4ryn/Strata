# Strata

Angular 22 front end for behavioral analysis of Git repositories: it runs analyses on the backend (WebSocket progress) and shows their results as pages, charts and a 3D code city (Three.js). The backend lives in a separate repository; the front end expects it at `apiUrl` in `src/environments/` (`http://localhost:8080/api`). When a choice is not obvious (CDK Overlay, signals, component tests), explain why.

Reply to the user in Polish. Code, comments, commit messages and docs are in English.

## Commands

- `npm start` – dev server on http://localhost:4200
- `npm run build` – production build
- `npm test -- --watch=false` – all tests once; extra `ng test` options go after `--`, e.g. `--include src/app/shared/ui/tour`
- `npm run coverage` – tests with an Istanbul report
- `npm run lint` – ESLint, including module boundaries (`eslint-plugin-boundaries`)
- `npx prettier --check <files>` – formatting
- `npm run i18n:find` – translation keys missing from or unused in the JSON files

Run the tests through the npm scripts, never `npx ng test`: the scripts turn off Node's built-in `localStorage`, without which every test that uses `localStorage` fails. Do not run `npm run i18n:extract` unless asked: it rewrites the translation files.

Before a change is done, run the tests, `npm run lint`, `npx prettier --check` on the changed files and, if texts changed, `npm run i18n:find`.

## Code

- Follow [docs/structure-convention.md](docs/structure-convention.md): `core`, `layout`, `shared`, `features`; one folder per artifact; file suffixes such as `.component.ts`, `.service.ts`, `.facade.ts`; modules import each other only through `index.ts` with explicit exports.
- Components use `ChangeDetectionStrategy.OnPush`, signals (`input()`, `output()`, `computed()`, `viewChild()`) and `inject()`.
- Overlays, panels and tooltips usually use Angular CDK Overlay (ADR 0004). Buttons use the `btn` directive and its roles (ADR 0008, ADR 0016).
- Styles are SCSS with the CSS variables of `src/styles.scss` (`var(--bg-panel)`, `var(--text-secondary)`); do not hard-code colors.

## Translations

- Every text the user sees goes through Transloco. Keys live in `src/assets/i18n/pl.json` and `en.json`, which must have the same keys and matching punctuation, including ellipses.
- Mark keys built in TypeScript with `marker()` and keys built in HTML with a `<!-- t(key, …) -->` comment, so that `i18n:find` sees them.
- Loading, empty, error and similar messages follow ADR 0020 (key suffixes `loading`, `empty`, `noMatches`, `selectPrompt`, `*Error`).

## Tests

- Vitest with jsdom through the Angular builder; specs sit next to their artifact as `*.spec.ts`.
- Test through the DOM, as the user sees it, and through facades; components with child components use the real children (ADR 0007).
- Known coverage gaps are listed in [docs/testing-coverage-caveats.md](docs/testing-coverage-caveats.md); update it when a gap is found or closed.

## Decisions

- ADRs are in [docs/adr](docs/adr/README.md). Check them before changing an area they cover; ADRs with the status Proposed are not binding yet.
- An accepted ADR is never rewritten; to change a decision, follow "Changing a Decision" in [docs/adr/README.md](docs/adr/README.md).

## Git

- Commit straight to `main`; no branches or pull requests (ADR 0021); do not commit unless asked.
- Subject: `type: what the change does`, lower case, imperative, no final period. Types: `feat`, `fix`, `refactor`, `style`, `tests`, `docs`, `chore`. The `commit-msg` hook in `.githooks` rejects anything else.
- One commit per logical change; do not push unless asked.
