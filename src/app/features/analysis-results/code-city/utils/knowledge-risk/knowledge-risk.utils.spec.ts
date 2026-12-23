import type { KnowledgeRisk } from '../../../models/file-details.model';
import { knowledgeRiskColor, knowledgeRiskGroup, knowledgeRiskKey } from './knowledge-risk.utils';

describe('knowledge risk', () => {
  it('names and colors each ownership model', () => {
    expect(knowledgeRiskKey('SINGLE_OWNER')).toBe(
      'analysisResults.codeCity.explorer.metrics.knowledgeRisk.values.singleOwner',
    );
    expect(knowledgeRiskColor('BALANCED')).toBe(0x7cc9a0);
  });

  it('shows any other value as unknown', () => {
    const other = 'SHARED' as KnowledgeRisk;

    expect(knowledgeRiskKey(other)).toBe(knowledgeRiskKey('UNKNOWN'));
    expect(knowledgeRiskColor(other)).toBe(knowledgeRiskColor('UNKNOWN'));
  });

  it('puts a known risk in its own group and any other value, or none, in the unknown one', () => {
    expect(knowledgeRiskGroup('DIFFUSED')).toBe('DIFFUSED');
    expect(knowledgeRiskGroup('SHARED')).toBe('UNKNOWN');
    expect(knowledgeRiskGroup(null)).toBe('UNKNOWN');
  });
});
