import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { ElementRef } from '@angular/core';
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
import { CodeCityLayoutStorageService } from '../../data-access/code-city-layout-storage/code-city-layout-storage.service';
import { ResizeHandleDirective } from '../../ui/resize-handle/resize-handle.directive';
import { CodeCityComponent } from '../../ui/code-city/code-city.component';
import { PausePlayButtonComponent } from '../../ui/pause-play-button/pause-play-button.component';
import { SearchBarComponent } from '../../ui/search-bar/search-bar.component';
import { RepoExplorerPanelComponent } from '../repo-explorer-panel/repo-explorer-panel.component';

/** Must match the narrow-screen media query in the stylesheet. */
const NARROW_SCREEN = '(max-width: 600px)';

/** The width of the column of panels, in pixels. The stylesheet also keeps it under half the window. */
export const SIDEBAR_WIDTH = { default: 300, min: 240, max: 560 };
/** The upper panel's share of the column's height, in percent. */
export const UPPER_PANEL_SHARE = { default: 50, min: 20, max: 80 };

function clamp(value: unknown, range: { default: number; min: number; max: number }): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(Math.max(value, range.min), range.max)
    : range.default;
}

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
    ResizeHandleDirective,
  ],
  providers: [CodeCityStateService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './code-city-shell.component.scss',
  templateUrl: './code-city-shell.component.html',
})
export class CodeCityShellComponent {
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly layoutStorage = inject(CodeCityLayoutStorageService);
  protected readonly state = inject(CodeCityStateService);

  protected readonly SIDEBAR_WIDTH = SIDEBAR_WIDTH;
  protected readonly UPPER_PANEL_SHARE = UPPER_PANEL_SHARE;

  private readonly savedLayout = this.layoutStorage.getLayout();
  /** Set by dragging the edge of the column of panels; the same for every analysis. */
  protected readonly sidebarWidth = signal(clamp(this.savedLayout?.sidebarWidth, SIDEBAR_WIDTH));
  /** Set by dragging the bar between the panels; the same for every analysis. */
  protected readonly upperPanelShare = signal(
    clamp(this.savedLayout?.upperPanelShare, UPPER_PANEL_SHARE),
  );

  private readonly sidebar = viewChild<ElementRef<HTMLElement>>('sidebar');
  /** Turns the pointer's moves into the share of the panels. */
  protected readonly sidebarHeight = signal(0);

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
    effect(() => {
      this.layoutStorage.saveLayout({
        sidebarWidth: this.sidebarWidth(),
        upperPanelShare: this.upperPanelShare(),
      });
    });

    effect((onCleanup) => {
      const sidebar = this.sidebar()?.nativeElement;
      if (!sidebar) return;
      const observer = new ResizeObserver(() => this.sidebarHeight.set(sidebar.clientHeight));
      observer.observe(sidebar);
      onCleanup(() => observer.disconnect());
    });

    // Without the city, the explorer is the only way to browse the repository, so it starts
    // at the root instead of asking to select a file in the city.
    effect(() => {
      if (this.isNarrowScreen()) {
        untracked(() => this.state.selectedNodePath.set('/'));
      }
    });
  }
}
