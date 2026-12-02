# 0017. Header Panels Owned by Features

- **Status:** Accepted
- **Date:** 2026-09-15
- **Category:** Architecture

## Context

The header shows panels from several features: notifications, analysis history and settings. Only one may be open at a time. At first `HeaderComponent` handled every panel itself (overlays, focus, closing the others), so each new panel meant changes in several places of the header.

## Decision

Features own their panels; the header only shows them.

- Each feature exposes `showPanel()`, `openPanel()` and `closePanel()` through its facade. This matches the header's `PanelFacade` interface structurally, so features do not depend on the header.
- `HeaderComponent` places one `app-panel-trigger` per panel, with the facade, a label and the projected icon, badge and panel component.
- `PanelTriggerComponent` renders the button and opens or closes the overlay when `showPanel()` changes.
- `PanelOverlayController` holds the overlay logic: closing on Escape, outside click or scroll, and focus. Focus returns to the button only if it was inside the panel.
- `PanelCoordinatorService` closes the other panels when one opens. It reacts to `showPanel()`, not to the click, so it also works when a feature opens its panel itself.

## Alternatives Considered

- **Keep everything in `HeaderComponent`** – the header grew with every panel and mixed layout with overlay and focus code.
- **Global store with the open panel's id** – features would have to know the header's panel ids.
- **Features open their own overlays** – each would repeat the overlay and focus logic.

## Consequences

- **Positive:** the header knows only three methods; overlay, focus and coordination are written and tested once.
- **Negative:** panel content is created once with the header, so focus is moved into it by hand on every opening.
- **Negative:** `HeaderComponent` still imports each feature's facade and panel component.

## References

- [0004. Use Angular CDK Overlay](0004-use-angular-cdk-overlay.md)
