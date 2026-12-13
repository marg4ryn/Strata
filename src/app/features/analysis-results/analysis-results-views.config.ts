import { marker } from '@jsverse/transloco-keys-manager/marker';

/** A page of the analysis results. */
export interface AnalysisView {
  /** The path of the page, relative to the analysis. */
  path: string;
  labelKey: string;
  /** The illustration the user can recognize the page by, relative to the base URL. */
  image: string;
  /** How the overview introduces the page. A page without it is not shown in the overview. */
  introduction?: AnalysisViewIntroduction;
}

export interface AnalysisViewIntroduction {
  /** The question the page answers. */
  questionKey: string;
  descriptionKey: string;
}

/** The pages of the analysis results, in the order the overview introduces them. */
export const ANALYSIS_VIEWS = {
  overview: {
    path: 'overview',
    labelKey: marker('analysisResults.navbar.overview'),
    image: 'images/overview.svg',
  },
  summary: {
    path: 'summary',
    labelKey: marker('analysisResults.navbar.summary'),
    image: 'images/summary.svg',
    introduction: {
      questionKey: marker('analysisResults.overview.views.summary.question'),
      descriptionKey: marker('analysisResults.overview.views.summary.description'),
    },
  },
  recentChanges: {
    path: 'recent-changes',
    labelKey: marker('analysisResults.navbar.recentChanges'),
    image: 'images/recent-changes.svg',
    introduction: {
      questionKey: marker('analysisResults.overview.views.recentChanges.question'),
      descriptionKey: marker('analysisResults.overview.views.recentChanges.description'),
    },
  },
  codeAge: {
    path: 'code-city/code-age',
    labelKey: marker('analysisResults.navbar.codeAge'),
    image: 'images/code-age.svg',
    introduction: {
      questionKey: marker('analysisResults.overview.views.codeAge.question'),
      descriptionKey: marker('analysisResults.overview.views.codeAge.description'),
    },
  },
  fileTypes: {
    path: 'code-city/file-types',
    labelKey: marker('analysisResults.navbar.fileTypes'),
    image: 'images/file-types.svg',
    introduction: {
      questionKey: marker('analysisResults.overview.views.fileTypes.question'),
      descriptionKey: marker('analysisResults.overview.views.fileTypes.description'),
    },
  },
  hotspots: {
    path: 'code-city/hotspots',
    labelKey: marker('analysisResults.navbar.hotspots'),
    image: 'images/hotspots.svg',
    introduction: {
      questionKey: marker('analysisResults.overview.views.hotspots.question'),
      descriptionKey: marker('analysisResults.overview.views.hotspots.description'),
    },
  },
  changeCoupling: {
    path: 'code-city/change-coupling',
    labelKey: marker('analysisResults.navbar.changeCoupling'),
    image: 'images/change-coupling.svg',
    introduction: {
      questionKey: marker('analysisResults.overview.views.changeCoupling.question'),
      descriptionKey: marker('analysisResults.overview.views.changeCoupling.description'),
    },
  },
  codeStability: {
    path: 'code-city/code-stability',
    labelKey: marker('analysisResults.navbar.codeStability'),
    image: 'images/code-stability.svg',
    introduction: {
      questionKey: marker('analysisResults.overview.views.codeStability.question'),
      descriptionKey: marker('analysisResults.overview.views.codeStability.description'),
    },
  },
  ownershipRisks: {
    path: 'code-city/knowledge-risks',
    labelKey: marker('analysisResults.navbar.ownershipRisks'),
    image: 'images/ownership-risks.svg',
    introduction: {
      questionKey: marker('analysisResults.overview.views.ownershipRisks.question'),
      descriptionKey: marker('analysisResults.overview.views.ownershipRisks.description'),
    },
  },
  abandonedCode: {
    path: 'code-city/abandoned-code',
    labelKey: marker('analysisResults.navbar.abandonedCode'),
    image: 'images/abandoned-code.svg',
    introduction: {
      questionKey: marker('analysisResults.overview.views.abandonedCode.question'),
      descriptionKey: marker('analysisResults.overview.views.abandonedCode.description'),
    },
  },
  developers: {
    path: 'developers',
    labelKey: marker('analysisResults.navbar.developerList'),
    image: 'images/developers.svg',
    introduction: {
      questionKey: marker('analysisResults.overview.views.developers.question'),
      descriptionKey: marker('analysisResults.overview.views.developers.description'),
    },
  },
  developerRelationships: {
    path: 'developer-relationships',
    labelKey: marker('analysisResults.navbar.developerRelationships'),
    image: 'images/developer-relationships.svg',
    introduction: {
      questionKey: marker('analysisResults.overview.views.developerRelationships.question'),
      descriptionKey: marker('analysisResults.overview.views.developerRelationships.description'),
    },
  },
  codeOwners: {
    path: 'code-city/lead-authors',
    labelKey: marker('analysisResults.navbar.codeOwners'),
    image: 'images/code-owners.svg',
    introduction: {
      questionKey: marker('analysisResults.overview.views.codeOwners.question'),
      descriptionKey: marker('analysisResults.overview.views.codeOwners.description'),
    },
  },
} satisfies Record<string, AnalysisView>;
