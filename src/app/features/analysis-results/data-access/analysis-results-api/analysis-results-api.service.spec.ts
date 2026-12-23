import { TestBed } from '@angular/core/testing';
import type { Mock } from 'vitest';

import { HttpService } from '@app/core/http';
import { AnalysisResultsApiService } from './analysis-results-api.service';

/** The API is tested against a fake HttpService: only the addresses it asks for matter here. */
describe('AnalysisResultsApiService', () => {
  let api: AnalysisResultsApiService;
  let get: Mock<(path: string) => Promise<unknown>>;

  beforeEach(() => {
    get = vi.fn(async () => 'response');
    TestBed.configureTestingModule({ providers: [{ provide: HttpService, useValue: { get } }] });
    api = TestBed.inject(AnalysisResultsApiService);
  });

  it.each([
    ['fetchRepositoryDetails', '/analysis/a1/summary'],
    ['fetchRepositoryTrends', '/analysis/a1/trends'],
    ['fetchAuthorStatistics', '/analysis/a1/authors/statistics'],
    ['fetchDeveloperRelationships', '/analysis/a1/authors/coupling'],
    ['fetchCityNode', '/analysis/a1/structure'],
    ['fetchCityItems', '/analysis/a1/items'],
    ['fetchFileExtensions', '/analysis/a1/files/types'],
    ['fetchHotspots', '/analysis/a1/files/hotspots'],
    ['fetchCodeAgeDetails', '/analysis/a1/files/code-age'],
    ['fetchKnowledgeRisksDetails', '/analysis/a1/files/knowledge-loss-risk'],
    ['fetchLeadAuthorsDetails', '/analysis/a1/files/lead-authors'],
    ['fetchChangeCoupling', '/analysis/a1/files/coupling'],
  ] as const)('%s gets %s and returns its response', async (method, path) => {
    await expect(api[method]('a1')).resolves.toBe('response');

    expect(get).toHaveBeenCalledWith(path);
  });

  it('gets the details of a file by its path, with a plus sign encoded', async () => {
    await expect(api.fetchFileDetails('a1', 'src/c++/main file.cpp')).resolves.toBe('response');

    expect(get).toHaveBeenCalledWith('/analysis/a1/files?path=src%2Fc%2B%2B%2Fmain+file.cpp');
  });

  it('gets the first page of commits without a query when nothing is asked', async () => {
    await expect(api.fetchCommits('a1')).resolves.toBe('response');

    expect(get).toHaveBeenCalledWith('/analysis/a1/commits');
  });

  it('gets a page of commits with the filters that are set, and leaves out the empty ones', async () => {
    await api.fetchCommits('a1', {
      page: 0,
      size: 50,
      author: 'Ada',
      query: '',
      path: undefined,
      merges: false,
    });

    expect(get).toHaveBeenCalledWith('/analysis/a1/commits?page=0&size=50&author=Ada&merges=false');
  });

  it('gets the details of a commit by its encoded hash', async () => {
    await expect(api.fetchCommitDetails('a1', 'abc/123')).resolves.toBe('response');

    expect(get).toHaveBeenCalledWith('/analysis/a1/commits/abc%2F123');
  });
});
