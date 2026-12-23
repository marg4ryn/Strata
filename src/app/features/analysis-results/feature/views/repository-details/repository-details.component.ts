import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  computed,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

import { InfoTooltipComponent, ScrollToTopComponent } from '@app/shared/ui';
import { pageResource } from '../../../utils/page-resource/page-resource.utils';
import { ResourcePageComponent } from '../../../ui/resource/resource-page/resource-page.component';
import { AnalysisResultsFacade } from '../../../analysis-results.facade';
import { ListSectionComponent } from '../../../ui/data-sections/list-section/list-section.component';
import { AnalysisSectionComponent } from '../../../ui/data-sections/analysis-section/analysis-section.component';
import { DoughnutChartSectionComponent } from '../../../ui/data-sections/doughnut-chart-section/doughnut-chart-section.component';
import { LineChartSectionComponent } from '../../../ui/data-sections/line-chart-section/line-chart-section.component';
import { BarChartSectionComponent } from '../../../ui/data-sections/bar-chart-section/bar-chart-section.component';
import { TableSectionComponent } from '../../../ui/data-sections/table-section/table-section.component';
import type { ChartDataPoint } from '../../../utils/aggregation/aggregation.utils';
import type {
  TableRowKey,
  TableRows,
} from '../../../ui/data-sections/table-section/table-section.component';
import type { RepositoryTrends } from '../../../models/repository-summary.model';

@Component({
  selector: 'app-repository-details',
  imports: [
    ResourcePageComponent,
    TranslocoPipe,
    AnalysisSectionComponent,
    ListSectionComponent,
    DoughnutChartSectionComponent,
    LineChartSectionComponent,
    BarChartSectionComponent,
    TableSectionComponent,
    InfoTooltipComponent,
    ScrollToTopComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './repository-details.component.html',
  styleUrl: './repository-details.component.scss',
})
export class RepositoryDetailsComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  id = input.required<string>();

  /** Holds the first thing on the page that can take focus: the link to the repository. */
  private readonly analysisSection = viewChild('analysisSection', {
    read: AnalysisSectionComponent,
  });

  resource = pageResource(
    () => this.facade.getRepositorySummary(this.id()),
    () => this.id(),
  );

  /** Only the page content reads this, and the page shows it once the summary is loaded. */
  private readonly summary = computed(() => this.resource.value()!);

  readonly trends = computed(() => {
    const trends = this.summary().trends;
    const series = (value: (day: RepositoryTrends) => number): ChartDataPoint[] =>
      trends.map((day) => ({ date: day.date, value: value(day) }));

    // The total grows day by day by the lines added minus the lines deleted.
    let totalLines = 0;
    const total = [...trends]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((day) => ({
        date: day.date,
        value: (totalLines += day.linesAdded - day.linesDeleted),
      }));

    return {
      commits: series((day) => day.commits),
      uniqueAuthors: series((day) => day.uniqueAuthors),
      activeAuthors: series((day) => day.activeAuthors),
      totalLines: total,
      linesChanged: series((day) => day.linesAdded + day.linesDeleted),
      linesAdded: series((day) => day.linesAdded),
      linesDeleted: series((day) => -day.linesDeleted),
    };
  });

  /** Opens the file types in the code city, with the files of the given type highlighted. */
  openFileType(type: TableRowKey): void {
    this.router.navigate(['../code-city/file-types'], {
      relativeTo: this.route,
      queryParams: { type },
    });
  }

  /** After scrolling back to the top, the focus goes there too. */
  focusRepositoryLink(): void {
    this.analysisSection()?.focusRepositoryLink();
  }

  readonly fileTypesRows = computed<TableRows[]>(() =>
    this.summary().details.statistics.fileTypeStatistics.map((type) => [
      { value: type.fileType, valueType: 'text' },
      { value: type.files, valueType: 'number' },
      { value: type.codeLines, valueType: 'number' },
      { value: type.blankLines, valueType: 'number' },
      { value: type.commentLines, valueType: 'number' },
    ]),
  );
}
