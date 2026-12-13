import type { Routes } from '@angular/router';

import { AnalysisResultsShellComponent } from './feature/analysis-results-shell/analysis-results-shell.component';
import { OverviewComponent } from './feature/views/overview/overview.component';
import { RepositoryDetailsComponent } from './feature/views/repository-details/repository-details.component';
import { DeveloperRelationshipsComponent } from './feature/views/developer-relationships/developer-relationships.component';
import { RecentChangesComponent } from './feature/views/recent-changes/recent-changes.component';
import { DevelopersComponent } from './feature/views/developers/developers.component';
import { provideAnalysisCharts } from './ui/charts/charts.providers';
import { ANALYSIS_VIEWS } from './analysis-results-views.config';

export const analysisResultsRoutes: Routes = [
  {
    path: '',
    component: AnalysisResultsShellComponent,
    providers: [provideAnalysisCharts()],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      { path: 'overview', component: OverviewComponent, title: ANALYSIS_VIEWS.overview.labelKey },
      {
        path: 'summary',
        component: RepositoryDetailsComponent,
        title: ANALYSIS_VIEWS.summary.labelKey,
      },
      {
        path: 'recent-changes',
        component: RecentChangesComponent,
        title: ANALYSIS_VIEWS.recentChanges.labelKey,
      },
      {
        path: 'developers',
        component: DevelopersComponent,
        title: ANALYSIS_VIEWS.developers.labelKey,
      },
      {
        path: 'developer-relationships',
        component: DeveloperRelationshipsComponent,
        title: ANALYSIS_VIEWS.developerRelationships.labelKey,
      },
      {
        path: 'code-city',
        loadChildren: () => import('./code-city/code-city.routes').then((m) => m.codeCityRoutes),
      },
    ],
  },
];
