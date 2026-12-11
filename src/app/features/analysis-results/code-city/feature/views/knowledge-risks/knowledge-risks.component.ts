import { ChangeDetectionStrategy, Component, computed, inject, input, effect } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService, TranslocoPipe } from '@jsverse/transloco';

import { LocalizedNumberPipe } from '@app/shared/ui';
import {
  KNOWLEDGE_RISKS,
  type KnowledgeRisk,
} from '@app/features/analysis-results/models/file-details.model';
import { pageResource } from '../../../../utils/page-resource/page-resource.utils';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { SidebarResourceComponent } from '../../../ui/sidebar-resource/sidebar-resource.component';
import { CodeCityTemplateDirective } from '../../../ui/code-city-template/code-city-template.directive';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { PathColorData } from '../../../ui/scene/scene.model';
import { toHex } from '../../../utils/color/color.utils';
import {
  knowledgeRiskColor,
  knowledgeRiskKey,
} from '../../../utils/knowledge-risk/knowledge-risk.utils';

interface KnowledgeRiskItem {
  name: KnowledgeRisk;
  count: number;
  color: string;
}

@Component({
  selector: 'app-knowledge-risks',
  imports: [
    SidebarResourceComponent,
    CodeCityTemplateDirective,
    LocalizedNumberPipe,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './knowledge-risks.component.scss',
  templateUrl: './knowledge-risks.component.html',
})
export class KnowledgeRisksComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly transloco = inject(TranslocoService);
  readonly state = inject(CodeCityStateService);

  id = input.required<string>();

  resource = pageResource(
    () => this.facade.getKnowledgeRisksDetails(this.id()),
    () => this.id(),
  );

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  colorData = computed<PathColorData[]>(() => {
    if (!this.resource.hasValue()) return [];

    return this.resource.value().map((item) => ({
      path: item.path,
      color: knowledgeRiskColor(item.knowledgeRisk),
      intensity: 1,
    }));
  });

  knowledgeRiskItems = computed<KnowledgeRiskItem[]>(() => {
    if (!this.resource.hasValue()) return [];

    const counts = new Map<KnowledgeRisk, number>(KNOWLEDGE_RISKS.map((risk) => [risk, 0]));

    for (const item of this.resource.value()) {
      counts.set(item.knowledgeRisk ?? '-', (counts.get(item.knowledgeRisk ?? '-') ?? 0) + 1);
    }

    return Array.from(counts, ([name, count]) => ({
      name,
      count,
      color: toHex(knowledgeRiskColor(name)),
    })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, this.activeLang()));
  });

  constructor() {
    effect((onCleanup) => {
      this.state.colorData.set(this.colorData());
      onCleanup(() => this.state.colorData.set([]));
    });
  }

  getKnowledgeRiskKey(risk: KnowledgeRisk): string {
    return knowledgeRiskKey(risk);
  }
}
