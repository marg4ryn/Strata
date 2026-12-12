import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { MockService } from 'ng-mocks';

import { environment } from '@env/environment';
import { ContextLogger, LoggerService } from '@app/core/logger';
import { AnalysisResultsFacade } from './analysis-results.facade';
import {
  FakeCacheStorage,
  FakeLockManager,
} from './data-access/analysis-results-testing/analysis-results-testing.utils';

type SingleResultMethod =
  | 'getDeveloperRelationships'
  | 'getFileExtensions'
  | 'getHotspots'
  | 'getCodeAgeDetails'
  | 'getKnowledgeRisksDetails'
  | 'getLeadAuthorsDetails'
  | 'getChangeCoupling';

const SINGLE_RESULTS: { method: SingleResultMethod; path: string }[] = [
  { method: 'getDeveloperRelationships', path: '/authors/coupling' },
  { method: 'getFileExtensions', path: '/files/types' },
  { method: 'getHotspots', path: '/files/hotspots' },
  { method: 'getCodeAgeDetails', path: '/files/code-age' },
  { method: 'getKnowledgeRisksDetails', path: '/files/knowledge-loss-risk' },
  { method: 'getLeadAuthorsDetails', path: '/files/lead-authors' },
  { method: 'getChangeCoupling', path: '/files/coupling' },
];

const HOTSPOTS = [{ path: 'src/main.ts', score: 0.9 }];

/**
 * The analysis results are tested through their public API only. The services are real. The
 * boundaries are faked: the analysis server (HTTP), the Cache API, other browser tabs
 * (Web Locks) and the console.
 */
