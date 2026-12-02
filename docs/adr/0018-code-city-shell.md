# 0018. Code City Shell

- **Status:** Accepted
- **Date:** 2026-09-27
- **Category:** Feature: Analysis Results

## Context

Several analysis pages show the same Code City, each with its own colors and its own sidebar list. Building the city is the expensive part: the layout, the instanced meshes and a WebGL context with GPU resources. The pages also share the search bar, the repository explorer and the selected and hovered file, which should stay the same when the user switches pages.

## Decision

The pages are child routes of a `CodeCityShellComponent`, which owns everything the pages share.

- The shell renders `<app-code-city>`, the search bar, the repository explorer and the pause/play button outside its `<router-outlet>`. Switching pages replaces only the routed page, so the city stays mounted and its scene and GPU resources are reused. The scene is rebuilt only when the repository tree changes.
- The shell loads the city tree once per analysis. A page loads only its own data.
- The shared state lives in `CodeCityStateService`, which the shell provides, so it exists once per shell and is not application-wide. It holds the page's sidebar template, the city colors, the selected and hovered file and whether keyboard navigation is active. Two-way `model` bindings connect it to the city, the search bar and the explorer.
- A page shows its sidebar content by marking a template with the `shellTemplate` directive, which registers it in the service; the shell displays it with `NgTemplateOutlet`. A page colors the city by writing `colorData`, which recolors the instances without rebuilding them. Both are cleared when the page is left.
- On narrow screens the city is not loaded at all (`@defer`), and the pages show only their lists.

## Alternatives Considered

- **A city in every page** – simple routing, but every page switch would build the layout, the meshes and a new WebGL context again, and the selection would be lost.
- **Application-wide state service** – the state would outlive the analysis and leak between analyses.
- **The shell knowing every page's sidebar** – every new page would require a change in the shell.

## Consequences

- **Positive:** switching pages is instant and keeps the camera, the selection and the search.
- **Positive:** a new page only needs a route, a `shellTemplate` and the colors it writes.
- **Negative:** pages depend on a service that only the shell provides, so they cannot be used outside it.
- **Negative:** a page must clear what it registered (its template, its colors) when it is left, or the next page would show them.
