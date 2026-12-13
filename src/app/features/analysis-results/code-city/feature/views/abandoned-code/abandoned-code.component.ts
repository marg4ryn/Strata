import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';
import { marker } from '@jsverse/transloco-keys-manager/marker';

import { pageResource } from '../../../../utils/page-resource/page-resource.utils';
import { CodeCityStateService } from '../../../data-access/code-city-state/code-city-state.service';
import { CodeCityTemplateDirective } from '../../../ui/code-city-template/code-city-template.directive';
import { CodeCityListComponent } from '../../../ui/code-city-list/code-city-list.component';
import type { CodeCityListItem } from '../../../ui/code-city-list/code-city-list.component';
import { AnalysisResultsFacade } from '../../../../analysis-results.facade';
import type { KnowledgeRisksDetails } from '../../../../models/knowledge-risks.model';
import type { PathColorData } from '../../../ui/scene/scene.model';
import { toHex } from '../../../utils/color/color.utils';

const MAX_ITEMS = 50;
const ABANDONED_CODE_COLOR = 0x4a4a52;

@Component({
  selector: 'app-abandoned-code',
  imports: [CodeCityTemplateDirective, CodeCityListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './abandoned-code.component.html',
})
export class AbandonedCodeComponent {
  private readonly facade = inject(AnalysisResultsFacade);
  private readonly transloco = inject(TranslocoService);
  readonly state = inject(CodeCityStateService);

  readonly titleKey = marker('analysisResults.abandonedCode.title');

  id = input.required<string>();

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  resource = pageResource<KnowledgeRisksDetails[]>(
    () => this.facade.getKnowledgeRisksDetails(this.id()),
    () => this.id(),
  );

  /**
   * The files with abandoned code, the most abandoned first. Those that would show as 0% are left
   * out, as nothing in them was abandoned worth mentioning.
   */
  private readonly files = computed(() => {
    const all = this.resource.hasValue() ? this.resource.value() : [];
    const lang = this.activeLang();

    return all
      .map((item) => ({ ...item, intensity: Math.min(Math.max(item.normalizedValue, 0), 1) }))
      .filter((item) => Math.round(item.intensity * 100) > 0)
      .sort((a, b) => b.intensity - a.intensity || a.path.localeCompare(b.path, lang));
  });

  abandonedCodeItems = computed<CodeCityListItem[]>(() =>
    this.files()
      .slice(0, MAX_ITEMS)
      .map((item) => ({
        path: item.path,
        name: item.path.replace(/^.*[\\/]/, ''),
        value: item.intensity,
        color: toHex(ABANDONED_CODE_COLOR),
        colorIntensity: item.intensity,
      })),
  );

  colorData = computed<PathColorData[]>(() =>
    this.files().map((item) => ({
      path: item.path,
      color: ABANDONED_CODE_COLOR,
      intensity: item.intensity,
    })),
  );

  constructor() {
    effect((onCleanup) => {
      this.state.colorData.set(this.colorData());
      onCleanup(() => this.state.colorData.set([]));
    });
  }
}
