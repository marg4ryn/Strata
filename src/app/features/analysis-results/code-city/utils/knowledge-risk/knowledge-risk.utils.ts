import { marker } from '@jsverse/transloco-keys-manager/marker';

import { KNOWLEDGE_RISKS } from '../../../models/file-details.model';
import type { KnowledgeRisk } from '../../../models/file-details.model';

const KNOWLEDGE_RISK_KEYS: Record<KnowledgeRisk, string> = {
  ABANDONED: marker('analysisResults.codeCity.explorer.metrics.knowledgeRisk.values.abandoned'),
  SINGLE_OWNER: marker(
    'analysisResults.codeCity.explorer.metrics.knowledgeRisk.values.singleOwner',
  ),
  BALANCED: marker('analysisResults.codeCity.explorer.metrics.knowledgeRisk.values.balanced'),
  DIFFUSED: marker('analysisResults.codeCity.explorer.metrics.knowledgeRisk.values.diffused'),
  UNKNOWN: marker('analysisResults.codeCity.explorer.metrics.knowledgeRisk.values.unknown'),
};

const KNOWLEDGE_RISK_COLORS: Record<KnowledgeRisk, number> = {
  ABANDONED: 0x4a4a52, // Charcoal
  // Lighter than abandoned so the two grays stay apart.
  UNKNOWN: 0xa4a4ab, // Light gray
  // Dominant color of the screen – calm, low-saturation blue.
  SINGLE_OWNER: 0x6b9bd1, // Steel blue
  // Healthy state – light, fresh green, clearly lighter than the blue.
  BALANCED: 0x7cc9a0, // Mint
  // Most problematic per research – the only warm hue, pops against the blue city.
  DIFFUSED: 0xd64545, // Brick red
};

/** The name of the ownership model. */
export function knowledgeRiskKey(risk: KnowledgeRisk): string {
  return KNOWLEDGE_RISK_KEYS[risk] ?? KNOWLEDGE_RISK_KEYS.UNKNOWN;
}

/** The color of the ownership model in the Code City. */
export function knowledgeRiskColor(risk: KnowledgeRisk): number {
  return KNOWLEDGE_RISK_COLORS[risk] ?? KNOWLEDGE_RISK_COLORS.UNKNOWN;
}

/**
 * The group of a file's risk. A risk the app does not know, or none, is unknown, so all such
 * files are in one group, which the list, the city and the links to the list all use.
 */
export function knowledgeRiskGroup(risk: string | null | undefined): KnowledgeRisk {
  return KNOWLEDGE_RISKS.find((known) => known === risk) ?? 'UNKNOWN';
}
