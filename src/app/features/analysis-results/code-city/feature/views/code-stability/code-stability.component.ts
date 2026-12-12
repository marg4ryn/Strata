import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService, TranslocoPipe } from '@jsverse/transloco';

import { InfoTooltipComponent, LocalizedNumberPipe } from '@app/shared/ui';
import { pageResource } from '../../../../utils/page-resource/page-resource.utils';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { SidebarResourceComponent } from '../../../ui/sidebar-resource/sidebar-resource.component';
import { CodeCityTemplateDirective } from '../../../ui/code-city-template/code-city-template.directive';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { PathColorData } from '../../../ui/scene/scene.model';
import { toHex } from '../../../utils/color/color.utils';
import {
  codeAgeCategory,
  CODE_AGE_CATEGORIES,
  CODE_AGE_COLORS,
} from '../../../utils/code-age-category/code-age-category.utils';
import type { CodeAgeCategory } from '../../../utils/code-age-category/code-age-category.utils';

@Component({
  selector: 'app-code-stability',
  imports: [
    SidebarResourceComponent,
    CodeCityTemplateDirective,
    LocalizedNumberPipe,
    TranslocoPipe,
    InfoTooltipComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './code-stability.component.scss',
  templateUrl: './code-stability.component.html',
})
export class CodeStabilityComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly transloco = inject(TranslocoService);
  readonly state = inject(CodeCityStateService);

  id = input.required<string>();

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  resource = pageResource(
    () => this.facade.getCodeAgeDetails(this.id()),
    () => this.id(),
  );

  stabilityItems = computed(() => {
    const counts: Record<CodeAgeCategory, number> = { young: 0, mid: 0, old: 0 };

    if (this.resource.hasValue()) {
      for (const item of this.resource.value()) {
        counts[codeAgeCategory(item.codeAgeDays)]++;
      }
    }

    return CODE_AGE_CATEGORIES.map((category) => ({
      name: category,
      count: counts[category],
      color: toHex(CODE_AGE_COLORS[category]),
    }));
  });

  colorData = computed<PathColorData[]>(() => {
    if (!this.resource.hasValue()) return [];

    return this.resource.value().map((item) => ({
      path: item.path,
      color: CODE_AGE_COLORS[codeAgeCategory(item.codeAgeDays)],
      intensity: 1,
    }));
  });

  constructor() {
    effect((onCleanup) => {
      this.state.colorData.set(this.colorData());
      onCleanup(() => this.state.colorData.set([]));
    });
  }
}
