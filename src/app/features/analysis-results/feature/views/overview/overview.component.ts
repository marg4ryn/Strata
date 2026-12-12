import { ChangeDetectionStrategy, Component, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { ScrollToTopComponent } from '@app/shared/ui';

import { ViewCardComponent } from '../../../ui/view-card/view-card.component';
import { ANALYSIS_VIEWS } from '../../../analysis-results-views.config';
import type {
  AnalysisView,
  AnalysisViewIntroduction,
} from '../../../analysis-results-views.config';

type IntroducedView = AnalysisView & { introduction: AnalysisViewIntroduction };

/** The first page of the analysis results: what each page is for, with a link to it. */
@Component({
  selector: 'app-overview',
  imports: [TranslocoPipe, ScrollToTopComponent, ViewCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './overview.component.html',
  styleUrl: './overview.component.scss',
})
export class OverviewComponent {
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');

  readonly views = (Object.values(ANALYSIS_VIEWS) as AnalysisView[]).filter(
    (view): view is IntroducedView => view.introduction !== undefined,
  );

  /** After scrolling back to the top, the focus goes there too. */
  focusTitle(): void {
    this.title().nativeElement.focus({ preventScroll: true });
  }
}
