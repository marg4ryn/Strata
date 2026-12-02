# 0016. Button Roles

- **Status:** Accepted
- **Date:** 2026-11-30
- **Category:** Architecture

## Context

The application has several kinds of buttons: actions, navigation, closing panels and deleting stored data. Users should be able to tell them apart at a glance, and each kind should look and behave the same everywhere.

## Decision

Every button has one of four roles. The hover color tells the user what the button does.

| Role | Directive | Rest | Hover and focus | Active |
| --- | --- | --- | --- | --- |
| Action | `btn="primary" \| "secondary" \| "danger"` | filled or outlined | background change | – |
| Navigation | `navLink`, `navLink="muted"` | `--text-primary` or `--text-secondary` | `--accent-primary` | `--accent-primary` |
| Close | `iconBtn="close"` | `--icon-rest` | `--icon-hover` | – |
| Delete | `iconBtn="delete"` | `--icon-rest` | `--danger-primary` | – |

- Close hides something without losing data (a panel, a notification). Delete removes stored data.
- `navLink` works on `a` and `button`. `[active]` marks the current page or an open panel or menu.
- `iconBtn` sizes: `sm` (20px, 24px hit area), `lg` (30px), `text` (a short label).
- Hover and focus look the same. `:focus-visible` adds one ring for the whole app. Press scales to `0.95`. Hover does not scale.
- Text on an accent background uses `--accent-fill`. `--accent-primary` is for accent text on dark backgrounds. `*-hover` tokens are backgrounds only, never text colors.
- Selectable list rows are not buttons in this sense: the whole row gets `--bg-hover` on hover and when selected.

Like [0008](0008-button-as-directive.md), the directives only set classes; the styles live in `styles.scss`.

## Alternatives Considered

- **Shared SCSS mixins** – the template would not show a button's role, and components could still override it.
- **Red hover for every X** – the user could not tell whether data will be lost.

## Consequences

- **Positive:** a button's role is visible in the template and its look is defined once.
- **Negative:** components must not restyle color, scale or focus of these buttons; layout stays local.

## References

- [0008. Button as a Directive](0008-button-as-directive.md)
- [WCAG 2.2: Non-text Contrast (1.4.11)](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- [WCAG 2.2: Target Size (Minimum) (2.5.8)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
