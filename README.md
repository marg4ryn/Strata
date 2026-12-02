# STRATA

![Angular](https://img.shields.io/badge/Angular-DD0031?style=for-the-badge&logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![SCSS](https://img.shields.io/badge/SCSS-d0689d?style=for-the-badge&logo=sass&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-black?style=for-the-badge&logo=three.js&logoColor=white)
![D3.js](https://img.shields.io/badge/D3.js-orange?style=for-the-badge&logo=D3&logoColor=white)
![Chart.js](https://img.shields.io/badge/Chart.js-white?style=for-the-badge&logo=chart.js&logoColor=red)

🔗 Backend Repository: https://github.com/marg4ryn/Strata-Backend

> Detailed project documentation can be found in the `docs/` directory. It includes [Architecture Decision Records (ADRs)](docs/adr/README.md), the [Project Structure Convention](docs/structure-convention.md), [Code Coverage Caveats](docs/testing-coverage-caveats.md), as well as activity and sequence diagrams.

## 🧭 About

**Strata** is a tool for behavioral analysis of software repositories. It uses version control history to study how a codebase evolves over time, going beyond its current state to reveal patterns of development and maintenance. By combining historical activity with structural information about the code, Strata helps identify areas that are particularly important to the evolution of a system and provides context for deciding where maintenance effort may have the greatest impact.

The application's name refers to rock strata – layers that accumulate over time and record the processes that shaped them. In software, these layers are the successive changes recorded in version control, preserving a history of how the system was developed. By examining this history, Strata can reveal **hotspots** – areas of code that are both complex and frequently modified, and therefore often deserve additional attention. Rather than replacing static analysis, Strata adds a historical perspective that helps teams understand which parts of a system matter most in practice and make better-informed decisions about its development and maintenance.

## ✨ Features

### Running Analyses

To start an analysis, the user provides the URL of the target Git repository. Optionally, they can specify a date range to limit the analysis; otherwise, the repository's entire commit history is processed by default (see the **Target Form** below). During the analysis, the application displays real-time progress updates delivered by the server over a WebSocket connection, allowing users to monitor each stage of the process (see the **Loading Screen** below and [ADR 0009](docs/adr/0009-websocket-for-analysis-run.md)). Multiple analyses can be executed simultaneously in separate tabs, enabling users to work on different repositories independently. Application state is synchronized across browser tabs using Local Storage, while the Web Locks API prevents multiple tabs from competing for the same resources, ensuring consistent and reliable behavior (see [ADR 0010](docs/adr/0010-web-locks-for-analysis-run.md)).

If an error occurs or the WebSocket connection is interrupted, the application allows the user to reconnect and resume receiving status updates without restarting the analysis (see the **Analysis Error** below). An analysis continues running even if the application is closed. When the user returns later, Strata automatically detects any unfinished analysis and offers the option to reconnect to it (see the **Unfinished Analysis** below). 

| Target Form | Loading Screen | Analysis Error | Unfinished Analysis |
|:---:|:---:|:---:|:---:|
| <img src="./docs/screens/target_form.png" width="200"/> | <img src="./docs/screens/loading_screen.png" width="200"/> | <img src="./docs/screens/analysis_error.png" width="200"/> | <img src="./docs/screens/unfinished_analysis.png" width="200"/> |

### Additional Features

Users can access several application panels directly from the header. All panels are implemented using Angular CDK Overlay, which keeps them independent from the main application layout while providing consistent behavior and accessibility (see [ADR 0004](docs/adr/0004-use-angular-cdk-overlay.md)).

Important actions trigger notifications that inform users about the result of an operation. Notifications indicate the message type (`success`, `info`, `warn`, or `error`) and the number of unread notifications is displayed in the application header (see the **Notifications** below).

Each successfully completed analysis is added to the analysis history. Users can open a previous entry to load its results without having to run the analysis again (see the **Analysis History** below). The analysis history state is synchronized between browser tabs using the Broadcast Channel API, ensuring that additions and removals made in one tab are reflected in the others (see [ADR 0012](docs/adr/0012-broadcast-channel-for-analysis-history.md)).

The settings panel allows users to change the application language between English and Polish. Translations are handled at runtime using Transloco, allowing the language to be changed without reloading the application (see the **Settings** below). Dates and numbers are localized at display time using custom pipes, which format the values according to the currently selected application language provided by Transloco (see [ADR 0005](docs/adr/0005-use-transloco-for-i18n.md)).

| Notifications | Analysis History | Settings |
|:---:|:---:|:---:|
| <img src="./docs/screens/notifications.png" width="300"/> | <img src="./docs/screens/analysis_history.png" width="300"/> | <img src="./docs/screens/settings.png" width="300"/> |


## 🏙️ Code City Rendering

Each folder becomes a platform with its files standing on it as buildings. Children are packed with a guillotine algorithm based on potpack, and folders are rotated by 90° when that makes their parent smaller. The layout is deterministic, so the same repository always produces the same city, and it takes milliseconds even for large trees (see [ADR 0013](docs/adr/0013-guillotine-packing-for-analysis-results.md)).

Repositories can contain thousands of files, yet the city takes only three draw calls: buildings, platforms and edges are each one `InstancedMesh` of a shared shape. The geometry is built once, so rotating and zooming only move the camera, and pointing at a building is a raycast that an instance map translates back to its file. The analysis pages only recolor the instances: the city stays mounted outside the `<router-outlet>`, so switching pages never rebuilds the scene (see [ADR 0018](docs/adr/0018-code-city-shell.md)).


## 🧪 Tests

The application is tested using the Vitest + Istanbul stack. Unit tests are used wherever possible. However, components that embed child components are tested using integration tests to avoid losing code coverage (see [ADR 0007](docs/adr/0007-real-child-components-in-component-tests.md)). Coverage does not reach 100%, because the compiler generates a fallback branch for two-way bindings to signals such as `model()` that can never run (see [Code Coverage Caveats](docs/testing-coverage-caveats.md)).


## 🤖 AI

The application wasn't vibe-coded, but AI definitely helped me along the way. ChatGPT saved me a lot of time when generating documentation. Copilot helped me track down the cause of several frustrating component layout bugs (missing `min-width: 0`). Claude, on the other hand, generated solid test files and SCSS and supported me while learning Angular.

This is my first Angular project and, at the same time, my playground for learning the technology. Claude acts as a mentor here, helping me especially with the areas I find the most challenging: Angular CDK Overlay and writing component tests. I'm still learning both, and I plan to keep building my skills and exploring Angular further.
