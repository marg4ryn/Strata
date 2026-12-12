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

export const codeCityRoutes: Routes = [
  {
    path: '',
    component: CodeCityShellComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'file-types' },
      { path: 'file-types', component: FileTypesComponent },
      { path: 'hotspots', component: HotspotsComponent },
      { path: 'code-stability', component: CodeStabilityComponent },
      { path: 'code-age', component: CodeAgeComponent },
      { path: 'change-coupling', component: ChangeCouplingComponent },
      { path: 'lead-authors', component: LeadAuthorsComponent },
      { path: 'knowledge-risks', component: KnowledgeRisksComponent },
      { path: 'abandoned-code', component: AbandonedCodeComponent },
    ],
  },
];
