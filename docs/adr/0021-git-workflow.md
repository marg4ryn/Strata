# 0021. Git Workflow

- **Status:** Accepted
- **Date:** 2026-12-19
- **Category:** Process

## Context

For most of its development so far, the application has been built by one person. Branches, pull requests and reviews would have added steps without a second person to review or to work in parallel. Branches are not ruled out: they may be needed once more people work on the project. The commit history is the main record of what changed and why, so its messages must be easy to scan.

## Decision

While one person develops the application, all work is committed directly to `main`. When another developer joins, a new ADR decides on branches and reviews and supersedes this one. Each commit does one thing and its subject has the form `type: what the change does`, in lower case, in the imperative, without a final period.

| Type | Use for |
| --- | --- |
| `feat` | a new or changed behavior the user can see |
| `fix` | a bug fix |
| `refactor` | a code change that keeps the behavior |
| `style` | the look of the UI, texts and code formatting |
| `tests` | adding or changing tests only |
| `docs` | documentation and ADRs |
| `chore` | dependencies, tooling, scripts and configuration |

`build`, `ci`, `perf` and other types are not used.

## Alternatives Considered

- **Feature branches with pull requests** – review and isolation that one person does not need; to be reconsidered when the team grows.
- **Full Conventional Commits list** – types such as `build` or `ci` split rare changes without making the history clearer.

## Consequences

- **Positive:** no branch bookkeeping; the history reads as one line, and the type of each change shows at a glance.
- **Negative:** unfinished work cannot be kept apart from `main`, so every commit should leave the application working.
- **Follow-ups:** a new ADR on branches and reviews once someone else joins the project, which keeps or changes the commit types listed here. The `commit-msg` hook in `.githooks` rejects subjects with another type or a final period; `npm install` turns it on through the `prepare` script.
