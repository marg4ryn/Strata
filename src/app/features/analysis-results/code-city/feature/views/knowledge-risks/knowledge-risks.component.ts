import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import {
  KNOWLEDGE_RISKS,
  type KnowledgeRisk,
} from '@app/features/analysis-results/models/file-details.model';
import { pageResource } from '../../../../utils/page-resource/page-resource.utils';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { CodeCityGroupListComponent } from '../../../ui/code-city-group-list/code-city-group-list.component';
import type { CodeCityGroupItem } from '../../../ui/code-city-group-list/code-city-group-list.component';
import { CodeCityTemplateDirective } from '../../../ui/code-city-template/code-city-template.directive';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { PathColorData } from '../../../ui/scene/scene.model';
import { toHex } from '../../../utils/color/color.utils';
import { groupColorData } from '../../../utils/group-highlight/group-highlight.utils';
import {
  knowledgeRiskColor,
  knowledgeRiskKey,
} from '../../../utils/knowledge-risk/knowledge-risk.utils';

@Component({
  selector: 'app-knowledge-risks',
  imports: [CodeCityTemplateDirective, CodeCityGroupListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './knowledge-risks.component.html',
})
export class KnowledgeRisksComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly transloco = inject(TranslocoService);
  readonly state = inject(CodeCityStateService);

  readonly titleKey = marker('analysisResults.knowledgeRisks.title');

  /** The risk clicked, and the risk hovered, whose files the city highlights. */
  readonly selectedGroup = signal<string | null>(null);
  readonly hoveredGroup = signal<string | null>(null);

  id = input.required<string>();

  resource = pageResource(
    () => this.facade.getKnowledgeRisksDetails(this.id()),
    () => this.id(),
  );

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  colorData = computed<PathColorData[]>(() =>
    groupColorData(
      (this.resource.hasValue() ? this.resource.value() : []).map((item) => ({
        path: item.path,
        group: riskGroup(item.knowledgeRisk),
        color: knowledgeRiskColor(item.knowledgeRisk),
      })),
      this.hoveredGroup() ?? this.selectedGroup(),
    ),
  );

  /**
   * Every known risk, also those of no file, the most common first. The unknown one is listed
   * only when some file has it.
   */
  knowledgeRiskItems = computed<CodeCityGroupItem[]>(() => {
    if (!this.resource.hasValue()) return [];

    const counts = new Map<KnowledgeRisk, number>(ALWAYS_LISTED.map((risk) => [risk, 0]));

    for (const item of this.resource.value()) {
      const group = riskGroup(item.knowledgeRisk);
      counts.set(group, (counts.get(group) ?? 0) + 1);
    }

    return Array.from(counts, ([risk, count]) => ({
      key: risk,
      name: risk,
      nameKey: knowledgeRiskKey(risk),
      value: count,
      color: toHex(knowledgeRiskColor(risk)),
    })).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, this.activeLang()));
  });

  constructor() {
    effect((onCleanup) => {
      this.state.colorData.set(this.colorData());
      onCleanup(() => this.state.colorData.set([]));
    });
  }
}

/** The risks listed even when no file has them: all but the unknown one. */
const ALWAYS_LISTED = KNOWLEDGE_RISKS.filter((risk) => risk !== 'UNKNOWN');

/**
 * The group of a file's risk. A risk the app does not know, or none, is unknown, so all such
 * files are in one group, which the list and the city both use.
 */
function riskGroup(risk: string | null | undefined): KnowledgeRisk {
  return KNOWLEDGE_RISKS.find((known) => known === risk) ?? 'UNKNOWN';
}
