import type { Routes } from '@angular/router';

import { CodeCityShellComponent } from './feature/code-city-shell/code-city-shell.component';
import { FileTypesComponent } from './feature/views/file-types/file-types.component';
import { HotspotsComponent } from './feature/views/hotspots/hotspots.component';
import { CodeStabilityComponent } from './feature/views/code-stability/code-stability.component';
import { CodeAgeComponent } from './feature/views/code-age/code-age.component';
import { ChangeCouplingComponent } from './feature/views/change-coupling/change-coupling.component';
import { LeadAuthorsComponent } from './feature/views/lead-authors/lead-authors.component';
import { KnowledgeRisksComponent } from './feature/views/knowledge-risks/knowledge-risks.component';
import { AbandonedCodeComponent } from './feature/views/abandoned-code/abandoned-code.component';
import { ANALYSIS_VIEWS } from '../analysis-results-views.config';

export const codeCityRoutes: Routes = [
  {
    path: '',
    component: CodeCityShellComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'file-types' },
      {
        path: 'file-types',
        component: FileTypesComponent,
        title: ANALYSIS_VIEWS.fileTypes.labelKey,
      },
      { path: 'hotspots', component: HotspotsComponent, title: ANALYSIS_VIEWS.hotspots.labelKey },
      {
        path: 'code-stability',
        component: CodeStabilityComponent,
        title: ANALYSIS_VIEWS.codeStability.labelKey,
      },
      { path: 'code-age', component: CodeAgeComponent, title: ANALYSIS_VIEWS.codeAge.labelKey },
      {
        path: 'change-coupling',
        component: ChangeCouplingComponent,
        title: ANALYSIS_VIEWS.changeCoupling.labelKey,
      },
      {
        path: 'lead-authors',
        component: LeadAuthorsComponent,
        title: ANALYSIS_VIEWS.codeOwners.labelKey,
      },
      {
        path: 'knowledge-risks',
        component: KnowledgeRisksComponent,
        title: ANALYSIS_VIEWS.ownershipRisks.labelKey,
      },
      {
        path: 'abandoned-code',
        component: AbandonedCodeComponent,
        title: ANALYSIS_VIEWS.abandonedCode.labelKey,
      },
    ],
  },
];
