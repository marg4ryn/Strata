# 0019. Hand-Written Layouts for Repository Details

- **Status:** Accepted
- **Date:** 2026-12-11
- **Category:** Feature: Analysis Results

## Context

The repository details page shows sections of different kinds: lists, charts and tables. Each kind needs a different amount of space. Charts are wider than lists, and tables are taller. A grid of equal cells ignores these needs. Spanning columns with `grid-auto-flow: dense` leaves holes, because greedy placement handles a few large sections poorly. The page always shows the same sections in the same order.

## Decision

I write the layout of the page by hand: one `grid-template-areas` layout for each column count.

- Container queries choose the layout from the width of the page, not of the viewport. The breakpoints follow from the minimum column width and the gap.
- Every section is placed in a named grid area, so a layout states where each section goes and which sections sit next to each other.
- Where the preferred sizes do not fill a row, a section is stretched, so no layout has holes.

## Alternatives Considered

- **Equal cells with `auto-fit`**: simple, but every section gets the same space.
- **Column spans with `grid-auto-flow: dense`**: no layouts to maintain, but it leaves holes and its order is hard to predict.
- **A packing algorithm in TypeScript**: sections declare their preferred sizes and a search places them. It would handle optional sections, but for a fixed set it adds code and a layout step at runtime, while giving the same result as hand-written layouts.

## Consequences

- **Positive:** each section gets the space it needs, using plain CSS and without layout shift. Each layout can be read directly in the stylesheet.
- **Negative:** adding or removing a section means updating every layout. The visual order may differ from the DOM order, which keyboard focus follows.
- **Follow-ups:** if sections become optional, or the grid is reused on pages with other sections, switch to a packing algorithm.
