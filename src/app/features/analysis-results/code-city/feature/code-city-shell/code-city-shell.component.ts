import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';
import { map } from 'rxjs';

import { AnalysisResultsFacade } from '../../../analysis-results.facade';
import { ResourcePageComponent } from '../../../ui/resource/resource-page/resource-page.component';
import { pageResource } from '../../../utils/page-resource/page-resource.utils';
import { CodeCityStateService } from '../../data-access/code-city-state/code-city-state.service';
import { CodeCityComponent } from '../../ui/code-city/code-city.component';
import { PausePlayButtonComponent } from '../../ui/pause-play-button/pause-play-button.component';
import { SearchBarComponent } from '../../ui/search-bar/search-bar.component';
import { RepoExplorerPanelComponent } from '../repo-explorer-panel/repo-explorer-panel.component';

/** Must match the narrow-screen media query in the stylesheet. */
const NARROW_SCREEN = '(max-width: 600px)';

/**
 * Hosts the Code City pages (ADR 0018): the city, the search bar, the repository explorer and
 * the pause/play button stay mounted while the routed page changes.
 */
@Component({
  selector: 'app-code-city-shell',
  imports: [
    NgTemplateOutlet,
    RouterOutlet,
    TranslocoPipe,
    ResourcePageComponent,
    CodeCityComponent,
    SearchBarComponent,
    PausePlayButtonComponent,
    RepoExplorerPanelComponent,
  ],
  providers: [CodeCityStateService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './code-city-shell.component.scss',
  templateUrl: './code-city-shell.component.html',
})
export class CodeCityShellComponent {
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly facade = inject(AnalysisResultsFacade);
  protected readonly state = inject(CodeCityStateService);

  readonly id = input.required<string>();

  protected readonly autoRotate = signal(false);

  protected readonly isNarrowScreen = toSignal(
    this.breakpointObserver.observe(NARROW_SCREEN).pipe(map(({ matches }) => matches)),
    { requireSync: true },
  );

  protected readonly resource = pageResource(
    () => this.facade.getCodeCityData(this.id()),
    () => this.id(),
  );

  constructor() {
    // Without the city, the explorer is the only way to browse the repository, so it starts
    // at the root instead of asking to select a file in the city.
    effect(() => {
      if (this.isNarrowScreen()) {
        untracked(() => this.state.selectedNodePath.set('/'));
      }
    });
  }
}
