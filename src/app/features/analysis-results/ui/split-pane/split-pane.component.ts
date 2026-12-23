import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import type { ElementRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';

import { InfoTooltipComponent } from '@app/shared/ui';

import { SplitPaneLayoutStorageService } from '../../data-access/split-pane-layout-storage/split-pane-layout-storage.service';
import { ResizeHandleDirective } from '../resize-handle/resize-handle.directive';

/**
 * The width of the column of panels, in pixels. The stylesheet also keeps it under half the
 * window. Below `open.min` the column is closed. A page may set its own default and greatest width.
 */
export const SIDEBAR_WIDTH = { default: 330, min: 0, max: 560, open: { min: 240 } };
/**
 * The upper panel's share of the column's height, in percent. Below `open.min` the upper panel
 * is closed, and above `open.max` the lower one.
 */
export const UPPER_PANEL_SHARE = { default: 50, min: 0, max: 100, open: { min: 20, max: 80 } };

/** A panel of the column closed down to its name. */
export type ClosedPanel = 'upper' | 'lower';

function clamp(value: unknown, range: { default: number; min: number; max: number }): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(Math.max(value, range.min), range.max)
    : range.default;
}

/**
 * A column of two panels on the left of the main content. The edge of the column and the bar
 * between the panels are dragged to size them, and past their least size they close: the column
 * behind an arrow on the left edge, a panel down to its name. The layout is remembered under
 * `storageKey`.
 *
 * The content is projected: `[splitPaneUpper]` and `[splitPaneLower]` into the panels, and
 * `[splitPaneMain]` beside them. Closed panels and columns stay in the page, hidden, so they keep
 * their state. When `stacked`, the panels stand one under the other below the main content, and
 * nothing is sized or closed.
 */
@Component({
  selector: 'app-split-pane',
  imports: [NgTemplateOutlet, TranslocoPipe, InfoTooltipComponent, ResizeHandleDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './split-pane.component.scss',
  templateUrl: './split-pane.component.html',
  host: {
    '[class.split-pane--stacked]': 'stacked()',
    '[class.split-pane--sidebar-closed]': 'sidebarClosed()',
    '[style.--sidebar-width]': 'sidebarWidth() + "px"',
    '[style.--upper-panel-rows]': 'panelRows().upper',
    '[style.--lower-panel-rows]': 'panelRows().lower',
  },
})
export class SplitPaneComponent {
  private readonly layoutStorage = inject(SplitPaneLayoutStorageService);

  protected readonly SIDEBAR_WIDTH = SIDEBAR_WIDTH;
  protected readonly UPPER_PANEL_SHARE = UPPER_PANEL_SHARE;

  /** Where the layout is remembered; each column of panels has its own. */
  readonly storageKey = input.required<string>();
  /** The names a closed panel is shown with, as translation keys. */
  readonly upperNameKey = input<string | null>(null);
  readonly lowerNameKey = input<string | null>(null);
  /** The explanations behind an info icon beside a closed panel's name, as translation keys. */
  readonly upperInfoKey = input<string | null>(null);
  readonly lowerInfoKey = input<string | null>(null);
  readonly stacked = input(false);
  /** The width the column starts at, and goes back to when reset or slid out again. */
  readonly defaultSidebarWidth = input(SIDEBAR_WIDTH.default);
  /** The widest the column can be dragged. */
  readonly maxSidebarWidth = input(SIDEBAR_WIDTH.max);

  readonly sidebar = viewChild.required<ElementRef<HTMLElement>>('sidebar');
  readonly upperPanel = viewChild.required<ElementRef<HTMLElement>>('upperPanel');
  readonly lowerPanel = viewChild.required<ElementRef<HTMLElement>>('lowerPanel');

  private readonly savedLayout = computed(() => this.layoutStorage.getLayout(this.storageKey()));
  /** Set by dragging the edge of the column; the same for every analysis. */
  protected readonly sidebarWidth = linkedSignal(() =>
    clamp(this.savedLayout()?.sidebarWidth, {
      ...SIDEBAR_WIDTH,
      default: this.defaultSidebarWidth(),
      max: this.maxSidebarWidth(),
    }),
  );
  /** Set by dragging the bar between the panels; the same for every analysis. */
  protected readonly upperPanelShare = linkedSignal(() =>
    clamp(this.savedLayout()?.upperPanelShare, UPPER_PANEL_SHARE),
  );
  /** Turns the pointer's moves into the share of the panels. */
  protected readonly sidebarHeight = signal(0);

  protected readonly closedPanel = computed((): ClosedPanel | null => {
    if (this.stacked()) return null;
    const share = this.upperPanelShare();
    if (share < UPPER_PANEL_SHARE.open.min) return 'upper';
    if (share > UPPER_PANEL_SHARE.open.max) return 'lower';
    return null;
  });

  readonly sidebarClosed = computed(
    () => !this.stacked() && this.sidebarWidth() < SIDEBAR_WIDTH.open.min,
  );

  /** A closed panel takes only the height of its name, and the other one takes the rest. */
  protected readonly panelRows = computed(() => {
    const share = this.upperPanelShare();
    switch (this.closedPanel()) {
      case 'upper':
        return { upper: 'auto', lower: '1fr' };
      case 'lower':
        return { upper: '1fr', lower: 'auto' };
      default:
        return { upper: share + 'fr', lower: 100 - share + 'fr' };
    }
  });

  private readonly saveLayout = effect(() => {
    this.layoutStorage.saveLayout(this.storageKey(), {
      sidebarWidth: this.sidebarWidth(),
      upperPanelShare: this.upperPanelShare(),
    });
  });

  private readonly watchSidebarHeight = effect((onCleanup) => {
    const sidebar = this.sidebar().nativeElement;
    const observer = new ResizeObserver(() => this.sidebarHeight.set(sidebar.clientHeight));
    observer.observe(sidebar);
    onCleanup(() => observer.disconnect());
  });

  /** Slides the closed column out again, as wide as at first. */
  protected openSidebar(): void {
    this.sidebarWidth.set(this.defaultSidebarWidth());
  }
}
