import {
  ChangeDetectionStrategy,
  Component,
  viewChild,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
} from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import { PageTitleService } from '@app/core/page-title';

import { pageResource } from '../../utils/page-resource/page-resource.utils';
import { AnalysisResultsFacade } from '../../analysis-results.facade';
import { ANALYSIS_VIEWS } from '../../analysis-results-views.config';
import { MetaBarComponent } from '../../ui/meta-bar/meta-bar.component';
import type { DateRange } from '../../ui/meta-bar/meta-bar.component';
import { NavbarComponent } from '../../ui/navbar/navbar.component';
import type { NavLinkGroup } from '../../ui/navbar/navbar.component';

@Component({
  selector: 'app-analysis-results-shell',
  imports: [MetaBarComponent, RouterOutlet, NavbarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './analysis-results-shell.component.scss',
  templateUrl: './analysis-results-shell.component.html',
})
export class AnalysisResultsShellComponent {
  private readonly facade = inject(AnalysisResultsFacade);

  id = input.required<string>();

  private readonly homeIcon = viewChild.required<TemplateRef<void>>('homeIcon');
  private readonly repositoryIcon = viewChild.required<TemplateRef<void>>('repositoryIcon');
  private readonly codeHealthIcon = viewChild.required<TemplateRef<void>>('codeHealthIcon');
  private readonly developersIcon = viewChild.required<TemplateRef<void>>('developersIcon');

  resource = pageResource(
    () => this.facade.getRepositorySummary(this.id()),
    () => this.id(),
  );

  repoName = computed(() => {
    if (!this.resource.hasValue()) return '';
    const info = this.resource.value().details.info;
    return `${info.repositoryOwner}/${info.repositoryName}`;
  });

  constructor() {
    const pageTitle = inject(PageTitleService);
    effect(() => pageTitle.setRepoName(this.repoName()));
    inject(DestroyRef).onDestroy(() => pageTitle.setRepoName(null));
  }

  dateRange = computed<DateRange | null>(() => {
    if (!this.resource.hasValue()) return null;
    const info = this.resource.value().details.info;
    return {
      startDate: info.analysisRangeStartDate,
      endDate: info.analysisRangeEndDate,
    };
  });

  navbarGroups = computed<NavLinkGroup[]>(() => [
    {
      labelKey: marker('analysisResults.navbar.home'),
      icon: this.homeIcon(),
      links: [ANALYSIS_VIEWS.overview],
    },
    {
      labelKey: marker('analysisResults.navbar.repository'),
      icon: this.repositoryIcon(),
      links: [
        ANALYSIS_VIEWS.summary,
        ANALYSIS_VIEWS.recentChanges,
        ANALYSIS_VIEWS.codeAge,
        ANALYSIS_VIEWS.fileTypes,
      ],
    },
    {
      labelKey: marker('analysisResults.navbar.codeHealth'),
      icon: this.codeHealthIcon(),
      links: [
        ANALYSIS_VIEWS.hotspots,
        ANALYSIS_VIEWS.changeCoupling,
        ANALYSIS_VIEWS.codeStability,
        ANALYSIS_VIEWS.ownershipRisks,
        ANALYSIS_VIEWS.abandonedCode,
      ],
    },
    {
      labelKey: marker('analysisResults.navbar.developers'),
      icon: this.developersIcon(),
      links: [
        ANALYSIS_VIEWS.developers,
        ANALYSIS_VIEWS.developerRelationships,
        ANALYSIS_VIEWS.codeOwners,
      ],
    },
  ]);
}
