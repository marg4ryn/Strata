import { marker } from '@jsverse/transloco-keys-manager/marker';

/** A page of the analysis results. */
export interface AnalysisView {
  /** The path of the page, relative to the analysis. */
  path: string;
  labelKey: string;
  /** How the overview introduces the page. A page without it is not shown in the overview. */
  introduction?: AnalysisViewIntroduction;
}

export interface AnalysisViewIntroduction {
  /** The question the page answers. */
  questionKey: string;
  descriptionKey: string;
  /** The illustration the user can recognize the page by, relative to the base URL. */
  image: string;
}

/** The pages of the analysis results, in the order the overview introduces them. */
export const ANALYSIS_VIEWS = {
  overview: {
    path: 'overview',
    labelKey: marker('analysisResults.navbar.overview'),
  },
  summary: {
    path: 'summary',
    labelKey: marker('analysisResults.navbar.summary'),
    introduction: {
      questionKey: marker('analysisResults.overview.views.summary.question'),
      descriptionKey: marker('analysisResults.overview.views.summary.description'),
      image: 'images/summary.svg',
    },
  },
  recentChanges: {
    path: 'recent-changes',
    labelKey: marker('analysisResults.navbar.recentChanges'),
    introduction: {
      questionKey: marker('analysisResults.overview.views.recentChanges.question'),
      descriptionKey: marker('analysisResults.overview.views.recentChanges.description'),
      image: 'images/recent-changes.svg',
    },
  },
  codeAge: {
    path: 'code-city/code-age',
    labelKey: marker('analysisResults.navbar.codeAge'),
    introduction: {
      questionKey: marker('analysisResults.overview.views.codeAge.question'),
      descriptionKey: marker('analysisResults.overview.views.codeAge.description'),
      image: 'images/code-age.svg',
    },
  },
  fileTypes: {
    path: 'code-city/file-types',
    labelKey: marker('analysisResults.navbar.fileTypes'),
    introduction: {
      questionKey: marker('analysisResults.overview.views.fileTypes.question'),
      descriptionKey: marker('analysisResults.overview.views.fileTypes.description'),
      image: 'images/file-types.svg',
    },
  },
  hotspots: {
    path: 'code-city/hotspots',
    labelKey: marker('analysisResults.navbar.hotspots'),
    introduction: {
      questionKey: marker('analysisResults.overview.views.hotspots.question'),
      descriptionKey: marker('analysisResults.overview.views.hotspots.description'),
      image: 'images/hotspots.svg',
    },
  },
  changeCoupling: {
    path: 'code-city/change-coupling',
    labelKey: marker('analysisResults.navbar.changeCoupling'),
    introduction: {
      questionKey: marker('analysisResults.overview.views.changeCoupling.question'),
      descriptionKey: marker('analysisResults.overview.views.changeCoupling.description'),
      image: 'images/change-coupling.svg',
    },
  },
  codeStability: {
    path: 'code-city/code-stability',
    labelKey: marker('analysisResults.navbar.codeStability'),
    introduction: {
      questionKey: marker('analysisResults.overview.views.codeStability.question'),
      descriptionKey: marker('analysisResults.overview.views.codeStability.description'),
      image: 'images/code-stability.svg',
    },
  },
  ownershipRisks: {
    path: 'code-city/knowledge-risks',
    labelKey: marker('analysisResults.navbar.ownershipRisks'),
    introduction: {
      questionKey: marker('analysisResults.overview.views.ownershipRisks.question'),
      descriptionKey: marker('analysisResults.overview.views.ownershipRisks.description'),
      image: 'images/ownership-risks.svg',
    },
  },
  abandonedCode: {
    path: 'code-city/abandoned-code',
    labelKey: marker('analysisResults.navbar.abandonedCode'),
    introduction: {
      questionKey: marker('analysisResults.overview.views.abandonedCode.question'),
      descriptionKey: marker('analysisResults.overview.views.abandonedCode.description'),
      image: 'images/abandoned-code.svg',
    },
  },
  developers: {
    path: 'developers',
    labelKey: marker('analysisResults.navbar.developerList'),
    introduction: {
      questionKey: marker('analysisResults.overview.views.developers.question'),
      descriptionKey: marker('analysisResults.overview.views.developers.description'),
      image: 'images/developers.svg',
    },
  },
  developerRelationships: {
    path: 'developer-relationships',
    labelKey: marker('analysisResults.navbar.developerRelationships'),
    introduction: {
      questionKey: marker('analysisResults.overview.views.developerRelationships.question'),
      descriptionKey: marker('analysisResults.overview.views.developerRelationships.description'),
      image: 'images/developer-relationships.svg',
    },
  },
  codeOwners: {
    path: 'code-city/lead-authors',
    labelKey: marker('analysisResults.navbar.codeOwners'),
    introduction: {
      questionKey: marker('analysisResults.overview.views.codeOwners.question'),
      descriptionKey: marker('analysisResults.overview.views.codeOwners.description'),
      image: 'images/code-owners.svg',
    },
  },
} satisfies Record<string, AnalysisView>;
