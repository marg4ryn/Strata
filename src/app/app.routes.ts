import type { Routes } from '@angular/router';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import { AnalysisRunPageComponent } from './features/analysis-run';
import { AboutPageComponent } from './features/about';

export const routes: Routes = [
  {
    path: '',
    component: AnalysisRunPageComponent,
  },
  {
    path: 'about',
    component: AboutPageComponent,
    title: marker('footer.about.title'),
  },
  {
    path: 'analysis/:id',
    loadChildren: () =>
      import('./features/analysis-results/analysis-results.routes').then(
        (m) => m.analysisResultsRoutes,
      ),
  },
];
