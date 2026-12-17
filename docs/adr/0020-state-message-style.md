# 0020. State Message Style

- **Status:** Accepted
- **Date:** 2026-12-17
- **Category:** Architecture

## Context

Many places show a text instead of their content: while loading, when empty, on an error, or until the user selects something. These texts were written one by one, so the same kind of message differed in punctuation, wording, key names and the names of things.

## Decision

Each such text is one of these kinds, follows its pattern and ends its key with its suffix.

| Kind | Example from `en.json` | Key suffix |
| --- | --- | --- |
| Loading | "Loading file metrics…" | `loading` |
| Empty | "This folder is empty." | `empty` |
| No matches | "No commits match these filters." | `noMatches` |
| Select prompt | "Select a commit to see what it changed." | `selectPrompt` |
| Error | "Could not show the code city. Refresh the page to try again." | `[action]Error` |
| Unavailable | "The code city is not available on phones and tablets. Open this page on a computer." | `[reason]Unavailable` |
| Missing value | "—", with `common.noValue` for screen readers | `common.noValue` |
| Placeholder | "Search for a developer", "e.g. src/app" | `[field]Placeholder` |

- A full sentence ends with a period; a label, heading or placeholder does not.
- The `…` character is part of the translation; templates never append text.
- One name for one thing: "folder", "author" (who wrote code), "developer" (a person on the developer list).
- An error says what failed and what to do, without jargon or blame.
- `pl.json` and `en.json` have the same keys, punctuation and ellipsis.

## Alternatives Considered

- **No rules** – this is how the inconsistencies arose.
- **One generic text per kind** ("No data", "Error") – the user is not told what is missing or what to do.

## Consequences

- **Positive:** the same situation reads the same way everywhere, and keys show their kind.
- **Negative:** renaming a key also changes its template and the tests that check its text.
- **Follow-ups:** shared empty-state and error-state components; a test comparing both translation files.

## References

- [Nielsen Norman Group: Error-Message Guidelines](https://www.nngroup.com/articles/error-message-guidelines/)
