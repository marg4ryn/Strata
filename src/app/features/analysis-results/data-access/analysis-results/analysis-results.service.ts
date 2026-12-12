import { inject, Service } from '@angular/core';

import { injectLogger } from '@app/core/logger';
import { AnalysisResultsCachedFetcherService } from '../analysis-results-cached-fetcher/analysis-results-cached-fetcher.service';
import { AnalysisResultsApiService } from '../analysis-results-api/analysis-results-api.service';
import type { AuthorCoupling } from '../../models/author-coupling.model';
import type { ChangeCoupling } from '../../models/change-coupling.model';
import type { CodeAgeDetails } from '../../models/code-age.model';
import type { Commit, CommitDetails, CommitPageRequest, Page } from '../../models/commits.model';
import type { CodeCityData } from '../../models/code-city.model';
import type { FileDetails } from '../../models/file-details.model';
import type { FileExtension } from '../../models/file-extensions.model';
import type { Hotspot } from '../../models/hotspots.model';
import type { KnowledgeRisksDetails } from '../../models/knowledge-risks.model';
import type { LeadAuthorsDetails } from '../../models/lead-authors.model';
import type { RepositorySummary } from '../../models/repository-summary.model';

@Service()
export class AnalysisResultsService {
  private readonly logger = injectLogger('AnalysisResultsService');
  private readonly cachedFetcher = inject(AnalysisResultsCachedFetcherService);
  private readonly api = inject(AnalysisResultsApiService);

  /**
   * Part of every cache name. Change it when the API's responses change shape, so results
   * cached by the previous version are not read.
   */
  private readonly apiVersion = 'v1';

  async getRepositorySummary(analysisId: string): Promise<RepositorySummary> {
    const [details, trends, authors] = await Promise.all([
      this.cached(analysisId, '/repository-details', () =>
        this.api.fetchRepositoryDetails(analysisId),
      ),
      this.cached(analysisId, '/repository-trends', () =>
        this.api.fetchRepositoryTrends(analysisId),
      ),
      this.cached(analysisId, '/author-statistics', () =>
        this.api.fetchAuthorStatistics(analysisId),
      ),
    ]);

    return { details, trends, authors };
  }

  getDeveloperRelationships(analysisId: string): Promise<AuthorCoupling[]> {
    return this.cached(analysisId, '/developer-relationships', () =>
      this.api.fetchDeveloperRelationships(analysisId),
    );
  }

  async getCodeCityData(analysisId: string): Promise<CodeCityData> {
    const [cityNode, cityItems] = await Promise.all([
      this.cached(analysisId, '/city-node', () => this.api.fetchCityNode(analysisId)),
      this.cached(analysisId, '/city-items', () => this.api.fetchCityItems(analysisId)),
    ]);

    return { cityNode, cityItems };
  }

  getFileExtensions(analysisId: string): Promise<FileExtension[]> {
    return this.cached(analysisId, '/file-extensions', () =>
      this.api.fetchFileExtensions(analysisId),
    );
  }

  getFileDetails(analysisId: string, filePath: string): Promise<FileDetails> {
    return this.cached(analysisId, `/file-details/${encodeURIComponent(filePath)}`, () =>
      this.api.fetchFileDetails(analysisId, filePath),
    );
  }

  getHotspots(analysisId: string): Promise<Hotspot[]> {
    return this.cached(analysisId, '/hotspots', () => this.api.fetchHotspots(analysisId));
  }

  getCodeAgeDetails(analysisId: string): Promise<CodeAgeDetails[]> {
    return this.cached(analysisId, '/code-age-details', () =>
      this.api.fetchCodeAgeDetails(analysisId),
    );
  }

  getKnowledgeRisksDetails(analysisId: string): Promise<KnowledgeRisksDetails[]> {
    return this.cached(analysisId, '/knowledge-risks-details', () =>
      this.api.fetchKnowledgeRisksDetails(analysisId),
    );
  }

  getLeadAuthorsDetails(analysisId: string): Promise<LeadAuthorsDetails[]> {
    return this.cached(analysisId, '/lead-authors-details', () =>
      this.api.fetchLeadAuthorsDetails(analysisId),
    );
  }

  getChangeCoupling(analysisId: string): Promise<ChangeCoupling[]> {
    return this.cached(analysisId, '/change-coupling', () =>
      this.api.fetchChangeCoupling(analysisId),
    );
  }

  /** Not cached: each combination of filters and page would be a cache entry of its own. */
  getCommits(analysisId: string, request: CommitPageRequest): Promise<Page<Commit>> {
    this.logger.info('Loading commits', { analysisId, request });
    return this.api.fetchCommits(analysisId, request);
  }

  /** A commit never changes once made, so its details are cached like the other results. */
  getCommitDetails(analysisId: string, hash: string): Promise<CommitDetails> {
    return this.cached(analysisId, `/commits/${encodeURIComponent(hash)}`, () =>
      this.api.fetchCommitDetails(analysisId, hash),
    );
  }

  /** Each analysis has its own cache, so it can be evicted as a whole. */
  private cached<T>(analysisId: string, cacheKey: string, fetchFn: () => Promise<T>): Promise<T> {
    this.logger.info('Loading analysis results', { analysisId, cacheKey });
    const cacheName = `analysis:${analysisId}:${this.apiVersion}`;
    return this.cachedFetcher.getOrFetch(cacheName, cacheKey, fetchFn);
  }
}
