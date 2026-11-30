import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';

import { getTranslocoModule } from '@app/core/transloco';
import { AppComponent } from './app.component';
import { CACHE_CONFIG } from './features/analysis-results/data-access/analysis-results-cached-fetcher/cache.config';
import type { CacheConfig } from './features/analysis-results/data-access/analysis-results-cached-fetcher/cache.config';

const cacheConfig: CacheConfig = {
  maxCaches: 2,
  registryCacheName: 'test-registry',
  registryKey: '/test',
};

describe('AppComponent', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);

    TestBed.configureTestingModule({
      imports: [getTranslocoModule()],
      providers: [
        // Route files are lazy entry points (see eslint.config.js), so load the app routes lazily.
        provideRouter([
          { path: '', loadChildren: () => import('./app.routes').then((m) => m.routes) },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CACHE_CONFIG, useValue: cacheConfig },
      ],
    });
  });

  async function renderApp(url: string): Promise<HTMLElement> {
    const app = TestBed.createComponent(AppComponent);
    await TestBed.inject(Router).navigateByUrl(url);
    app.detectChanges();
    await app.whenStable();
    return app.nativeElement;
  }

  describe('layout', () => {
    it('frames the routed page with the header and the footer', async () => {
      const app = await renderApp('/about');

      const children = Array.from(app.querySelector('.app-layout')!.children).map((el) =>
        el.tagName.toLowerCase(),
      );
      expect(children).toEqual(['app-header', 'main', 'app-footer']);
    });
  });

  // Each route assertion also checks that the page is rendered inside the main landmark.
  describe('routes', () => {
    it('shows the analysis run page at the root', async () => {
      const app = await renderApp('/');

      expect(app.querySelector('main app-analysis-run-page')).not.toBeNull();
    });

    it('shows the about page at /about', async () => {
      const app = await renderApp('/about');

      expect(app.querySelector('main app-about-page')).not.toBeNull();
    });

    it('lazily loads the analysis results at /analysis/:id', async () => {
      const app = await renderApp('/analysis/42');

      expect(app.querySelector('main app-analysis-results-shell')).not.toBeNull();
    });
  });
});