describe('AnalysisResultsFacade', () => {
  let caches: FakeCacheStorage;

  beforeEach(() => {
    caches = new FakeCacheStorage();
    vi.stubGlobal('caches', caches);
    vi.stubGlobal('navigator', { ...navigator, locks: new FakeLockManager() });

    configure();
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.unstubAllGlobals();
  });

  function configure(): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'analysis/:id/overview', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: LoggerService,
          useValue: MockService(LoggerService, { withContext: () => MockService(ContextLogger) }),
        },
      ],
    });
  }

  function facade(): AnalysisResultsFacade {
    return TestBed.inject(AnalysisResultsFacade);
  }

  /** Simulates a page reload: new injector, same Cache API. */
  function reloadTab(): void {
    TestBed.resetTestingModule();
    configure();
  }

  /** Waits for the request to reach the server, which happens after the cache is checked. */
  async function respond(path: string, body: object): Promise<void> {
    const http = TestBed.inject(HttpTestingController);
    const request = await vi.waitFor(() => http.expectOne(`${environment.apiUrl}${path}`), {
      interval: 1,
    });
    request.flush(body);
  }

  async function respondWithError(path: string): Promise<void> {
    const http = TestBed.inject(HttpTestingController);
    const request = await vi.waitFor(() => http.expectOne(`${environment.apiUrl}${path}`), {
      interval: 1,
    });
    request.flush('Server error', { status: 500, statusText: 'Server Error' });
  }

  async function loadHotspots(analysisId: string): Promise<unknown> {
    const result = facade().getHotspots(analysisId);
    await respond(`/analysis/${analysisId}/files/hotspots`, HOTSPOTS);
    return result;
  }

  it('navigates to the overview of an analysis', async () => {
    facade().navigateToAnalysis('a');

    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/analysis/a/overview'));
  });

  describe.each(SINGLE_RESULTS)('$method', ({ method, path }) => {
    const body = [{ from: path }];

    it(`fetches ${path} of the analysis`, async () => {
      const result = facade()[method]('a');
      await respond(`/analysis/a${path}`, body);

      await expect(result).resolves.toEqual(body);
    });

    it('serves it from the cache the next time', async () => {
      const first = facade()[method]('a');
      await respond(`/analysis/a${path}`, body);
      await first;

      await expect(facade()[method]('a')).resolves.toEqual(body);
    });
  });

  describe('getRepositorySummary', () => {
    it('combines the details, trends and author statistics', async () => {
      const result = facade().getRepositorySummary('a');
      await respond('/analysis/a/summary', { name: 'repo' });
      await respond('/analysis/a/trends', [{ month: '2026-01' }]);
      await respond('/analysis/a/authors/statistics', [{ author: 'dev' }]);

      await expect(result).resolves.toEqual({
        details: { name: 'repo' },
        trends: [{ month: '2026-01' }],
        authors: [{ author: 'dev' }],
      });
    });
  });

  describe('getCodeCityData', () => {
    it('combines the structure and the items', async () => {
      const result = facade().getCodeCityData('a');
      await respond('/analysis/a/structure', { name: 'root' });
      await respond('/analysis/a/items', [{ path: 'src/main.ts' }]);

      await expect(result).resolves.toEqual({
        cityNode: { name: 'root' },
        cityItems: [{ path: 'src/main.ts' }],
      });
    });
  });

  describe('getFileDetails', () => {
    it('sends the path encoded, keeping + apart from a space', async () => {
      const result = facade().getFileDetails('a', 'src/c++/main file.cpp');
      await respond('/analysis/a/files?path=src%2Fc%2B%2B%2Fmain+file.cpp', { lines: 10 });

      await expect(result).resolves.toEqual({ lines: 10 });
    });

    it('caches each file separately', async () => {
      const first = facade().getFileDetails('a', 'src/a.ts');
      await respond('/analysis/a/files?path=src%2Fa.ts', { lines: 1 });
      await first;

      const second = facade().getFileDetails('a', 'src/b.ts');
      await respond('/analysis/a/files?path=src%2Fb.ts', { lines: 2 });

      await expect(second).resolves.toEqual({ lines: 2 });
      await expect(facade().getFileDetails('a', 'src/a.ts')).resolves.toEqual({ lines: 1 });
    });
  });

  describe('getCommits', () => {
    it('sends the page and the filters that are set, keeping + apart from a space', async () => {
      const result = facade().getCommits('a', {
        page: 1,
        size: 50,
        author: 'Ada',
        query: 'c++ fix',
        path: '',
        merges: false,
        from: undefined,
      });
      await respond(
        '/analysis/a/commits?page=1&size=50&author=Ada&query=c%2B%2B+fix&merges=false',
        {
          content: [],
        },
      );

      await expect(result).resolves.toEqual({ content: [] });
    });

    it('asks the server again every time', async () => {
      const first = facade().getCommits('a', {});
      await respond('/analysis/a/commits', { content: [] });
      await first;

      const second = facade().getCommits('a', {});
      await respond('/analysis/a/commits', { content: [{ hash: 'h' }] });

      await expect(second).resolves.toEqual({ content: [{ hash: 'h' }] });
    });
  });

  describe('getCommitDetails', () => {
    it('fetches the commit and serves it from the cache the next time', async () => {
      const first = facade().getCommitDetails('a', 'abc');
      await respond('/analysis/a/commits/abc', { hash: 'abc' });
      await expect(first).resolves.toEqual({ hash: 'abc' });

      await expect(facade().getCommitDetails('a', 'abc')).resolves.toEqual({ hash: 'abc' });
    });
  });

  describe('caching', () => {
    it('keeps the results of different analyses apart', async () => {
      await loadHotspots('a');

      const other = facade().getHotspots('b');
      await respond('/analysis/b/files/hotspots', []);

      await expect(other).resolves.toEqual([]);
    });

    it('keeps the results after a page reload', async () => {
      await loadHotspots('a');

      reloadTab();

      await expect(facade().getHotspots('a')).resolves.toEqual(HOTSPOTS);
    });

    it('sends one request when the same results are requested at once', async () => {
      const first = facade().getHotspots('a');
      const second = facade().getHotspots('a');
      await respond('/analysis/a/files/hotspots', HOTSPOTS);

      await expect(Promise.all([first, second])).resolves.toEqual([HOTSPOTS, HOTSPOTS]);
    });

    it('does not cache a failed request', async () => {
      const failed = facade().getHotspots('a');
      await respondWithError('/analysis/a/files/hotspots');
      await expect(failed).rejects.toMatchObject({ status: 500 });

      await expect(loadHotspots('a')).resolves.toEqual(HOTSPOTS);
    });

    it('keeps five analyses and evicts the least recently used one', async () => {
      for (const id of ['a', 'b', 'c', 'd', 'e']) await loadHotspots(id);
      await facade().getHotspots('a');

      await loadHotspots('f');

      await expect(facade().getHotspots('a')).resolves.toEqual(HOTSPOTS);
      await expect(loadHotspots('b')).resolves.toEqual(HOTSPOTS);
    });
  });
});
