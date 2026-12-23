import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import { pageResource } from '../../../../utils/page-resource/page-resource.utils';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { CodeCityGroupListComponent } from '../../../ui/code-city-group-list/code-city-group-list.component';
import type { CodeCityGroupItem } from '../../../ui/code-city-group-list/code-city-group-list.component';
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
import { requestedGroup } from '../../../utils/requested-group/requested-group.utils';
import { groupColorData } from '../../../utils/group-highlight/group-highlight.utils';

const CATEGORY_KEYS: Record<CodeAgeCategory, string> = {
  young: marker('analysisResults.codeStability.young'),
  mid: marker('analysisResults.codeStability.mid'),
  old: marker('analysisResults.codeStability.old'),
};

@Component({
  selector: 'app-code-stability',
  imports: [CodeCityTemplateDirective, CodeCityGroupListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './code-stability.component.html',
})
export class CodeStabilityComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  readonly state = inject(CodeCityStateService);

  readonly titleKey = marker('analysisResults.codeStability.title');
  readonly infoKey = marker('analysisResults.codeStability.info');

  /** The category to select, from the `category` query parameter, such as from the explorer. */
  readonly category = input<string>();

  /** The category clicked, and the category hovered, whose files the city highlights. */
  readonly selectedGroup = requestedGroup(this.category, 'category');
  readonly hoveredGroup = signal<string | null>(null);

  id = input.required<string>();

  resource = pageResource(
    () => this.facade.getCodeAgeDetails(this.id()),
    () => this.id(),
  );

  /** Every category, also those of no file, from the youngest. */
  stabilityItems = computed<CodeCityGroupItem[]>(() => {
    const counts: Record<CodeAgeCategory, number> = { young: 0, mid: 0, old: 0 };

    if (this.resource.hasValue()) {
      for (const item of this.resource.value()) {
        counts[codeAgeCategory(item.codeAgeDays)]++;
      }
    }

    return CODE_AGE_CATEGORIES.map((category) => ({
      key: category,
      name: category,
      nameKey: CATEGORY_KEYS[category],
      value: counts[category],
      color: toHex(CODE_AGE_COLORS[category]),
    }));
  });

  colorData = computed<PathColorData[]>(() =>
    groupColorData(
      (this.resource.hasValue() ? this.resource.value() : []).map((item) => {
        const category = codeAgeCategory(item.codeAgeDays);
        return { path: item.path, group: category, color: CODE_AGE_COLORS[category] };
      }),
      this.hoveredGroup() ?? this.selectedGroup(),
    ),
  );

  constructor() {
    effect((onCleanup) => {
      this.state.colorData.set(this.colorData());
      onCleanup(() => this.state.colorData.set([]));
    });
  }
}
